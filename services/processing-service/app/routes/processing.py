"""
Processing service API endpoints.
Real implementations for NDVI/NDWI/NDBI computation and tile generation.
"""
import os
import tempfile
import logging
from typing import List, Optional
from contextlib import contextmanager

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
import psycopg2
import psycopg2.extras
import numpy as np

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
)
from app.core.storage import tile_uploader

logger = logging.getLogger(__name__)
router = APIRouter()


def get_db():
    return psycopg2.connect(config.DATABASE_URL)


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
                zip_path = download_path
            except Exception as e:
                if temp_zip_dir:
                    temp_zip_dir.cleanup()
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


@router.post("/indices")
async def generate_indices(request: IndexRequest):
    image = get_satellite_image(request.image_id)
    if not image:
        raise HTTPException(status_code=404, detail=f"Image {request.image_id} not found in database")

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
                results.append(result)
        return {"indices": results, "image_id": request.image_id, "bounds": bounds}
    finally:
        ctx.__exit__(None, None, None)


@router.post("/tiles")
async def generate_tiles_endpoint(image_id: str, index_name: str = "NDVI", tile_size: int = 256):
    image = get_satellite_image(image_id)
    if not image:
        raise HTTPException(status_code=404, detail=f"Image {image_id} not found")

    ctx = get_zip_path(image_id, image)
    zip_path = ctx.__enter__()
    try:
        band_map = {
            "NDVI": ("B08", "B04"),
            "NDWI": ("B03", "B08"),
            "NDBI": ("B08", "B11"),
        }

        if index_name not in band_map:
            raise HTTPException(status_code=400, detail=f"Unknown index: {index_name}")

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
            }
    finally:
        ctx.__exit__(None, None, None)
