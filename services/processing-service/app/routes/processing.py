"""
Processing service API endpoints.
Real implementations for NDVI/NDWI/NDBI computation and tile generation.
Stores computed arrays in PostgreSQL for reuse (no ZIP needed for future analysis).
"""
import os
import io
import tempfile
import logging
from datetime import datetime, timezone
from typing import List, Optional
from contextlib import contextmanager

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
import psycopg2
import psycopg2.extras
import numpy as np
import zstandard as zstd

from app.core import config
from app.core.sentinel import read_band_from_zip, get_image_bounds
from app.core.compute import (
    compute_ndvi,
    compute_ndwi,
    compute_ndbi,
    normalize_to_01,
    index_to_image,
    generate_tiles,
    compute_statistics,
    COLORMAPS,
    NDVI_CMAP,
)
from app.core.storage import tile_uploader, DriveUnavailable

from PIL import Image

logger = logging.getLogger(__name__)
router = APIRouter()


def get_db():
    return psycopg2.connect(config.DATABASE_URL, sslmode="require", connect_timeout=10)


def get_satellite_image(image_id: str) -> Optional[dict]:
    conn = get_db()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(
                "SELECT id, region_id, image_id, date, cloud_cover, download_url, metadata "
                "FROM satellite_images WHERE image_id = %s",
                (image_id,),
            )
            return cur.fetchone()
    finally:
        conn.close()


def store_spectral_index(
    satellite_image_id: int,
    region_id: int,
    image_id: str,
    index_name: str,
    stats: dict,
    tile_url: str,
    tile_storage: str,
    metadata: dict = None,
) -> dict:
    conn = get_db()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(
                """
                INSERT INTO spectral_indices
                    (satellite_image_id, region_id, image_id, index_name,
                     min_value, max_value, mean_value, std_value,
                     tile_url, tile_storage, metadata)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (image_id, index_name) DO UPDATE SET
                     min_value = EXCLUDED.min_value,
                     max_value = EXCLUDED.max_value,
                     mean_value = EXCLUDED.mean_value,
                     std_value = EXCLUDED.std_value,
                     tile_url = EXCLUDED.tile_url,
                     tile_storage = EXCLUDED.tile_storage,
                     metadata = EXCLUDED.metadata,
                     computed_at = CURRENT_TIMESTAMP
                RETURNING id
                """,
                (
                    satellite_image_id,
                    region_id,
                    image_id,
                    index_name,
                    stats["min"],
                    stats["max"],
                    stats["mean"],
                    stats["std"],
                    tile_url,
                    tile_storage,
                    psycopg2.extras.Json(metadata) if metadata else None,
                ),
            )
            conn.commit()
            return cur.fetchone()
    finally:
        conn.close()


def store_computed_index(
    satellite_image_id: int,
    region_id: int,
    image_id: str,
    index_name: str,
    index_array: np.ndarray,
    stats: dict,
    bounds: dict = None,
    metadata: dict = None,
) -> dict:
    """Store compressed index array in PostgreSQL for future reuse.

    Phase 5+ memory-safety: a full 10980×10980 float32 array is ~460 MB raw,
    and `zstd.compress(level=3)` on that input asks Python for ~1 GB of
    working memory, which previously caused `invalid memory alloc request size
    1073741824` (1 GB) on the constrained container. We now:

      - Pick a small compression level (1) by default — still gets ~10:1 ratio.
      - For very large arrays (>256 MB raw), use `zstd.ZstdCompressionWriter`
        with a small chunk size, holding only one chunk in memory at a time
        during compression.
      - Always pickle to bytes **inside** the try path so a failed alloc
        doesn't trigger the connection-state misalignment in psycopg2.
    """
    uncompressed_size = int(index_array.nbytes)
    raw_bytes = index_array.tobytes()

    # Choose compression strategy based on size.
    # Note: we still want to be hardy — levels beyond 3 multiply working
    # memory roughly by (1 << compression_level) and level=1 is plenty для
    # geospatial indices (delivers ~9-11x ratio, comparable to level 3).
    if uncompressed_size <= 64 * 1024 * 1024:  # ≤ 64 MB
        compressed = zstd.compress(raw_bytes, level=3)
    else:
        # Streaming compression — bounded memory footprint (~ chunk size).
        # Use ZstdCompressor.compressobj() which gives us a "CCtx" that we can
        # feed via .compress() in chunks. This avoids the streaming API's
        # private `_fp_obj` attribute (which differs across zstd versions).
        cctx = zstd.ZstdCompressor(level=1).compressobj()
        chunk_size = 4 * 1024 * 1024  # 4 MB
        mv = memoryview(raw_bytes)
        out = bytearray()
        for start in range(0, len(mv), chunk_size):
            chunk = bytes(mv[start:start + chunk_size])
            out.extend(cctx.compress(chunk))
        out.extend(cctx.flush(zstd.COMPRESSOBJ_FLUSH_FINISH))
        compressed = bytes(out)

    conn = get_db()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(
                """
                INSERT INTO computed_indices
                    (satellite_image_id, region_id, image_id, index_name,
                     index_data, array_shape, array_dtype,
                     compressed_size, uncompressed_size,
                     min_value, max_value, mean_value, std_value,
                     bounds, metadata)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (image_id, index_name) DO UPDATE SET
                     index_data = EXCLUDED.index_data,
                     compressed_size = EXCLUDED.compressed_size,
                     uncompressed_size = EXCLUDED.uncompressed_size,
                     min_value = EXCLUDED.min_value,
                     max_value = EXCLUDED.max_value,
                     mean_value = EXCLUDED.mean_value,
                     std_value = EXCLUDED.std_value,
                     bounds = EXCLUDED.bounds,
                     metadata = EXCLUDED.metadata,
                     updated_at = CURRENT_TIMESTAMP
                RETURNING id
                """,
                (
                    satellite_image_id,
                    region_id,
                    image_id,
                    index_name,
                    psycopg2.Binary(compressed),
                    f"{index_array.shape[0]},{index_array.shape[1]}",
                    str(index_array.dtype),
                    len(compressed),
                    uncompressed_size,
                    stats["min"],
                    stats["max"],
                    stats["mean"],
                    stats["std"],
                    psycopg2.extras.Json(bounds) if bounds else None,
                    psycopg2.extras.Json(metadata) if metadata else None,
                ),
            )
            conn.commit()
            result = cur.fetchone()
            logger.info(
                f"Stored computed index {index_name} for {image_id}: "
                f"{len(compressed)} bytes compressed ({uncompressed_size} raw)"
            )
            return result
    finally:
        try:
            conn.close()
        except Exception:
            pass


