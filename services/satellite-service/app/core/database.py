"""
Database connection module for satellite service.
Uses psycopg2 with a pool that recycles closed connections
automatically (Neon's serverless pooler can close backend
connections between requests — pool_pre_ping-style behaviour).
"""
import logging
import os
from contextlib import contextmanager
from datetime import datetime, timezone
from queue import Empty, Queue
from typing import Optional

import psycopg2
import psycopg2.extras

logger = logging.getLogger(__name__)


_pool: Optional[Queue] = None
_pool_size = 5
_DB_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://geowatch:geowatch_secret@localhost:5432/geowatch",
)


def _open_connection() -> "psycopg2.extensions.connection":
    """Open a fresh, validated Neon connection."""
    conn = psycopg2.connect(
        _DB_URL,
        cursor_factory=psycopg2.extras.RealDictCursor,
        sslmode="require",
        connect_timeout=10,
    )
    conn.autocommit = True
    return conn


def _is_alive(conn) -> bool:
    """Return True when a pooled connection is still usable.

    psycopg2's `conn.closed` is set to 1+ once the underlying socket is
    closed. We also poke the connection with a `SELECT 1` — Neon pools
    can return VALID connections whose backend has been swapped, in
    which case `conn.closed == 0` but the next query raises.
    """
    if conn is None or getattr(conn, "closed", 1):
        return False
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT 1")
            cur.fetchone()
        return True
    except Exception:
        try:
            conn.close()
        except Exception:
            pass
        return False


def _get_pool() -> Queue:
    global _pool
    if _pool is None:
        _pool = Queue(maxsize=_pool_size)
        for _ in range(_pool_size):
            _pool.put(_open_connection())
    return _pool


def _put_back(conn) -> None:
    """Return the connection to the pool, replacing it if dead."""
    pool = _get_pool()
    if _is_alive(conn):
        pool.put(conn)
    else:
        logger.debug("[SatDb] discarding dead pooled connection, opening replacement")
        try:
            pool.put_nowait(_open_connection())
        except Exception as e:
            logger.warning(f"[SatDb] couldn't refresh pool slot: {e}")


@contextmanager
def get_db():
    """Yield a usable connection, refreshing it when stale."""
    pool = _get_pool()
    conn: Optional["psycopg2.extensions.connection"] = None
    try:
        conn = pool.get(timeout=10)
        if not _is_alive(conn):
            logger.debug("[SatDb] pooled connection was dead, opening fresh one")
            try:
                conn.close()
            except Exception:
                pass
            conn = _open_connection()
        yield conn
    finally:
        if conn is not None:
            _put_back(conn)


PRESERVED_METADATA_KEYS = ("storage", "drive_id", "cleanup_status", "cleanup_at", "freed_bytes")


def store_satellite_image(
    region_id: int,
    image_id: str,
    date: str,
    cloud_cover: float,
    download_url: str,
    metadata: dict,
) -> dict:
    """UPSERT satellite_images row.

    Refreshes the *product* fields (cloud_cover, product_name, online, bands,
    resolution, source) so a re-fetch shows the latest Copernicus metadata, but
    PRESERVES the *workflow* state machine (storage, drive_id, cleanup_status,
    cleanup_at, freed_bytes) so re-fetching an already-downloaded/processed
    image does not silently wipe its workflow state.

    For `download_url` we also keep the prior URL if it pointed at Drive or if
    `cleanup_status` is set (meaning the upstream ZIP is gone and our Drive URL
    is the only valid one).
    """
    merged_meta = dict(metadata)
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute(
            """SELECT download_url, metadata FROM satellite_images WHERE image_id = %s""",
            (image_id,),
        )
        existing = cur.fetchone()

        if existing:
            existing_meta = dict(existing.get("metadata") or {})
            existing_url = existing.get("download_url") or ""
            keep_url = (
                "drive.google.com" in existing_url
                or (existing_meta.get("storage") == "google_drive")
                or (existing_meta.get("cleanup_status") == "deleted")
                or (existing_meta.get("drive_id") is not None)
            )
            if keep_url:
                preserved_url = existing_url
            else:
                preserved_url = None

            for k in PRESERVED_METADATA_KEYS:
                if k in existing_meta and existing_meta[k] is not None:
                    merged_meta[k] = existing_meta[k]

            if "size_bytes" in existing_meta and (existing_meta.get("size_bytes") or 0) > 0:
                merged_meta["size_bytes"] = existing_meta["size_bytes"]

            cur.execute(
                """INSERT INTO satellite_images (region_id, image_id, date, cloud_cover, download_url, metadata)
                   VALUES (%s, %s, %s, %s, %s, %s)
                   ON CONFLICT (image_id) DO UPDATE SET
                     cloud_cover = EXCLUDED.cloud_cover,
                     download_url = COALESCE(%s::text, EXCLUDED.download_url),
                     metadata = EXCLUDED.metadata
                   RETURNING id, region_id, image_id, date, cloud_cover, download_url, metadata, created_at""",
                (
                    region_id, image_id, date, cloud_cover, download_url,
                    psycopg2.extras.Json(merged_meta),
                    preserved_url,
                ),
            )
        else:
            cur.execute(
                """INSERT INTO satellite_images (region_id, image_id, date, cloud_cover, download_url, metadata)
                   VALUES (%s, %s, %s, %s, %s, %s)
                   RETURNING id, region_id, image_id, date, cloud_cover, download_url, metadata, created_at""",
                (region_id, image_id, date, cloud_cover, download_url, psycopg2.extras.Json(metadata)),
            )

        row = cur.fetchone()
        return dict(row) if row else {}


