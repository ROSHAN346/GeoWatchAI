from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime, date
import httpx
import os
import logging

logger = logging.getLogger(__name__)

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

@router.get("/{region_id}")
async def get_weather(region_id: int):
    try:
        import psycopg2
        import psycopg2.extras

        conn = psycopg2.connect(os.getenv("DATABASE_URL"))
        cur = conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor)

        cur.execute(
            "SELECT date, temperature as temp_max, rainfall as precipitation, humidity, wind_speed FROM weather_records WHERE region_id = %s ORDER BY date DESC LIMIT 30",
            (region_id,)
        )
        records = cur.fetchall()

        cur.close()
        conn.close()

        return {
            "region_id": region_id,
            "records": [dict(r) for r in records]
        }
    except Exception as e:
        logger.error(f"Failed to fetch weather data: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/fetch")
async def fetch_weather(request: WeatherFetchRequest):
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
                    "timezone": "auto"
                }
            )

            if response.status_code != 200:
                raise HTTPException(status_code=502, detail=f"Open-Meteo API error: {response.status_code}")

            data = response.json()
            daily = data.get("daily", {})

            records = []
            dates = daily.get("time", [])
            temps_max = daily.get("temperature_2m_max", [])
            temps_min = daily.get("temperature_2m_min", [])
            precipitation = daily.get("precipitation_sum", [])
            wind_speed = daily.get("wind_speed_10m_max", [])

            for i, date_str in enumerate(dates):
                records.append(WeatherRecord(
                    date=date_str,
                    temp_max=temps_max[i] if i < len(temps_max) else None,
                    temp_min=temps_min[i] if i < len(temps_min) else None,
                    precipitation=precipitation[i] if i < len(precipitation) else None,
                    wind_speed=wind_speed[i] if i < len(wind_speed) else None,
                ))

            import psycopg2

            conn = psycopg2.connect(os.getenv("DATABASE_URL"))
            cur = conn.cursor()

            for record in records:
                cur.execute(
                    """INSERT INTO weather_records (region_id, date, temperature, rainfall, wind_speed)
                       VALUES (%s, %s, %s, %s, %s)""",
                    (request.region_id, record.date, record.temp_max, record.precipitation, record.wind_speed)
                )

            conn.commit()
            cur.close()
            conn.close()

            return WeatherFetchResponse(
                region_id=request.region_id,
                fetched=len(records),
                records=records
            )

    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="Open-Meteo API timeout")
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to fetch weather data: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/{region_id}/current")
async def get_current_weather(region_id: int, latitude: float, longitude: float):
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(
                OPEN_METEO_FORECAST_URL,
                params={
                    "latitude": latitude,
                    "longitude": longitude,
                    "current": "temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code",
                    "timezone": "auto"
                }
            )

            if response.status_code != 200:
                raise HTTPException(status_code=502, detail=f"Open-Meteo API error: {response.status_code}")

            data = response.json()
            current = data.get("current", {})

            temp = current.get("temperature_2m", 0)
            humidity = current.get("relative_humidity_2m", 0)
            wind = current.get("wind_speed_10m", 0)
            code = current.get("weather_code", 0)

            condition_map = {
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

            condition, icon = condition_map.get(code, ("Unknown", "cloud"))

            return WeatherCurrentResponse(
                region_id=region_id,
                temperature=temp,
                humidity=humidity,
                wind_speed=wind,
                condition=condition,
                icon=icon
            )

    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="Open-Meteo API timeout")
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to fetch current weather: {e}")
        raise HTTPException(status_code=500, detail=str(e))
