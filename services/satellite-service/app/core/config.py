import os
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://geowatch:geowatch_secret@localhost:5432/geowatch")
COPERNICUS_CLIENT_ID = os.getenv("COPERNICUS_CLIENT_ID", "")
COPERNICUS_CLIENT_SECRET = os.getenv("COPERNICUS_CLIENT_SECRET", "")
USGS_USERNAME = os.getenv("USGS_USERNAME", "")
USGS_PASSWORD = os.getenv("USGS_PASSWORD", "")