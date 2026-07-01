"""
Database connection module for satellite service.
Uses psycopg2 with connection pooling via a simple pool.
"""
import os
import json
import psycopg2
from psycopg2.extras import RealDictCursor
from typing import Optional
from queue import Queue
from contextlib import contextmanager


_pool: Optional[Queue] = None
_pool_size = 5


def _get_pool() -> Queue:
    global _pool
    if _pool is None:
        _pool = Queue(maxsize=_pool_size)
        for _ in range(_pool_size):
            conn = psycopg2.connect(
                os.getenv("DATABASE_URL", "postgresql://geowatch:geowatch_secret@localhost:5432/geowatch"),
                cursor_factory=RealDictCursor,
            )
            conn.autocommit = True
            _pool.put(conn)
    return _pool


@contextmanager
def get_db():
    pool = _get_pool()
    conn = pool.get()
    try:
        yield conn
    finally:
        pool.put(conn)


def store_satellite_image(
    region_id: int,
    image_id: str,
    date: str,
    cloud_cover: float,
    download_url: str,
    metadata: dict,
) -> dict:
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute(
            """INSERT INTO satellite_images (region_id, image_id, date, cloud_cover, download_url, metadata)
               VALUES (%s, %s, %s, %s, %s, %s)
               ON CONFLICT (image_id) DO UPDATE SET
                 cloud_cover = EXCLUDED.cloud_cover,
                 download_url = CASE
                   WHEN satellite_images.download_url IS NULL
                     OR satellite_images.download_url = ''
                     OR satellite_images.download_url LIKE 'pending://%%'
                     OR satellite_images.download_url LIKE '%%example.com%%'
                     OR satellite_images.download_url LIKE '%%copernicus.eu%%'
                   THEN EXCLUDED.download_url
                   ELSE satellite_images.download_url
                 END,
                 metadata = EXCLUDED.metadata
               RETURNING id, region_id, image_id, date, cloud_cover, download_url, metadata, created_at""",
            (region_id, image_id, date, cloud_cover, download_url, psycopg2.extras.Json(metadata)),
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