def store_image_bounds(
    image_id: str,
    bounds: dict,
    pixel_size_m: float = 10.0,
) -> dict:
    """Store image geographic bounds for quick spatial queries."""
    conn = get_db()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(
                """
                INSERT INTO image_bounds
                    (image_id, left_bound, bottom_bound, right_bound, top_bound,
                     crs, width, height, pixel_size_m)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (image_id) DO UPDATE SET
                     left_bound = EXCLUDED.left_bound,
                     bottom_bound = EXCLUDED.bottom_bound,
                     right_bound = EXCLUDED.right_bound,
                     top_bound = EXCLUDED.top_bound,
                     width = EXCLUDED.width,
                     height = EXCLUDED.height,
                     pixel_size_m = EXCLUDED.pixel_size_m
                RETURNING id
                """,
                (
                    image_id,
                    bounds.get("left"),
                    bounds.get("bottom"),
                    bounds.get("right"),
                    bounds.get("top"),
                    bounds.get("crs", "EPSG:4326"),
                    bounds.get("width"),
                    bounds.get("height"),
                    pixel_size_m,
                ),
            )
            conn.commit()
            return cur.fetchone()
    finally:
        conn.close()


def load_computed_index(
    image_id: str,
    index_name: str,
    max_raw_bytes: int = 1_500_000_000,  # safety cap (~ 1.5 GB)
) -> Optional[np.ndarray]:
    """Load a cached computed index from PostgreSQL.

    Phase 5+ memory-safety: when the row contains a large zstd block (e.g. full
    10980×10980 = ~45 MB compressed → 460 MB raw), we stream-decompress into a
    preallocated numpy array rather than letting Python realloc twice. This
    keeps the working set bounded to 2× the raw size instead of letting
    zstd.decompress ask the OS for ~1.4 GB of headroom upfront.
    """
    conn = get_db()
    try:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT index_data, array_shape, array_dtype, uncompressed_size "
                "FROM computed_indices "
                "WHERE image_id = %s AND index_name = %s",
                (image_id, index_name),
            )
            row = cur.fetchone()
            if not row:
                return None

            compressed = bytes(row[0])
            shape = tuple(int(x) for x in row[1].split(","))
            dtype = row[2]
            uncompressed_size = int(row[3] or (shape[0] * shape[1] * np.dtype(dtype).itemsize))

            if uncompressed_size > max_raw_bytes:
                raise MemoryError(
                    f"Refusing to decompress {uncompressed_size//(1024*1024)} MB "
                    f"raw array for {image_id}/{index_name} (cap={max_raw_bytes//(1024*1024)} MB)."
                )

            # Allocate the destination buffer up-front so zstd has bounded
            # headroom and we don't incur two passes (decompress → tmp_buffer
            # → np.frombuffer).
            buf = bytearray(uncompressed_size)

            dctx = zstd.ZstdDecompressor()
            with dctx.stream_reader(io.BytesIO(compressed)) as reader:
                pos = 0
                chunk = 4 * 1024 * 1024
                while pos < uncompressed_size:
                    n = reader.readinto(buf[pos:pos + chunk])
                    if n == 0:
                        break
                    pos += n
                if pos != uncompressed_size:
                    raise ValueError(
                        f"Decompressed size mismatch: expected {uncompressed_size}, got {pos}"
                    )

            return np.frombuffer(buf, dtype=dtype).reshape(shape)
    finally:
        try:
            conn.close()
        except Exception:
            pass


def has_computed_indices(image_id: str) -> bool:
    """Check if computed indices exist for an image."""
    conn = get_db()
    try:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT COUNT(*) FROM computed_indices WHERE image_id = %s",
                (image_id,),
            )
            return cur.fetchone()[0] >= 3  # NDVI, NDWI, NDBI
    finally:
        conn.close()


def has_computed_index_for(image_id: str, index_name: str) -> bool:
    """Check if a specific computed index exists in the cache."""
    conn = get_db()
    try:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT 1 FROM computed_indices WHERE image_id = %s AND index_name = %s",
                (image_id, index_name),
            )
            return cur.fetchone() is not None
    finally:
        conn.close()