def mark_zip_cleaned_up(image_id: str, freed_bytes: Optional[int] = None) -> dict:
    """
    After processing, when the Copernicus ZIP has been deleted from Drive, clear
    `metadata->>'drive_id'` (so a future re-download re-uploads cleanly) and stamp
    audit markers `cleanup_status='deleted'` + `cleanup_at=<iso>` + freed_bytes.

    Idempotent.
    """
    audit = {
        "cleanup_status": "deleted",
        "cleanup_at": datetime.now(timezone.utc).isoformat(),
    }
    if freed_bytes is not None:
        audit["freed_bytes"] = int(freed_bytes)

    with get_db() as conn:
        cur = conn.cursor()
        cur.execute(
            """
            UPDATE satellite_images
            SET metadata = (metadata - 'drive_id')
                           || jsonb_build_object('cleanup_status', %(cleanup_status)s,
                                                 'cleanup_at',     %(cleanup_at)s,
                                                 'freed_bytes',    %(freed_bytes)s)
            WHERE image_id = %(image_id)s
            RETURNING id, image_id, metadata
            """,
            {**audit, "image_id": image_id},
        )
        row = cur.fetchone()
        return dict(row) if row else {}


def get_satellite_images(region_id: int, limit: int = 50) -> list:
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute(
            """SELECT id, region_id, image_id, date, cloud_cover, download_url, metadata, created_at
               FROM satellite_images WHERE region_id = %s ORDER BY date DESC LIMIT %s""",
            (region_id, limit),
        )
        return [dict(row) for row in cur.fetchall()]


def get_satellite_image(image_id: str) -> Optional[dict]:
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute(
            """SELECT id, region_id, image_id, date, cloud_cover, download_url, metadata, created_at
               FROM satellite_images WHERE image_id = %s""",
            (image_id,),
        )
        row = cur.fetchone()
        return dict(row) if row else None


def delete_satellite_image(image_id: str) -> bool:
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute("DELETE FROM satellite_images WHERE image_id = %s", (image_id,))
        return cur.rowcount > 0


def get_region(region_id: int) -> Optional[dict]:
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute(
            """SELECT id, user_id, name, area,
                      ST_Y(ST_Centroid(coordinates)) AS lat,
                      ST_X(ST_Centroid(coordinates)) AS lng
               FROM regions WHERE id = %s""",
            (region_id,),
        )
        row = cur.fetchone()
        return dict(row) if row else None


def get_satellite_stats(region_id: int) -> dict:
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute(
            """SELECT
                 COUNT(*) as total_images,
                 MIN(date) as earliest_date,
                 MAX(date) as latest_date,
                 AVG(cloud_cover) as avg_cloud_cover
               FROM satellite_images WHERE region_id = %s""",
            (region_id,),
        )
        row = cur.fetchone()
        return dict(row) if row else {"total_images": 0, "earliest_date": None, "latest_date": None, "avg_cloud_cover": 0}
