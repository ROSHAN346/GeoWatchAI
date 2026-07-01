"""
Sentinel-2 ZIP band reader for change detection.
Reads individual band .jp2 files from downloaded Sentinel-2 product ZIPs.
Supports local files and Google Drive downloads.
"""
import os
import io
import json
import zipfile
import tempfile
import logging
from typing import Optional, Dict, Tuple

import numpy as np
import rasterio
from rasterio.io import MemoryFile

from app.core.config import settings

logger = logging.getLogger(__name__)

SENTINEL2_BAND_PATTERN_10M = "GRANULE/*/IMG_DATA/R10m/*{}.jp2"
SENTINEL2_BAND_PATTERN_20M = "GRANULE/*/IMG_DATA/R20m/*{}.jp2"

BAND_FILE_SUFFIXES = {
    "B02": ["_B02_10m"],
    "B03": ["_B03_10m"],
    "B04": ["_B04_10m"],
    "B08": ["_B08_10m"],
    "B11": ["_B11_20m", "_B11_10m"],
}

BAND_PIXEL_SIZE = {
    "B02": 10.0,
    "B03": 10.0,
    "B04": 10.0,
    "B08": 10.0,
    "B11": 20.0,
}


class GoogleDriveDownloader:
    def __init__(self):
        self.service = None
        self.demo_mode = True
        self._init_drive()

    def _init_drive(self):
        oauth_path = os.getenv("GOOGLE_OAUTH_CREDENTIALS", "credentials/google_oauth.json")
        token_path = os.getenv("GOOGLE_OAUTH_TOKEN", "credentials/google_token.json")

        if os.path.exists(oauth_path) and os.path.exists(token_path):
            try:
                from google.oauth2.credentials import Credentials
                from google.auth.transport.requests import Request
                from googleapiclient.discovery import build

                with open(token_path) as f:
                    token_data = json.load(f)

                creds = Credentials(
                    token=token_data.get("access_token"),
                    refresh_token=token_data.get("refresh_token"),
                    token_uri="https://oauth2.googleapis.com/token",
                    client_id=token_data.get("client_id"),
                    client_secret=token_data.get("client_secret"),
                )

                if creds.expired or not creds.valid:
                    creds.refresh(Request())
                    token_data["access_token"] = creds.token
                    with open(token_path, "w") as f:
                        json.dump(token_data, f)

                self.service = build("drive", "v3", credentials=creds)
                self.demo_mode = False
                logger.info("[DriveDownloader] Google Drive authenticated")
            except Exception as e:
                logger.warning(f"[DriveDownloader] Drive init failed: {e}. Using local only.")
                self.demo_mode = True
        else:
            logger.info("[DriveDownloader] No Drive credentials. Using local only.")
            self.demo_mode = True

    def download_file(self, file_id: str, local_path: str):
        if self.demo_mode or not self.service:
            raise ValueError("Google Drive not available")

        from googleapiclient.http import MediaIoBaseDownload

        os.makedirs(os.path.dirname(local_path) or ".", exist_ok=True)
        request = self.service.files().get_media(fileId=file_id)

        with io.FileIO(local_path, "wb") as fh:
            downloader = MediaIoBaseDownload(fh, request)
            done = False
            while not done:
                status, done = downloader.next_chunk()
                if status:
                    logger.info(f"[DriveDownloader] Download progress: {int(status.progress() * 100)}%")


_drive_downloader = None


def _get_downloader() -> GoogleDriveDownloader:
    global _drive_downloader
    if _drive_downloader is None:
        _drive_downloader = GoogleDriveDownloader()
    return _drive_downloader