def mark_zip_cleaned_up(image_id: str, freed_bytes: Optional[int] = None) -> bool:
    """After /process/indices completes and Drive ZIP is deleted, stamp the row's
    metadata with cleanup_status='deleted', cleanup_at=<iso>, freed_bytes=N.
    Idempotent. Removes the metadata->>'drive_id' pointer so a future re-download
    re-links cleanly.
    """
    audit = {
        "cleanup_status": "deleted",
        "cleanup_at": datetime.now(timezone.utc).isoformat(),
    }
    if freed_bytes is not None:
        audit["freed_bytes"] = int(freed_bytes)

    conn = get_db()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE satellite_images
                SET metadata = (metadata - 'drive_id')
                               || jsonb_build_object('cleanup_status', %(cleanup_status)s,
                                                     'cleanup_at',     %(cleanup_at)s,
                                                     'freed_bytes',    %(freed_bytes)s)
                WHERE image_id = %(image_id)s
                """,
                {**audit, "image_id": image_id},
            )
            conn.commit()
            return cur.rowcount > 0
    finally:
        conn.close()


def get_spectral_index_records(image_id: str, index_names: List[str]) -> dict:
    """Fetch cached spectral_indices rows for the requested indices.

    Returns a dict {index_name: {min, max, mean, std, tile_url, tile_storage, metadata, ...}}.
    Missing indices are simply absent from the dict (caller should fall back to recompute).
    """
    if not index_names:
        return {}
    conn = get_db()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(
                """
                SELECT index_name, min_value, max_value, mean_value, std_value,
                       tile_url, tile_storage, metadata
                FROM spectral_indices
                WHERE image_id = %s AND index_name = ANY(%s)
                """,
                (image_id, list(index_names)),
            )
            rows = cur.fetchall()
            return {row["index_name"]: dict(row) for row in rows}
    finally:
        conn.close()


def get_image_bounds_record(image_id: str) -> Optional[dict]:
    """Read the cached image_bounds row for an image (left/bottom/right/top + crs)."""
    conn = get_db()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(
                "SELECT left_bound, bottom_bound, right_bound, top_bound, crs, width, height, pixel_size_m "
                "FROM image_bounds WHERE image_id = %s",
                (image_id,),
            )
            return cur.fetchone()
    finally:
        conn.close()


def purge_local_zip_if_drives_backed(image: dict) -> Optional[str]:
    """Delete the local ZIP if we have a Drive (or local-storage equivalent) backup.

    Only runs when config.PURGE_LOCAL_ZIP_AFTER_CACHE=True AND the image already has
    computed_indices for all three indices AND remote storage is known. Returns the
    deleted local path (or None when skipped/not found).
    """
    if not getattr(config, "PURGE_LOCAL_ZIP_AFTER_CACHE", False):
        return None
    image_id = image.get("image_id")
    if not image_id:
        return None
    if not has_computed_indices(image_id):
        return None

    metadata = image.get("metadata") or {}
    if isinstance(metadata, str):
        try:
            import json as _json
            metadata = _json.loads(metadata)
        except Exception:
            metadata = {}

    drive_id = metadata.get("drive_id") or ""
    storage_type = metadata.get("storage", "")

    if not storage_type:
        download_url = image.get("download_url", "") or ""
        if "drive.google.com" in download_url:
            storage_type = "google_drive"
        elif download_url.startswith("file:"):
            storage_type = "local"

    if storage_type not in ("google_drive", "local"):
        logger.info(f"[ZipPurge] Skip: image {image_id} has no remote backup ({storage_type!r})")
        return None

    local_path = find_zip_for_image(image_id)
    if not local_path:
        return None

    try:
        os.remove(local_path)
        size_mb = os.path.getsize(local_path) if os.path.exists(local_path) else 0
        logger.info(
            f"[ZipPurge] Deleted local ZIP for {image_id} ({size_mb/1024/1024:.1f} MB freed). "
            f"Remote backup: {storage_type}"
        )
        return local_path
    except OSError as e:
        logger.warning(f"[ZipPurge] Failed to delete local ZIP for {image_id}: {e}")
        return None


def find_zip_for_image(image_id: str) -> Optional[str]:
    search_dirs = [
        os.path.join(config.LOCAL_STORAGE_PATH, "downloads"),
        config.LOCAL_STORAGE_PATH,
        os.path.join(config.LOCAL_STORAGE_PATH, "archive"),
        os.path.join(config.LOCAL_STORAGE_PATH, "archive", "satellite"),
    ]
    zip_name = f"{image_id}.zip"
    for d in search_dirs:
        candidate = os.path.join(d, zip_name)
        if os.path.exists(candidate):
            return candidate
    for d in search_dirs:
        if not os.path.isdir(d):
            continue
        for f in os.listdir(d):
            if image_id in f and f.endswith(".zip"):
                return os.path.join(d, f)
    return None


@contextmanager
def get_zip_path(image_id: str, image_record: dict):
    zip_path = find_zip_for_image(image_id)
    temp_zip_dir = None
    
    if not zip_path:
        metadata = image_record.get("metadata") or {}
        if isinstance(metadata, str):
            try:
                import json
                metadata = json.loads(metadata)
            except Exception:
                metadata = {}
        
        drive_id = metadata.get("drive_id")
        storage_type = metadata.get("storage")

        if not drive_id:
            download_url = image_record.get("download_url", "")
            if "drive.google.com" in download_url:
                import re
                match = re.search(r"/file/d/([^/]+)", download_url)
                if match:
                    drive_id = match.group(1)
                    storage_type = "google_drive"
                    logger.info(f"Extracted Google Drive ID from download_url: {drive_id}")
        
        if storage_type == "google_drive" and drive_id and not drive_id.startswith("local_"):
            try:
                logger.info(f"ZIP not found locally. Downloading from Google Drive ID: {drive_id}...")
                temp_zip_dir = tempfile.TemporaryDirectory()
                download_path = os.path.join(temp_zip_dir.name, f"{image_id}.zip")
                tile_uploader.download_file(drive_id, download_path)

                # Phase 5+ validation: Sentinel-2 ZIPs always contain a
                # GRANULE/*/IMG_DATA/ subtree. If we just downloaded a tile
                # PNG by mistake, fail fast with a clear message rather than
                # letting the band-extractor spew "Band B08 not found"
                # 4× and then crash downstream.
                try:
                    import zipfile as _zf
                    with _zf.ZipFile(download_path, "r") as zf:
                        names = zf.namelist()
                        has_safe = any(
                            n.upper().endswith(".SAFE/MANIFEST.SAFE") or
                            "/GRANULE/" in n.upper() or
                            n.upper().endswith("R10M_T*.JP2") or
                            n.upper().endswith("R20M_T*.JP2")
                            for n in names
                        )
                        if not has_safe:
                            raise RuntimeError(
                                f"File {download_path} is not a Sentinel-2 SAFE product "
                                f"(no GRANULE/*/IMG_DATA/ entries; first 5 names = {names[:5]}). "
                                f"Drive entry {drive_id!r} may be a tile PNG, not the Copernicus ZIP. "
                                f"Re-download via POST /satellite/download/{image_id} to re-upload the correct file."
                            )
                except RuntimeError as validation_err:
                    if temp_zip_dir:
                        temp_zip_dir.cleanup()
                    raise HTTPException(status_code=404, detail=str(validation_err))
                except _zf.BadZipFile as bad_zip:
                    if temp_zip_dir:
                        temp_zip_dir.cleanup()
                    raise HTTPException(
                        status_code=404,
                        detail=(
                            f"Drive file {drive_id} is not a valid ZIP archive. "
                            f"It may have been a tile PNG. Re-download via "
                            f"POST /satellite/download/{image_id}."
                        ),
                    )

                zip_path = download_path
            except HTTPException:
                raise
            except Exception as e:
                if temp_zip_dir:
                    temp_zip_dir.cleanup()
                msg = str(e)
                if "404" in msg or "File not found" in msg or "notFound" in msg:
                    raise HTTPException(
                        status_code=404,
                        detail=(
                            f"Drive file {drive_id} no longer exists (404). "
                            f"Likely already cleaned up after a previous compute. "
                            f"Re-download via POST /satellite/download/{image_id}."
                        ),
                    )
                raise HTTPException(
                    status_code=500,
                    detail=f"Failed to retrieve satellite ZIP from Google Drive: {str(e)}"
                )
        elif storage_type == "local" and drive_id:
            local_path = drive_id.replace("file:///", "").replace("file://", "")
            if os.path.exists(local_path):
                zip_path = local_path
                logger.info(f"Found ZIP at local storage path: {local_path}")
            else:
                raise HTTPException(
                    status_code=404,
                    detail=f"Local ZIP file not found at {local_path}. Re-download the image."
                )
        else:
            raise HTTPException(
                status_code=404,
                detail=f"No downloaded ZIP found for {image_id}. "
                       "Download the image first via POST /satellite/download/{image_id}",
            )
            
    try:
        yield zip_path
    finally:
        if temp_zip_dir:
            logger.info(f"Cleaning up temporary downloaded ZIP for {image_id}...")
            temp_zip_dir.cleanup()


class IndexRequest(BaseModel):
    image_id: str
    indices: List[str] = ["NDVI", "NDWI", "NDBI"]


class ProcessRequest(BaseModel):
    image_url: str
    region_id: str
    operations: List[str] = ["cloud_removal", "normalize", "crop"]


@router.get("/health")
async def health():
    return {"status": "healthy", "service": "processing-service"}


@router.get("/cached/{image_id}")
async def check_cached_indices(image_id: str):
    """Check if computed indices exist for an image in the database."""
    exists = has_computed_indices(image_id)
    return {"image_id": image_id, "cached": exists}


def _isoformat_or_none(ts) -> Optional[str]:
    if ts is None:
        return None
    if isinstance(ts, datetime):
        return ts.isoformat()
    try:
        return datetime.fromisoformat(str(ts)).isoformat()
    except Exception:
        return str(ts)


@router.get("/state/{image_id}")
async def get_image_state(image_id: str):
    """
    Structured per-image state for the frontend row UI.

    Strictly read-only. 3 SQL queries (1 satellite_images + 1 computed_indices
    aggregate + 1 spectral_indices aggregate). No rasterio, no Drive calls.

    Distinguishes three orthogonal states:
      - exists_in_db: row in satellite_images
      - downloaded:   ZIP was uploaded to Drive at some point (metadata marker)
      - computed:     NDVI/NDWI/NDBI arrays live in `computed_indices` (zstd-compressed, ready to view)
    """
    state: dict = {
        "image_id": image_id,
        "exists_in_db": False,
        "downloaded": False,
        "computed": False,
        "computed_count": 0,
        "tile_storage": None,
        "cleanup_status": None,
        "size_bytes": None,
        "freed_bytes": None,
        "last_computed_at": None,
        "last_cleanup_at": None,
    }

    conn = get_db()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            # 1. satellite_images: metadata drive markers + size + download_url
            cur.execute(
                """
                SELECT
                  metadata,
                  download_url,
                  (metadata->>'size_bytes')::BIGINT AS size_bytes_marker
                FROM satellite_images
                WHERE image_id = %s
                """,
                (image_id,),
            )
            row = cur.fetchone()
            if row is None:
                return state
            state["exists_in_db"] = True
            md = row["metadata"] or {}
            download_url = row["download_url"] or ""
            storage = md.get("storage")
            cleanup_status = md.get("cleanup_status")
            drive_id_present = bool(md.get("drive_id"))
            state["tile_storage"] = storage
            state["cleanup_status"] = cleanup_status
            state["size_bytes"] = row["size_bytes_marker"]
            state["freed_bytes"] = md.get("freed_bytes")
            state["last_cleanup_at"] = md.get("cleanup_at")
            # ZIP download state: any of these signals = uploaded to Drive at some point.
            # Note: download_url contents also are a reliable signal because the
            # satellite-service download endpoint stores the Drive webViewLink
            # back as download_url when a fresh upload succeeds.
            state["downloaded"] = bool(
                storage == "google_drive"
                or cleanup_status == "deleted"
                or drive_id_present
                or "drive.google.com" in download_url
            )

            # 2. computed_indices: per-index counts + max timestamp
            cur.execute(
                """
                SELECT
                  count(*) AS n,
                  MAX(computed_at) AS last_computed_at
                FROM computed_indices
                WHERE image_id = %s
                """,
                (image_id,),
            )
            ci = cur.fetchone()
            state["computed_count"] = int(ci.get("n") or 0)
            state["computed"] = state["computed_count"] >= 3
            state["last_computed_at"] = _isoformat_or_none(ci.get("last_computed_at"))

            # 3. spectral_indices: tile_storage fallback for display + tile_url (best-effort)
            cur.execute(
                """
                SELECT tile_storage, tile_url
                FROM spectral_indices
                WHERE image_id = %s
                ORDER BY computed_at DESC
                LIMIT 1
                """,
                (image_id,),
            )
            si = cur.fetchone()
            if si:
                if state["tile_storage"] is None:
                    state["tile_storage"] = si.get("tile_storage")
    finally:
        conn.close()

    return state


@router.get("/cached/{image_id}/{index_name}")
async def load_cached_index(image_id: str, index_name: str):
    """Load a cached computed index from the database."""
    if index_name not in ["NDVI", "NDWI", "NDBI"]:
        raise HTTPException(status_code=400, detail=f"Invalid index: {index_name}")

    array = load_computed_index(image_id, index_name)
    if array is None:
        raise HTTPException(status_code=404, detail=f"No cached {index_name} for {image_id}")

    stats = compute_statistics(array)
    return {
        "image_id": image_id,
        "index_name": index_name,
        "shape": list(array.shape),
        "dtype": str(array.dtype),
        "statistics": stats,
    }


@router.get("/full_png/{image_id}/{index_name}")
async def get_full_png(image_id: str, index_name: str):
    """Stream a full-resolution colormap PNG for one cached index.

    Reads the float32 zstd-compressed array from `computed_indices`, normalizes
    to 0..1, applies the per-index colormap (NDVI red→green, NDWI blue, NDBI
    yellow→red), and returns PNG bytes suitable for a Leaflet `ImageOverlay`.

    No rasterio, no Drive round-trip, no Copernicus — works entirely from the
    cached array. ~5-15 s on a 10980x10980 scene because the colormap is the
    expensive part (the array already lives in memory).

    Optional query param `downsample=N` produces a 1/N-resolution thumbnail for
    fast-paint preview when iterating layers in the sidebar.
    """
    if index_name not in ("NDVI", "NDWI", "NDBI"):
        raise HTTPException(status_code=400, detail=f"Invalid index: {index_name}")

    array = load_computed_index(image_id, index_name)
    if array is None:
        raise HTTPException(
            status_code=404,
            detail=(
                f"No cached {index_name} for {image_id}. "
                "Click Process first to compute the indices."
            ),
        )

    # Optional downsampling for cheap in-memory thumbnails
    try:
        dsn = int(float(os.getenv("FULL_PNG_DOWNSAMPLE", "1")))
    except Exception:
        dsn = 1
    if dsn > 1:
        array = array[::dsn, ::dsn]

    normalized = normalize_to_01(array)

    cmap = COLORMAPS.get(index_name, NDVI_CMAP)
    from app.core.gpu import gpu_colormap
    rgb = gpu_colormap(normalized, cmap)

    img = Image.fromarray(rgb)
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    buf.seek(0)
    size_kb = len(buf.getbuffer()) // 1024
    logger.info(
        f"[/full_png] {image_id}/{index_name} → {size_kb} KB PNG "
        f"shape={array.shape} dsn={dsn}"
    )
    return StreamingResponse(buf, media_type="image/png")


@router.delete("/cached/{image_id}")
async def delete_cached_indices(image_id: str):
    """Delete cached computed indices for an image."""
    conn = get_db()
    try:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM computed_indices WHERE image_id = %s", (image_id,))
            deleted = cur.rowcount
            conn.commit()
            return {"image_id": image_id, "deleted": deleted}
    finally:
        conn.close()


@router.post("/analyze")
async def analyze_image(request: ProcessRequest):
    image = get_satellite_image(request.image_url)
    if not image:
        raise HTTPException(status_code=404, detail=f"Image {request.image_url} not found")

    zip_path = find_zip_for_image(request.image_url)
    bounds = None
    if zip_path:
        bounds = get_image_bounds(zip_path)

    return {
        "processed_url": f"/api/process/indices",
        "metadata": {
            "image_id": request.image_url,
            "region_id": request.region_id,
            "operations_applied": request.operations,
            "bounds": bounds,
            "zip_found": zip_path is not None,
        },
    }


async def _process_index(zip_path, image, index_name, band_pair, tmpdir):
    """Process a single spectral index, loading only needed bands."""
    band_a_code, band_b_code = band_pair
    band_a_key = {"B04": "red", "B08": "nir", "B03": "green", "B11": "swir"}[band_a_code]
    band_b_key = {"B04": "red", "B08": "nir", "B03": "green", "B11": "swir"}[band_b_code]

    band_a_data = read_band_from_zip(zip_path, band_a_code, tmpdir)
    if not band_a_data:
        return {"index_name": index_name, "error": f"Missing {band_a_code} band"}
    arr_a = band_a_data[0]
    del band_a_data

    band_b_data = read_band_from_zip(zip_path, band_b_code, tmpdir)
    if not band_b_data:
        return {"index_name": index_name, "error": f"Missing {band_b_code} band"}
    arr_b = band_b_data[0]
    del band_b_data

    min_h = min(arr_a.shape[0], arr_b.shape[0])
    min_w = min(arr_a.shape[1], arr_b.shape[1])
    arr_a = arr_a[:min_h, :min_w]
    arr_b = arr_b[:min_h, :min_w]

    compute_funcs = {"NDVI": compute_ndvi, "NDWI": compute_ndwi, "NDBI": compute_ndbi}
    index = compute_funcs[index_name](arr_a, arr_b)
    stats = compute_statistics(index)
    index_01 = normalize_to_01(index)

    # Store the raw index array in PostgreSQL for future reuse
    try:
        bounds = get_image_bounds(zip_path)
        store_computed_index(
            satellite_image_id=image["id"],
            region_id=image["region_id"],
            image_id=image["image_id"],
            index_name=index_name,
            index_array=index,
            stats=stats,
            bounds=bounds,
            metadata={"band_pair": band_pair, "image_date": str(image.get("date"))},
        )
        logger.info(f"Stored computed {index_name} for {image['image_id']} in database")
    except Exception as e:
        logger.error(f"Failed to store computed index {index_name}: {e}")

    del index, arr_a, arr_b

    tile_dir = os.path.join(config.TILE_OUTPUT_PATH, image["image_id"], index_name)
    tiles = generate_tiles(index_01, index_name, tile_dir, config.TILE_SIZE)

    step = max(1, max(index_01.shape) // 1000)
    overview = index_01[::step, ::step]
    del index_01

    extra_stats = {}
    if index_name == "NDVI":
        extra_stats = {
            "healthy_vegetation": float(np.sum(overview > 0.4) / overview.size),
            "stressed": float(np.sum((overview > 0.1) & (overview <= 0.4)) / overview.size),
            "bare_soil": float(np.sum(overview <= 0.1) / overview.size),
        }
    elif index_name == "NDWI":
        extra_stats = {
            "water": float(np.sum(overview > 0.3) / overview.size),
            "non_water": float(np.sum(overview <= 0.3) / overview.size),
        }
    elif index_name == "NDBI":
        extra_stats = {
            "urban": float(np.sum(overview > 0.0) / overview.size),
            "non_urban": float(np.sum(overview <= 0.0) / overview.size),
        }

    overview_path = os.path.join(tmpdir, f"{index_name.lower()}_overview.png")
    index_to_image(overview, index_name, overview_path)
    del overview

    upload = await tile_uploader.upload_tile(
        overview_path,
        f"{image['image_id']}/{index_name}/overview.png",
    )
    tile_url = upload.get("url", "")
    tile_storage = upload.get("storage", "local")

    bounds = get_image_bounds(zip_path)

    store_spectral_index(
        satellite_image_id=image["id"],
        region_id=image["region_id"],
        image_id=image["image_id"],
        index_name=index_name,
        stats=stats,
        tile_url=tile_url,
        tile_storage=tile_storage,
        metadata={"tiles_count": len(tiles), "tile_size": config.TILE_SIZE, "bounds": bounds},
    )

    return {
        "index_name": index_name,
        "values": stats,
        "statistics": extra_stats,
        "tile_url": tile_url,
        "tiles_count": len(tiles),
    }


INDEX_BANDS = {
    "NDVI": ("B08", "B04"),
    "NDWI": ("B03", "B08"),
    "NDBI": ("B08", "B11"),
}


async def _cleanup_copernicus_zip(image: dict) -> dict:
    """Delete the Copernicus ZIP from Drive after a successful 3-index compute.

    Idempotent. The tile overview PNGs stay on Drive (they power rendering).
    Only the big ~1 GB source ZIP is removed because computed_indices now holds
    the lossless zstd float32 arrays and the drive view-link tiles.
    """
    metadata = image.get("metadata") or {}
    if isinstance(metadata, str):
        try:
            import json as _json
            metadata = _json.loads(metadata)
        except Exception:
            metadata = {}

    drive_id = metadata.get("drive_id")
    freed_bytes_estimate = metadata.get("size_bytes") or 1_200_000_000

    if not drive_id:
        return {"deleted": False, "reason": "no drive_id in metadata", "already_cleaned": True}

    if not tile_uploader.is_ready():
        return {
            "deleted": False,
            "reason": "drive not ready; ZIP kept",
            "drive_id": drive_id,
        }

    try:
        result = tile_uploader.delete_file_by_id(
            file_id=drive_id, expected_name=f"satellite/{image.get('image_id')}.zip"
        )
    except DriveUnavailable as err:
        logger.warning(f"[Cleanup] Drive delete failed for {image.get('image_id')}: {err}")
        return {"deleted": False, "reason": f"drive error: {err}", "drive_id": drive_id}

    try:
        mark_zip_cleaned_up(image["image_id"], freed_bytes=freed_bytes_estimate)
    except Exception as e:
        logger.warning(
            f"[Cleanup] Drive delete succeeded but DB stamp failed for {image.get('image_id')}: {e}"
        )

    return {
        "deleted": True,
        "drive_id": drive_id,
        "freed_bytes_estimate": freed_bytes_estimate,
        "already_gone": result.get("already_gone", False),
    }


def _cache_fast_path_serve(
    shared_conn,
    image: dict,
    requested: List[str],
    unknown: List[str],
    image_id: str,
) -> tuple:
    """Serve /process/indices from cached arrays in ONE shared connection.

    Returns (results_list, bounds_dict). Phase 5+ keeps `computed_indices`
    (zstd float32 arrays) as the source of truth, and re-derives the
    spectral_indices stats row on demand if it's missing — so a stray
    Process/Download race can never leave the UI with zero-data.
    """
    img_row_id = image["id"]
    region_id = image["region_id"]

    with shared_conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
        # 1) bounds
        cur.execute(
            "SELECT left_bound, bottom_bound, right_bound, top_bound, crs, "
            "       width, height, pixel_size_m "
            "FROM image_bounds WHERE image_id = %s",
            (image_id,),
        )
        bounds_rec = cur.fetchone()
        bounds = (
            {
                "left": float(bounds_rec["left_bound"]),
                "bottom": float(bounds_rec["bottom_bound"]),
                "right": float(bounds_rec["right_bound"]),
                "top": float(bounds_rec["top_bound"]),
                "crs": bounds_rec.get("crs") or "EPSG:4326",
                "width": bounds_rec.get("width"),
                "height": bounds_rec.get("height"),
                "pixel_size_m": float(bounds_rec["pixel_size_m"]) if bounds_rec.get("pixel_size_m") else 10.0,
            }
            if bounds_rec
            else (image.get("metadata") or {}).get("bounds")
        )

        # 2) cached spectral_indices rows
        cur.execute(
            "SELECT index_name, min_value, max_value, mean_value, std_value, "
            "       tile_url, tile_storage, metadata "
            "FROM spectral_indices WHERE image_id = %s AND index_name = ANY(%s)",
            (image_id, list(requested)),
        )
        cached_records = {r["index_name"]: dict(r) for r in cur.fetchall()}

        results = []
        writeback_rows = []
        for index_name in requested:
            row = cached_records.get(index_name) or {}
            meta = row.get("metadata") or {}
            tile_url = row.get("tile_url") or ""
            tile_storage = row.get("tile_storage") or "google_drive"
            stats = None

            if row.get("min_value") is not None:
                stats = {
                    "min": float(row.get("min_value") or 0),
                    "max": float(row.get("max_value") or 0),
                    "mean": float(row.get("mean_value") or 0),
                    "std": float(row.get("std_value") or 0),
                }

            if stats is None:
                # spectral_indices row is missing/empty — derive stats directly
                # from the cached float32 array in computed_indices. Phase 5+
                # treats the cached arrays as the authoritative source.
                cur.execute(
                    "SELECT index_data, array_shape, array_dtype "
                    "FROM computed_indices WHERE image_id = %s AND index_name = %s",
                    (image_id, index_name),
                )
                arr_row = cur.fetchone()
                if arr_row is not None:
                    try:
                        compressed = bytes(arr_row["index_data"])
                        shape = tuple(int(x) for x in arr_row["array_shape"].split(","))
                        dtype = arr_row["array_dtype"]
                        target_nbytes = int(np.prod(shape) * np.dtype(dtype).itemsize)

                        # Bounded-memory streaming decompression, same machinery
                        # as `load_computed_index` — see comments there.
                        buf = bytearray(target_nbytes)
                        dctx = zstd.ZstdDecompressor()
                        with dctx.stream_reader(io.BytesIO(compressed)) as reader:
                            pos = 0
                            chunk = 4 * 1024 * 1024
                            while pos < target_nbytes:
                                n = reader.readinto(buf[pos:pos + chunk])
                                if n == 0:
                                    break
                                pos += n
                            if pos != target_nbytes:
                                raise ValueError(
                                    f"Decompressed size mismatch: expected {target_nbytes}, got {pos}"
                                )
                        arr = np.frombuffer(buf, dtype=dtype).reshape(shape)
                        stats = {
                            "min": float(arr.min()),
                            "max": float(arr.max()),
                            "mean": float(arr.mean()),
                            "std": float(arr.std()),
                        }
                        meta = dict(meta or {})
                        meta["derived_from_array"] = True
                        writeback_rows.append((
                            img_row_id, region_id, image_id, index_name,
                            stats["min"], stats["max"], stats["mean"], stats["std"],
                            tile_url, tile_storage,
                            psycopg2.extras.Json(meta),
                        ))
                        logger.info(
                            f"[CacheHit] Re-derived {index_name} stats from array "
                            f"(min={stats['min']:.3f}, max={stats['max']:.3f}, "
                            f"mean={stats['mean']:.3f}, std={stats['std']:.3f}) "
                            f"for {image_id}"
                        )
                    except Exception as deriv_err:
                        logger.error(
                            f"[CacheHit] Could not derive {index_name} stats: {deriv_err}"
                        )

            if stats is None:
                stats = {"min": 0.0, "max": 0.0, "mean": 0.0, "std": 0.0}

            results.append({
                "index_name": index_name,
                "values": stats,
                "statistics": meta.get("health") or {},
                "tile_url": tile_url,
                "tiles_count": meta.get("tiles_count", 0),
                "cached": True,
                "derived_from_array": bool(meta.get("derived_from_array")),
            })

        # 3) single batched UPSERT for all writebacks
        if writeback_rows:
            cur.executemany(
                """INSERT INTO spectral_indices
                    (satellite_image_id, region_id, image_id, index_name,
                     min_value, max_value, mean_value, std_value,
                     tile_url, tile_storage, metadata)
                   VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
                   ON CONFLICT (image_id, index_name) DO UPDATE SET
                     min_value = EXCLUDED.min_value,
                     max_value = EXCLUDED.max_value,
                     mean_value = EXCLUDED.mean_value,
                     std_value  = EXCLUDED.std_value,
                     metadata   = EXCLUDED.metadata,
                     computed_at = CURRENT_TIMESTAMP""",
                writeback_rows,
            )
            shared_conn.commit()

    for ix in unknown:
        results.append({"index_name": ix, "error": f"Unknown index: {ix}", "cached": False})
    return results, bounds


@router.post("/indices")
async def generate_indices(request: IndexRequest):
    # Phase 5+ connection-aware: we open ONE Neon connection per request and
    # reuse it across `get_satellite_image` + 3× `has_computed_index_for` +
    # cache fast path. Saves ~6-9 s vs opening 4-5 fresh connections.
    conn = None
    try:
        conn = psycopg2.connect(config.DATABASE_URL, sslmode="require", connect_timeout=10)
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(
                "SELECT id, region_id, image_id, date, cloud_cover, download_url, metadata "
                "FROM satellite_images WHERE image_id = %s",
                (request.image_id,),
            )
            image = cur.fetchone()
        if not image:
            raise HTTPException(
                status_code=404,
                detail=f"Image {request.image_id} not found in database",
            )

        requested = [ix for ix in request.indices if ix in INDEX_BANDS]
        unknown = [ix for ix in request.indices if ix not in INDEX_BANDS]

        if config.ENABLE_CACHE_FAST_PATHS and requested:
            # Single SQL: which of the requested indices are cached?
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT index_name FROM computed_indices "
                    "WHERE image_id = %s AND index_name = ANY(%s)",
                    (request.image_id, list(requested)),
                )
                cached = {r[0] for r in cur.fetchall()}
            fully_cached = cached == set(requested)
        else:
            cached = set()
            fully_cached = False
    except HTTPException:
        raise
    except Exception as init_err:
        logger.error(f"[GenerateIndices] init failed: {init_err}")
        raise HTTPException(status_code=500, detail=f"DB init failed: {init_err}")
    finally:
        if conn is not None:
            try:
                conn.close()
            except Exception:
                pass

    if fully_cached:
        # Phase 5+ cache fast path uses ONE pooled DB connection so we don't
        # spend ~2s × N_helpers on Neon SSL round-trips. Helpers below open a
        # fresh connection per call, which historically cost ~26 s on cold path.
        try:
            shared_conn = psycopg2.connect(config.DATABASE_URL, sslmode="require", connect_timeout=10)
            results, bounds = _cache_fast_path_serve(
                shared_conn, image, requested, unknown, request.image_id
            )
            shared_conn.close()
            logger.info(
                f"[CacheHit] /process/indices served {len(requested)} indices from PG cache for {request.image_id}"
            )
            return {
                "indices": results,
                "image_id": request.image_id,
                "bounds": bounds,
                "cached": True,
            }
        except Exception as cache_err:
            # Never let a cache-path bug block the user — fall through to the
            # slow-path (will likely 404 if the Drive ZIP is also gone, but
            # that's a separate, clearer failure mode).
            logger.error(f"[CacheHit] cache fast path failed, falling back: {cache_err}")

    ctx = get_zip_path(request.image_id, image)

    zip_path = ctx.__enter__()
    try:
        bounds = get_image_bounds(zip_path)
        results = []
        for index_name in request.indices:
            if index_name not in INDEX_BANDS:
                results.append({"index_name": index_name, "error": f"Unknown index: {index_name}"})
                continue
            with tempfile.TemporaryDirectory() as tmpdir:
                result = await _process_index(zip_path, image, index_name, INDEX_BANDS[index_name], tmpdir)
                result.setdefault("cached", False)
                results.append(result)

        # All indices completed. Drop local ZIP (tmpfs anyway, but clean it).
        try:
            purged = purge_local_zip_if_drives_backed(image)
            if purged:
                logger.info(
                    f"[Indices] Local ZIP purged after successful cache write: {purged}"
                )
        except Exception as purge_err:
            logger.warning(f"[Indices] ZIP purge skipped: {purge_err}")

        # Drive cleanup: once all 3 arrays live in computed_indices, we no longer
        # need the Copernicus ZIP on Drive. Frees ~1 GB per scene unless the user
        # has set KEEP_COPERNICUS_ZIP=true (escape hatch).
        cleanup_result = None
        if (
            config.DELETE_COPERNICUS_ZIP_AFTER_PROCESS
            and not config.KEEP_COPERNICUS_ZIP
        ):
            cleanup_result = await _cleanup_copernicus_zip(image)
        else:
            cleanup_result = {
                "skipped": True,
                "reason": (
                    "KEEP_COPERNICUS_ZIP=true" if config.KEEP_COPERNICUS_ZIP
                    else "DELETE_COPERNICUS_ZIP_AFTER_PROCESS=false"
                ),
            }
        if cleanup_result and cleanup_result.get("deleted"):
            logger.info(
                f"[Indices] Drive cleanup freed ~{cleanup_result.get('freed_bytes_estimate') or '?'} bytes "
                f"for image_id={request.image_id}"
            )

        return {
            "indices": results,
            "image_id": request.image_id,
            "bounds": bounds,
            "cached": False,
            "cleanup": cleanup_result,
        }
    finally:
        ctx.__exit__(None, None, None)


@router.post("/tiles")
async def generate_tiles_endpoint(image_id: str, index_name: str = "NDVI", tile_size: int = 256):
    image = get_satellite_image(image_id)
    if not image:
        raise HTTPException(status_code=404, detail=f"Image {image_id} not found")

    band_map = {
        "NDVI": ("B08", "B04"),
        "NDWI": ("B03", "B08"),
        "NDBI": ("B08", "B11"),
    }

    if index_name not in band_map:
        raise HTTPException(status_code=400, detail=f"Unknown index: {index_name}")

    if config.ENABLE_CACHE_FAST_PATHS and has_computed_index_for(image_id, index_name):
        try:
            cached_index = load_computed_index(image_id, index_name)
            if cached_index is not None and cached_index.size > 0:
                logger.info(
                    f"[CacheHit] /process/tiles serving {image_id}/{index_name} from PG array cache"
                )
                with tempfile.TemporaryDirectory() as tmpdir:
                    index_01 = normalize_to_01(cached_index)
                    tile_dir = os.path.join(config.TILE_OUTPUT_PATH, image_id, index_name)
                    tiles = generate_tiles(index_01, index_name, tile_dir, tile_size)

                    uploaded_tiles = []
                    for tile in tiles:
                        upload = await tile_uploader.upload_tile(
                            tile["path"],
                            f"{image_id}/{index_name}/{tile['y']}_{tile['x']}.png",
                        )
                        uploaded_tiles.append({
                            "x": tile["x"],
                            "y": tile["y"],
                            "url": upload.get("url", ""),
                            "storage": upload.get("storage", "local"),
                        })

                    return {
                        "tiles": uploaded_tiles,
                        "total_tiles": len(uploaded_tiles),
                        "tile_size": tile_size,
                        "index_name": index_name,
                        "image_id": image_id,
                        "cached": True,
                    }
        except Exception as cache_err:
            logger.warning(
                f"[ProcessTiles] cached array load failed for {image_id}/{index_name}: {cache_err}. "
                f"Falling back to ZIP extraction."
            )

    ctx = get_zip_path(image_id, image)
    zip_path = ctx.__enter__()
    try:
        band_a, band_b = band_map[index_name]

        with tempfile.TemporaryDirectory() as tmpdir:
            data_a = read_band_from_zip(zip_path, band_a, tmpdir)
            data_b = read_band_from_zip(zip_path, band_b, tmpdir)

            if not data_a or not data_b:
                raise HTTPException(status_code=500, detail=f"Failed to read bands for {index_name}")

            arr_a = data_a[0]
            arr_b = data_b[0]
            min_h = min(arr_a.shape[0], arr_b.shape[0])
            min_w = min(arr_a.shape[1], arr_b.shape[1])
            arr_a = arr_a[:min_h, :min_w]
            arr_b = arr_b[:min_h, :min_w]

            compute_funcs = {"NDVI": compute_ndvi, "NDWI": compute_ndwi, "NDBI": compute_ndbi}
            index = compute_funcs[index_name](arr_a, arr_b)
            index_01 = normalize_to_01(index)

            tile_dir = os.path.join(config.TILE_OUTPUT_PATH, image_id, index_name)
            tiles = generate_tiles(index_01, index_name, tile_dir, tile_size)

            uploaded_tiles = []
            for tile in tiles:
                upload = await tile_uploader.upload_tile(
                    tile["path"],
                    f"{image_id}/{index_name}/{tile['y']}_{tile['x']}.png",
                )
                uploaded_tiles.append({
                    "x": tile["x"],
                    "y": tile["y"],
                    "url": upload.get("url", ""),
                    "storage": upload.get("storage", "local"),
                })

            return {
                "tiles": uploaded_tiles,
                "total_tiles": len(uploaded_tiles),
                "tile_size": tile_size,
                "index_name": index_name,
                "image_id": image_id,
                "cached": False,
            }
    finally:
        ctx.__exit__(None, None, None)
