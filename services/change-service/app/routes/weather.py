from datetime import date
from typing import List, Optional

import httpx
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.core.database import (
    get_recent_weather,
    upsert_weather_records,
)

router = APIRouter()


OPEN_METEO_ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"
OPEN_METEO_FORECAST_URL = "https://api.open-meteo.com/v1/forecast"


class WeatherFetchRequest(BaseModel):
    region_id: int
    latitude: float
    longitude: float
    start_date: str
    end_date: str


class WeatherRecord(BaseModel):
    date: str
    temp_max: Optional[float] = None
    temp_min: Optional[float] = None
    precipitation: Optional[float] = None
    wind_speed: Optional[float] = None
    humidity: Optional[float] = None


class WeatherFetchResponse(BaseModel):
    region_id: int
    fetched: int
    records: List[WeatherRecord]


class WeatherCurrentResponse(BaseModel):
    region_id: int
    temperature: float
    humidity: float
    wind_speed: float
    condition: str
    icon: str


_CONDITION_MAP = {
    0: ("Clear", "sun"),
    1: ("Mainly Clear", "sun"),
    2: ("Partly Cloudy", "cloud-sun"),
    3: ("Overcast", "cloud"),
    45: ("Foggy", "cloud-fog"),
    48: ("Depositing Rime Fog", "cloud-fog"),
    51: ("Light Drizzle", "cloud-drizzle"),
    53: ("Moderate Drizzle", "cloud-drizzle"),
    55: ("Dense Drizzle", "cloud-drizzle"),
    61: ("Slight Rain", "cloud-rain"),
    63: ("Moderate Rain", "cloud-rain"),
    65: ("Heavy Rain", "cloud-rain"),
    71: ("Slight Snow", "snowflake"),
    73: ("Moderate Snow", "snowflake"),
    75: ("Heavy Snow", "snowflake"),
    80: ("Slight Rain Showers", "cloud-rain"),
    81: ("Moderate Rain Showers", "cloud-rain"),
    82: ("Violent Rain Showers", "cloud-rain"),
    95: ("Thunderstorm", "cloud-lightning"),
    96: ("Thunderstorm with Hail", "cloud-lightning"),
    99: ("Thunderstorm with Heavy Hail", "cloud-lightning"),
}


@router.get("/{region_id}")
async def get_weather(region_id: int):
    """Most recent weather records for a region (latest first, default 30)."""
    try:
        rows = get_recent_weather(region_id, limit=30)
        return {
            "region_id": region_id,
            "records": [dict(r) for r in rows],
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/fetch")
async def fetch_weather(request: WeatherFetchRequest):
    """Fetch historical daily weather for a region from Open-Meteo and store in PG."""
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.get(
                OPEN_METEO_ARCHIVE_URL,
                params={
                    "latitude": request.latitude,
                    "longitude": request.longitude,
                    "start_date": request.start_date,
                    "end_date": request.end_date,
                    "daily": "temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max",
                    "timezone": "auto",
                },
            )

            if response.status_code != 200:
                raise HTTPException(
                    status_code=502,
                    detail=f"Open-Meteo API error: {response.status_code}",
                )

            data = response.json()
            daily = data.get("daily", {}) or {}

        dates = daily.get("time", []) or []
        temps_max = daily.get("temperature_2m_max", []) or []
        temps_min = daily.get("temperature_2m_min", []) or []
        precipitation = daily.get("precipitation_sum", []) or []
        wind_speed = daily.get("wind_speed_10m_max", []) or []

        records_to_store: List[dict] = []
        response_records: List[WeatherRecord] = []
        for i, date_str in enumerate(dates):
            try:
                d = date.fromisoformat(date_str)
            except ValueError:
                continue
            tm = temps_max[i] if i < len(temps_max) else None
            tn = temps_min[i] if i < len(temps_min) else None
            pp = precipitation[i] if i < len(precipitation) else None
            ws = wind_speed[i] if i < len(wind_speed) else None

            records_to_store.append({
                "date": d,
                "temp_max": tm,
                "precipitation": pp,
                "wind_speed": ws,
            })
            response_records.append(WeatherRecord(
                date=date_str,
                temp_max=tm,
                temp_min=tn,
                precipitation=pp,
                wind_speed=ws,
            ))

        upsert_weather_records(request.region_id, records_to_store)

        return WeatherFetchResponse(
            region_id=request.region_id,
            fetched=len(response_records),
            records=response_records,
        )

    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="Open-Meteo API timeout")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{region_id}/current")
async def get_current_weather(region_id: int, latitude: float, longitude: float):
    """Live (current) weather for a coordinate — never persisted to DB."""
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(
                OPEN_METEO_FORECAST_URL,
                params={
                    "latitude": latitude,
                    "longitude": longitude,
                    "current": "temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code",
                    "timezone": "auto",
                },
            )

            if response.status_code != 200:
                raise HTTPException(
                    status_code=502,
                    detail=f"Open-Meteo API error: {response.status_code}",
                )

            data = response.json()
            current = (data.get("current") or {})

        temp = current.get("temperature_2m", 0) or 0
        humidity = current.get("relative_humidity_2m", 0) or 0
        wind = current.get("wind_speed_10m", 0) or 0
        code = current.get("weather_code", 0) or 0

        condition, icon = _CONDITION_MAP.get(int(code), ("Unknown", "cloud"))

        return WeatherCurrentResponse(
            region_id=region_id,
            temperature=temp,
            humidity=humidity,
            wind_speed=wind,
            condition=condition,
            icon=icon,
        )
    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="Open-Meteo API timeout")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