def find_zip_for_image(image_id: str) -> Optional[str]:
    """Search for a downloaded Sentinel-2 ZIP file by image ID."""
    search_dirs = [
        os.path.join(settings.LOCAL_STORAGE_PATH, "downloads"),
        settings.LOCAL_STORAGE_PATH,
        os.path.join(settings.LOCAL_STORAGE_PATH, "archive"),
        os.path.join(settings.LOCAL_STORAGE_PATH, "archive", "satellite"),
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


def _extract_drive_id_from_url(url: str) -> Optional[str]:
    """Extract Google Drive file ID from a download URL."""
    import re
    match = re.search(r"/file/d/([^/]+)", url)
    if match:
        return match.group(1)
    match = re.search(r"id=([^&]+)", url)
    if match:
        return match.group(1)
    return None


def download_zip_from_drive(image_id: str, metadata: dict = None, download_url: str = None) -> Optional[str]:
    """Download a Sentinel-2 ZIP from Google Drive if not available locally."""
    downloader = _get_downloader()
    if downloader.demo_mode:
        return None

    if isinstance(metadata, str):
        try:
            metadata = json.loads(metadata)
        except Exception:
            metadata = None

    drive_id = None
    if metadata:
        drive_id = metadata.get("drive_id")

    if not drive_id and download_url:
        drive_id = _extract_drive_id_from_url(download_url)

    if not drive_id:
        return None

    download_dir = os.path.join(settings.LOCAL_STORAGE_PATH, "downloads")
    os.makedirs(download_dir, exist_ok=True)
    local_path = os.path.join(download_dir, f"{image_id}.zip")

    try:
        logger.info(f"[DriveDownloader] Downloading {image_id} from Google Drive...")
        downloader.download_file(drive_id, local_path)
        logger.info(f"[DriveDownloader] Downloaded to {local_path}")
        return local_path
    except Exception as e:
        logger.error(f"[DriveDownloader] Failed to download {image_id}: {e}")
        return None


def find_zip_for_image(image_id: str) -> Optional[str]:
    """Search for a downloaded Sentinel-2 ZIP file by image ID."""
    search_dirs = [
        os.path.join(settings.LOCAL_STORAGE_PATH, "downloads"),
        settings.LOCAL_STORAGE_PATH,
        os.path.join(settings.LOCAL_STORAGE_PATH, "archive"),
        os.path.join(settings.LOCAL_STORAGE_PATH, "archive", "satellite"),
    ]

    zip_name = f"{image_id}.zip"
    for d in search_dirs:
        candidate = os.path.join(d, zip_name)
        if os.path.exists(candidate):
            return candidate

    # Fuzzy search: any zip containing the image_id
    for d in search_dirs:
        if not os.path.isdir(d):
            continue
        for f in os.listdir(d):
            if image_id in f and f.endswith(".zip"):
                return os.path.join(d, f)

    return None


def find_band_in_zip(zip_path: str, band: str) -> Optional[str]:
    """Find a band JP2 file inside a Sentinel-2 ZIP."""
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


def read_band_from_zip(
    zip_path: str, band: str, work_dir: str, downsample_factor: int = 10
) -> Optional[Tuple[np.ndarray, dict, np.ndarray, str]]:
    """
    Extract and read a single band from a Sentinel-2 ZIP.
    Optionally downsample during read to save memory.
    Returns (array, profile, transform, crs) or None.
    """
    band_file = find_band_in_zip(zip_path, band)
    if not band_file:
        logger.warning(f"Band {band} not found in {zip_path}")
        return None

    try:
        with zipfile.ZipFile(zip_path, "r") as zf:
            with zf.open(band_file) as f:
                with MemoryFile(f.read()) as mem:
                    with mem.open() as src:
                        if downsample_factor > 1:
                            h = src.height // downsample_factor
                            w = src.width // downsample_factor
                            data = src.read(1, out_shape=(h, w)).astype(np.float32)
                            transform = src.transform * src.transform.scale(
                                src.width / w, src.height / h
                            )
                        else:
                            data = src.read(1).astype(np.float32)
                            transform = src.transform
                        profile = src.profile.copy()
                        crs = src.crs
                        return data, profile, transform, crs
    except Exception as e:
        logger.error(f"Failed to read band {band} from {zip_path}: {e}")
        return None


def read_bands_for_change_detection(
    zip_path: str, work_dir: str, downsample_factor: int = 10
) -> Dict[str, Tuple[np.ndarray, np.ndarray]]:
    """
    Read all bands needed for change detection from a single ZIP.
    Returns dict with keys 'red', 'nir', 'green', 'swir', each being (array, transform).
    """
    needed_bands = ["B04", "B08", "B03", "B11"]
    band_names = {"B04": "red", "B08": "nir", "B03": "green", "B11": "swir"}

    result = {}
    for band_code in needed_bands:
        band_data = read_band_from_zip(zip_path, band_code, work_dir, downsample_factor)
        if band_data is None:
            raise ValueError(
                f"Band {band_code} not found in ZIP. "
                "Ensure the image has been fully downloaded and processed."
            )
        array, profile, transform, crs = band_data
        result[band_names[band_code]] = (array, transform)

    return result


def _resample_to_match(source: np.ndarray, target_shape: Tuple[int, int]) -> np.ndarray:
    """Resample a 2D array to match target shape using nearest-neighbor interpolation."""
    from scipy.ndimage import zoom
    src_h, src_w = source.shape
    tgt_h, tgt_w = target_shape
    if src_h == tgt_h and src_w == tgt_w:
        return source
    zoom_h = tgt_h / src_h
    zoom_w = tgt_w / src_w
    return zoom(source, (zoom_h, zoom_w), order=0).astype(np.float32)


def compute_indices_from_bands(
    bands: Dict[str, Tuple[np.ndarray, np.ndarray]],
) -> Dict[str, Tuple[np.ndarray, np.ndarray]]:
    """
    Compute NDVI, NDWI, NDBI from raw band arrays.
    Handles resolution differences (e.g. B11 at 20m vs B04/B08 at 10m).
    Returns dict with keys 'NDVI', 'NDWI', 'NDBI', each being (index_array, transform).
    """
    red, red_transform = bands["red"]
    nir, nir_transform = bands["nir"]
    green, green_transform = bands["green"]
    swir, swir_transform = bands["swir"]

    target_shape = nir.shape

    if red.shape != target_shape:
        red = _resample_to_match(red, target_shape)
    if green.shape != target_shape:
        green = _resample_to_match(green, target_shape)
    if swir.shape != target_shape:
        swir = _resample_to_match(swir, target_shape)

    ndvi = (nir - red) / (nir + red + 1e-10)
    ndwi = (green - nir) / (green + nir + 1e-10)
    ndbi = (swir - nir) / (swir + nir + 1e-10)

    return {
        "NDVI": (ndvi, red_transform),
        "NDWI": (ndwi, red_transform),
        "NDBI": (ndbi, red_transform),
    }


def get_image_bounds(zip_path: str) -> Optional[dict]:
    """Get the geographic bounds of a Sentinel-2 image from its ZIP."""
    for band in ["B04", "B08", "B02"]:
        band_file = find_band_in_zip(zip_path, band)
        if not band_file:
            continue
        try:
            import rasterio.warp
            with zipfile.ZipFile(zip_path, "r") as zf:
                with zf.open(band_file) as f:
                    with MemoryFile(f.read()) as mem:
                        with mem.open() as src:
                            bounds = src.bounds
                            left, bottom, right, top = rasterio.warp.transform_bounds(
                                src.crs, "EPSG:4326",
                                bounds.left, bounds.bottom,
                                bounds.right, bounds.top,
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
