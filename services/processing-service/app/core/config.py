import os


DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://geowatch:geowatch_secret@localhost:5432/geowatch",
)

LOCAL_STORAGE_PATH = os.getenv("LOCAL_STORAGE_PATH", "./storage/uploads")
TILE_OUTPUT_PATH = os.getenv("TILE_OUTPUT_PATH", "./storage/tiles")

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
