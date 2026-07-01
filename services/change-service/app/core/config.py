import os
from dataclasses import dataclass


@dataclass
class Settings:
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL",
        "postgresql://geowatch:geowatch_secret@localhost:5432/geowatch",
    )
    LOCAL_STORAGE_PATH: str = os.getenv("LOCAL_STORAGE_PATH", "./storage/uploads")
    OPEN_METEO_ARCHIVE_URL: str = "https://archive-api.open-meteo.com/v1/archive"
    OPEN_METEO_FORECAST_URL: str = "https://api.open-meteo.com/v1/forecast"
    CHANGE_DETECTION_THRESHOLD: float = float(os.getenv("CHANGE_THRESHOLD", "0.2"))
    SEVERITY_VEG_WEIGHT: float = 0.40
    SEVERITY_WATER_WEIGHT: float = 0.35
    SEVERITY_URBAN_WEIGHT: float = 0.25
    TILE_SIZE: int = 256


settings = Settings()
