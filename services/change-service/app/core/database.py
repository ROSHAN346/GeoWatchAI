import os
import logging
from typing import Optional, List, Dict, Any

import psycopg2
import psycopg2.extras

from app.core.config import settings

logger = logging.getLogger(__name__)


def get_db():
    return psycopg2.connect(settings.DATABASE_URL)


def get_spectral_indices(image_id: str) -> Optional[Dict[str, Any]]:
    conn = get_db()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(
                "SELECT id, region_id, image_id, index_name, min_value, max_value, mean_value, std_value "
                "FROM spectral_indices WHERE image_id = %s",
                (image_id,),
            )
            rows = cur.fetchall()
            if not rows:
                return None
            result = {}
            for row in rows:
                result[row["index_name"]] = dict(row)
            return result
    finally:
        conn.close()


def get_satellite_image(image_id: str) -> Optional[Dict[str, Any]]:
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


def get_region_coordinates(region_id: int) -> Optional[Dict[str, Any]]:
    conn = get_db()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(
                "SELECT id, name, ST_Y(ST_Centroid(coordinates)) as lat, ST_X(ST_Centroid(coordinates)) as lng "
                "FROM regions WHERE id = %s",
                (region_id,),
            )
            return cur.fetchone()
    finally:
        conn.close()


def store_change(
    region_id: int,
    previous_image_id: int,
    current_image_id: int,
    vegetation_change: float,
    water_change: float,
    urban_change: float,
    severity: str,
    geometry_wkt: Optional[str] = None,
    weather_context: Optional[dict] = None,
    details: Optional[dict] = None,
) -> int:
    conn = get_db()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(
                """
                INSERT INTO changes
                    (region_id, previous_image_id, current_image_id,
                     vegetation_change, water_change, urban_change,
                     severity, geometry, weather_context, details)
                VALUES (%s, %s, %s, %s, %s, %s, %s,
                        CASE WHEN %s IS NOT NULL THEN ST_GeomFromText(%s, 4326) ELSE NULL END,
                        %s, %s)
                RETURNING id
                """,
                (
                    region_id,
                    previous_image_id,
                    current_image_id,
                    vegetation_change,
                    water_change,
                    urban_change,
                    severity,
                    geometry_wkt,
                    geometry_wkt,
                    psycopg2.extras.Json(weather_context) if weather_context else None,
                    psycopg2.extras.Json(details) if details else None,
                ),
            )
            conn.commit()
            return cur.fetchone()["id"]
    finally:
        conn.close()


def create_alert(
    region_id: int,
    change_id: int,
    alert_type: str,
    severity: str,
    message: str,
) -> int:
    conn = get_db()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(
                """
                INSERT INTO alerts (region_id, change_id, type, severity, message)
                VALUES (%s, %s, %s, %s, %s)
                RETURNING id
                """,
                (region_id, change_id, alert_type, severity, message),
            )
            conn.commit()
            return cur.fetchone()["id"]
    finally:
        conn.close()


def get_weather_for_period(
    region_id: int, start_date: str, end_date: str
) -> List[Dict[str, Any]]:
    conn = get_db()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(
                """
                SELECT date, temperature as temp_max, rainfall as precipitation,
                       humidity, wind_speed
                FROM weather_records
                WHERE region_id = %s AND date BETWEEN %s AND %s
                ORDER BY date
                """,
                (region_id, start_date, end_date),
            )
            return cur.fetchall()
    finally:
        conn.close()


def get_change_history(region_id: int, limit: int = 10) -> List[Dict[str, Any]]:
    conn = get_db()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(
                """
                SELECT c.*, r.name as region_name
                FROM changes c
                JOIN regions r ON c.region_id = r.id
                WHERE c.region_id = %s
                ORDER BY c.detected_at DESC
                LIMIT %s
                """,
                (region_id, limit),
            )
            return cur.fetchall()
    finally:
        conn.close()


def get_change_statistics(region_id: int) -> Dict[str, Any]:
    conn = get_db()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(
                """
                SELECT
                    COUNT(*) as total_changes,
                    AVG(vegetation_change) as avg_vegetation_change,
                    AVG(water_change) as avg_water_change,
                    AVG(urban_change) as avg_urban_change,
                    severity,
                    COUNT(*) as count
                FROM changes
                WHERE region_id = %s
                GROUP BY severity
                """,
                (region_id,),
            )
            severity_rows = cur.fetchall()

            cur.execute(
                """
                SELECT
                    COUNT(*) as total_changes,
                    AVG(vegetation_change) as avg_vegetation_change,
                    AVG(water_change) as avg_water_change,
                    AVG(urban_change) as avg_urban_change
                FROM changes WHERE region_id = %s
                """,
                (region_id,),
            )
            overall = cur.fetchone()

            severity_dist = {}
            for row in severity_rows:
                severity_dist[row["severity"]] = row["count"]

            return {
                "total_changes": overall["total_changes"] or 0,
                "avg_vegetation_change": float(overall["avg_vegetation_change"] or 0),
                "avg_water_change": float(overall["avg_water_change"] or 0),
                "avg_urban_change": float(overall["avg_urban_change"] or 0),
                "severity_distribution": severity_dist,
            }
    finally:
        conn.close()
