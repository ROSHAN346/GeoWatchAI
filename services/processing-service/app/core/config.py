import os


DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://geowatch:geowatch_secret@localhost:5432/geowatch",
)

LOCAL_STORAGE_PATH = os.getenv("LOCAL_STORAGE_PATH", "/tmp/geowatch_scratch")
TILE_OUTPUT_PATH = os.getenv("TILE_OUTPUT_PATH", "/tmp/geowatch_tiles")

GOOGLE_DRIVE_FOLDER_ID = os.getenv("GOOGLE_DRIVE_FOLDER_ID", "")
GOOGLE_OAUTH_CREDENTIALS = os.getenv("GOOGLE_OAUTH_CREDENTIALS", "credentials/google_oauth.json")
GOOGLE_OAUTH_TOKEN = os.getenv("GOOGLE_OAUTH_TOKEN", "credentials/google_token.json")

TILE_SIZE = 256

BAND_MAPPING = {
    "B02": "blue",
    "B03": "green",
    "B04": "red",
    "B08": "nir",
    "B11": "swir",
}


PURGE_LOCAL_ZIP_AFTER_CACHE = os.getenv("PURGE_LOCAL_ZIP_AFTER_CACHE", "true").lower() in (
    "1", "true", "yes", "on",
)
"""
When True, /process/indices will delete the local Copernicus ZIP after a successful
3-index cache write IF the image has a remote backup (Google Drive copy OR
file:// local copy). Default is True now that tmpfs is in use so the local copy
is on RAM and gets wiped on container restart anyway.
"""


ENABLE_CACHE_FAST_PATHS = os.getenv("ENABLE_CACHE_FAST_PATHS", "true").lower() in (
    "1", "true", "yes", "on",
)
"""
Master switch for the Phase 4 cache fast paths (/process/indices and /process/tiles).
Set False to force full recomputation (useful for benchmarking GPU vs DB-only paths).
"""


DELETE_COPERNICUS_ZIP_AFTER_PROCESS = os.getenv(
    "DELETE_COPERNICUS_ZIP_AFTER_PROCESS", "true"
).lower() in ("1", "true", "yes", "on")
"""
When True (default), /process/indices will, after a successful full compute + cache
write of all 3 indices, delete the Copernicus ZIP from Google Drive and stamp
audit markers (cleanup_status, cleanup_at, freed_bytes) onto satellite_images.metadata.
NDVI/NDWI/NDBI arrays remain in Neon as the single source of truth.
"""


KEEP_COPERNICUS_ZIP = os.getenv("KEEP_COPERNICUS_ZIP", "false").lower() in (
    "1", "true", "yes", "on",
)
"""
Escape hatch: when True, /process/indices NEVER deletes the Copernicus ZIP from
Drive. Use this if you need raw bands later for new indices (EVI, SAVI, etc.)
that depend on the original ZIP.
"""
