"""
Sentinel-2 ZIP extraction.
Reads individual band .jp2 files from downloaded Sentinel-2 product ZIPs.
"""
import os
import zipfile
import tempfile
import logging
from typing import Optional

import numpy as np
import rasterio
from rasterio.io import MemoryFile

logger = logging.getLogger(__name__)

SENTINEL2_BAND_PATTERN = "GRANULE/*/IMG_DATA/R10m/*{}.jp2"
SENTINEL2_BAND_PATTERN_20M = "GRANULE/*/IMG_DATA/R20m/*{}.jp2"

BAND_FILE_SUFFIXES = {
    "B02": ["_B02_10m"],
    "B03": ["_B03_10m"],
    "B04": ["_B04_10m"],
    "B08": ["_B08_10m"],
    "B11": ["_B11_20m", "_B11_10m"],
}


def find_band_in_zip(zip_path: str, band: str) -> Optional[str]:
    suffixes = BAND_FILE_SUFFIXES.get(band, [f"_{band}_10m", f"_{band}_20m"])
    try:
        with zipfile.ZipFile(zip_path, "r") as zf:
            for suffix in suffixes:
                for name in zf.namelist():
                    if suffix.lower() in name.lower() and name.lower().endswith(".jp2"):
                        return name
    except zipfile.BadZipFile:
        logger.error(f"Bad zip file: {zip_path}")
    return None


def extract_band_from_zip(zip_path: str, band: str, work_dir: str) -> Optional[str]:
    band_file = find_band_in_zip(zip_path, band)
    if not band_file:
        logger.warning(f"Band {band} not found in {zip_path}")
        return None

    try:
        with zipfile.ZipFile(zip_path, "r") as zf:
            zf.extract(band_file, work_dir)
            return os.path.join(work_dir, band_file)
    except Exception as e:
        logger.error(f"Failed to extract {band} from {zip_path}: {e}")
        return None


def read_band(band_path: str) -> tuple:
    with rasterio.open(band_path) as src:
        data = src.read(1).astype(np.float32)
        profile = src.profile.copy()
        transform = src.transform
        crs = src.crs
    return data, profile, transform, crs


def read_band_from_zip(zip_path: str, band: str, work_dir: str) -> Optional[tuple]:
    band_path = extract_band_from_zip(zip_path, band, work_dir)
    if not band_path:
        return None
    try:
        return read_band(band_path)
    finally:
        if band_path and os.path.exists(band_path):
            os.remove(band_path)


def get_image_bounds(zip_path: str) -> Optional[dict]:
    import rasterio.warp
    for band in ["B04", "B08", "B02"]:
        band_file = find_band_in_zip(zip_path, band)
        if not band_file:
            continue
        try:
            with zipfile.ZipFile(zip_path, "r") as zf:
                with zf.open(band_file) as f:
                    with MemoryFile(f.read()) as mem:
                        with mem.open() as src:
                            bounds = src.bounds
                            left, bottom, right, top = rasterio.warp.transform_bounds(
                                src.crs, "EPSG:4326", bounds.left, bounds.bottom, bounds.right, bounds.top
                            )
                            return {
                                "left": left,
                                "bottom": bottom,
                                "right": right,
                                "top": top,
                                "crs": "EPSG:4326",
                                "width": src.width,
                                "height": src.height,
                            }
        except Exception:
            continue
    return None
