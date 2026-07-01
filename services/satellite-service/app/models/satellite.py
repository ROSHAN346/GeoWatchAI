from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime

class Coordinates(BaseModel):
    lat: float
    lng: float

class Region(BaseModel):
    id: str
    name: str
    coordinates: List[Coordinates]
    area: float

class SatelliteImage(BaseModel):
    id: str
    region_id: str
    date: str
    cloud_cover: float
    download_url: str
    metadata: dict
    created_at: datetime = datetime.utcnow()

class FetchRequest(BaseModel):
    region_id: str
    coordinates: List[Coordinates]
    start_date: str
    end_date: str
    max_cloud_cover: int = 20

class FetchResponse(BaseModel):
    images: List[SatelliteImage]
    count: int