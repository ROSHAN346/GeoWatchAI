"""
Real pixel-level change detection engine.
Computes per-pixel spectral index differences between two Sentinel-2 images
and produces accurate change masks, polygons, and severity assessments.
"""
import gc
import logging
import tempfile
from typing import Dict, Any, Optional

import numpy as np

from app.core.config import settings
from app.core.database import (
    get_spectral_indices,
    get_satellite_image,
    get_region_coordinates,
    get_weather_for_period,
    store_change,
    create_alert,
    load_all_computed_indices,
    has_computed_indices,
)
from app.core.severity import (
    calculate_severity,
    get_severity_label,
    adjust_severity_for_weather,
    generate_weather_impact_text,
)
from app.core.geometry import (
    clean_change_mask,
    extract_change_polygons,
    compute_change_area_km2,
    compute_percent_changed,
    compute_change_by_type,
)
from app.core.sentinel import (
    find_zip_for_image,
    download_zip_from_drive,
    read_bands_for_change_detection,
    compute_indices_from_bands,
)

logger = logging.getLogger(__name__)


class ChangeDetector:
    def __init__(self):
        self.threshold = settings.CHANGE_DETECTION_THRESHOLD

    def detect(
        self,
        region_id: int,
        image_a_id: str,
        image_b_id: str,
    ) -> Dict[str, Any]:
        image_a = get_satellite_image(image_a_id)
        image_b = get_satellite_image(image_b_id)

        if not image_a:
            raise ValueError(f"Image not found: {image_a_id}")
        if not image_b:
            raise ValueError(f"Image not found: {image_b_id}")

        indices_a_db = get_spectral_indices(image_a_id)
        indices_b_db = get_spectral_indices(image_b_id)

        if not indices_a_db:
            raise ValueError(
                f"No spectral indices computed for {image_a_id}. Run processing first."
            )
        if not indices_b_db:
            raise ValueError(
                f"No spectral indices computed for {image_b_id}. Run processing first."
            )

        # Try loading cached computed indices from database first (fast path)
        cached_a = load_all_computed_indices(image_a_id)
        cached_b = load_all_computed_indices(image_b_id)

        if cached_a and cached_b:
            logger.info(f"Using cached computed indices for {image_a_id} and {image_b_id}")
            result = self._detect_from_cached(
                region_id, image_a, image_b, cached_a, cached_b,
                indices_a_db, indices_b_db,
            )
            return result

        # Fallback to ZIP extraction (slow path)
        logger.info(f"Cached indices not found. Falling back to ZIP extraction.")
        zip_a = find_zip_for_image(image_a_id)
        zip_b = find_zip_for_image(image_b_id)

        if not zip_a:
            logger.info(f"ZIP not found locally for {image_a_id}. Attempting Google Drive download...")
            zip_a = download_zip_from_drive(
                image_a_id,
                metadata=image_a.get("metadata"),
                download_url=image_a.get("download_url"),
            )
        if not zip_b:
            logger.info(f"ZIP not found locally for {image_b_id}. Attempting Google Drive download...")
            zip_b = download_zip_from_drive(
                image_b_id,
                metadata=image_b.get("metadata"),
                download_url=image_b.get("download_url"),
            )

        if zip_a and zip_b:
            result = self._detect_from_raster(
                region_id, image_a, image_b, zip_a, zip_b,
                indices_a_db, indices_b_db,
            )
        else:
            logger.warning(
                f"ZIP files not found for images. "
                f"image_a ZIP: {'found' if zip_a else 'missing'}, "
                f"image_b ZIP: {'found' if zip_b else 'missing'}. "
                f"Falling back to aggregate statistics."
            )
            result = self._detect_from_stats(
                region_id, image_a, image_b,
                indices_a_db, indices_b_db,
            )

        return result

    def _detect_from_cached(
        self,
        region_id: int,
        image_a: dict,
        image_b: dict,
        cached_a: Dict[str, np.ndarray],
        cached_b: Dict[str, np.ndarray],
        indices_a_db: dict,
        indices_b_db: dict,
    ) -> Dict[str, Any]:
        """Fast change detection using cached computed indices from database."""
        ndvi_a = cached_a["NDVI"]
        ndvi_b = cached_b["NDVI"]
        ndwi_a = cached_a["NDWI"]
        ndwi_b = cached_b["NDWI"]
        ndbi_a = cached_a["NDBI"]
        ndbi_b = cached_b["NDBI"]

        effective_pixel_size_m = 10.0 * 10
        image_dims = f"{ndvi_a.shape[1]}x{ndvi_a.shape[0]}"

        # Compute deltas (fast numpy operation)
        delta_ndvi = ndvi_b - ndvi_a
        delta_ndwi = ndwi_b - ndwi_a
        delta_ndbi = ndbi_b - ndbi_a

        del ndvi_a, ndvi_b, ndwi_a, ndwi_b, ndbi_a, ndbi_b
        gc.collect()

        change_mask = self._create_change_mask(delta_ndvi, delta_ndwi, delta_ndbi)

        total_pixels = change_mask.size
        veg_change = float(np.nanmean(delta_ndvi))
        water_change = float(np.nanmean(delta_ndwi))
        urban_change = float(np.nanmean(delta_ndbi))

        change_type_stats = compute_change_by_type(
            delta_ndvi, delta_ndwi, delta_ndbi, self.threshold
        )

        del delta_ndvi, delta_ndwi, delta_ndbi
        gc.collect()

        cleaned_mask = clean_change_mask(change_mask, min_change_pixels=50)
        del change_mask
        gc.collect()

        # For cached detection, we don't have transform - use approximate polygons
        polygons = None  # Would need stored bounds to generate polygons

        area_km2 = compute_change_area_km2(cleaned_mask, None, pixel_size_m=effective_pixel_size_m)
        percent_changed = compute_percent_changed(cleaned_mask, total_pixels)

        base_severity_score = calculate_severity(veg_change, water_change, urban_change)
        base_severity = get_severity_label(base_severity_score)

        weather_context = self._get_weather_context(region_id, image_a, image_b)

        final_severity = base_severity
        if weather_context:
            final_severity = adjust_severity_for_weather(
                base_severity, weather_context, veg_change
            )

        details = {
            "areas_affected_km2": round(area_km2, 4),
            "percent_changed": round(percent_changed, 4),
            "image_a": image_a["image_id"],
            "image_b": image_b["image_id"],
            "image_a_date": str(image_a["date"]) if image_a.get("date") else None,
            "image_b_date": str(image_b["date"]) if image_b.get("date") else None,
            "image_dimensions": image_dims,
            "change_type_stats": change_type_stats,
            "computation_method": "cached_database_arrays",
        }

        if weather_context:
            weather_context["weather_impact"] = generate_weather_impact_text(
                weather_context, veg_change
            )

        change_id = store_change(
            region_id=region_id,
            previous_image_id=image_a["id"],
            current_image_id=image_b["id"],
            vegetation_change=round(veg_change, 4),
            water_change=round(water_change, 4),
            urban_change=round(urban_change, 4),
            severity=final_severity,
            geometry_wkt=None,
            weather_context=weather_context,
            details=details,
        )

        alerts_created = 0
        if final_severity in ("HIGH", "CRITICAL"):
            alert_type = self._determine_alert_type(veg_change, water_change, urban_change)
            message = self._generate_alert_message(
                alert_type, veg_change, water_change, urban_change, final_severity
            )
            create_alert(region_id, change_id, alert_type, final_severity, message)
            alerts_created = 1

        return {
            "change_id": change_id,
            "region_id": region_id,
            "vegetation_change": round(veg_change, 4),
            "water_change": round(water_change, 4),
            "urban_change": round(urban_change, 4),
            "severity": final_severity,
            "severity_score": round(base_severity_score, 2),
            "weather_context": weather_context,
            "polygons": polygons,
            "details": details,
            "alerts_created": alerts_created,
        }

    def _detect_from_raster(
        self,
        region_id: int,
        image_a: dict,
        image_b: dict,
        zip_a: str,
        zip_b: str,
        indices_a_db: dict,
        indices_b_db: dict,
    ) -> Dict[str, Any]:
        """Real pixel-level change detection from Sentinel-2 bands."""
        with tempfile.TemporaryDirectory() as work_dir:
            logger.info(f"Reading bands for image A: {image_a['image_id']}")
            bands_a = read_bands_for_change_detection(zip_a, work_dir)
            logger.info(f"Computing indices for image A")
            indices_a = compute_indices_from_bands(bands_a)
            del bands_a
            gc.collect()

            logger.info(f"Reading bands for image B: {image_b['image_id']}")
            bands_b = read_bands_for_change_detection(zip_b, work_dir)
            logger.info(f"Computing indices for image B")
            indices_b = compute_indices_from_bands(bands_b)
            del bands_b
            gc.collect()

            ndvi_a, transform_a = indices_a["NDVI"]
            ndvi_b, transform_b = indices_b["NDVI"]
            ndwi_a, _ = indices_a["NDWI"]
            ndwi_b, _ = indices_b["NDWI"]
            ndbi_a, _ = indices_a["NDBI"]
            ndbi_b, _ = indices_b["NDBI"]

            del indices_a, indices_b
            gc.collect()

            effective_pixel_size_m = 10.0 * 10
            image_dims = f"{ndvi_a.shape[1]}x{ndvi_a.shape[0]}"

            delta_ndvi = ndvi_b - ndvi_a
            delta_ndwi = ndwi_b - ndwi_a
            delta_ndbi = ndbi_b - ndbi_a

            del ndvi_a, ndvi_b, ndwi_a, ndwi_b, ndbi_a, ndbi_b
            gc.collect()

            change_mask = self._create_change_mask(delta_ndvi, delta_ndwi, delta_ndbi)

            total_pixels = change_mask.size
            veg_change = float(np.nanmean(delta_ndvi))
            water_change = float(np.nanmean(delta_ndwi))
            urban_change = float(np.nanmean(delta_ndbi))

            change_type_stats = compute_change_by_type(
                delta_ndvi, delta_ndwi, delta_ndbi, self.threshold
            )

            del delta_ndvi, delta_ndwi, delta_ndbi
            gc.collect()

            cleaned_mask = clean_change_mask(change_mask, min_change_pixels=50)
            del change_mask
            gc.collect()

            transform = transform_a
            polygons = extract_change_polygons(cleaned_mask, transform=transform)

            area_km2 = compute_change_area_km2(cleaned_mask, transform, pixel_size_m=effective_pixel_size_m)
            percent_changed = compute_percent_changed(cleaned_mask, total_pixels)

            base_severity_score = calculate_severity(veg_change, water_change, urban_change)
            base_severity = get_severity_label(base_severity_score)

            weather_context = self._get_weather_context(region_id, image_a, image_b)

            final_severity = base_severity
            if weather_context:
                final_severity = adjust_severity_for_weather(
                    base_severity, weather_context, veg_change
                )

            details = {
                "areas_affected_km2": round(area_km2, 4),
                "percent_changed": round(percent_changed, 4),
                "image_a": image_a["image_id"],
                "image_b": image_b["image_id"],
                "image_a_date": str(image_a["date"]) if image_a.get("date") else None,
                "image_b_date": str(image_b["date"]) if image_b.get("date") else None,
                "image_dimensions": image_dims,
                "change_type_stats": change_type_stats,
                "computation_method": "pixel_level_raster",
            }

            if weather_context:
                weather_context["weather_impact"] = generate_weather_impact_text(
                    weather_context, veg_change
                )

            change_id = store_change(
                region_id=region_id,
                previous_image_id=image_a["id"],
                current_image_id=image_b["id"],
                vegetation_change=round(veg_change, 4),
                water_change=round(water_change, 4),
                urban_change=round(urban_change, 4),
                severity=final_severity,
                geometry_wkt=None,
                weather_context=weather_context,
                details=details,
            )

            alerts_created = 0
            if final_severity in ("HIGH", "CRITICAL"):
                alert_type = self._determine_alert_type(veg_change, water_change, urban_change)
                message = self._generate_alert_message(
                    alert_type, veg_change, water_change, urban_change, final_severity
                )
                create_alert(region_id, change_id, alert_type, final_severity, message)
                alerts_created = 1

            return {
                "change_id": change_id,
                "region_id": region_id,
                "vegetation_change": round(veg_change, 4),
                "water_change": round(water_change, 4),
                "urban_change": round(urban_change, 4),
                "severity": final_severity,
                "severity_score": round(base_severity_score, 2),
                "weather_context": weather_context,
                "polygons": polygons,
                "details": details,
                "alerts_created": alerts_created,
            }

    def _detect_from_stats(
        self,
        region_id: int,
        image_a: dict,
        image_b: dict,
        indices_a_db: dict,
        indices_b_db: dict,
    ) -> Dict[str, Any]:
        """Fallback: change detection from DB aggregate statistics only."""
        veg_change = self._compute_index_change(indices_a_db, indices_b_db, "NDVI")
        water_change = self._compute_index_change(indices_a_db, indices_b_db, "NDWI")
        urban_change = self._compute_index_change(indices_a_db, indices_b_db, "NDBI")

        base_severity_score = calculate_severity(veg_change, water_change, urban_change)
        base_severity = get_severity_label(base_severity_score)

        weather_context = self._get_weather_context(region_id, image_a, image_b)

        final_severity = base_severity
        if weather_context:
            final_severity = adjust_severity_for_weather(
                base_severity, weather_context, veg_change
            )

        details = {
            "areas_affected_km2": 0.0,
            "percent_changed": 0.0,
            "image_a": image_a["image_id"],
            "image_b": image_b["image_id"],
            "image_a_date": str(image_a["date"]) if image_a.get("date") else None,
            "image_b_date": str(image_b["date"]) if image_b.get("date") else None,
            "computation_method": "aggregate_stats_fallback",
            "note": "ZIP files not available. Install processing-service storage volume for real spatial analysis.",
        }

        if weather_context:
            weather_context["weather_impact"] = generate_weather_impact_text(
                weather_context, veg_change
            )

        change_id = store_change(
            region_id=region_id,
            previous_image_id=image_a["id"],
            current_image_id=image_b["id"],
            vegetation_change=round(veg_change, 4),
            water_change=round(water_change, 4),
            urban_change=round(urban_change, 4),
            severity=final_severity,
            geometry_wkt=None,
            weather_context=weather_context,
            details=details,
        )

        alerts_created = 0
        if final_severity in ("HIGH", "CRITICAL"):
            alert_type = self._determine_alert_type(veg_change, water_change, urban_change)
            message = self._generate_alert_message(
                alert_type, veg_change, water_change, urban_change, final_severity
            )
            create_alert(region_id, change_id, alert_type, final_severity, message)
            alerts_created = 1

        return {
            "change_id": change_id,
            "region_id": region_id,
            "vegetation_change": round(veg_change, 4),
            "water_change": round(water_change, 4),
            "urban_change": round(urban_change, 4),
            "severity": final_severity,
            "severity_score": round(base_severity_score, 2),
            "weather_context": weather_context,
            "polygons": None,
            "details": details,
            "alerts_created": alerts_created,
        }

    def _compute_index_change(
        self,
        indices_a: Dict[str, Any],
        indices_b: Dict[str, Any],
        index_name: str,
    ) -> float:
        mean_a = indices_a.get(index_name, {}).get("mean_value", 0) or 0
        mean_b = indices_b.get(index_name, {}).get("mean_value", 0) or 0
        return float(mean_b) - float(mean_a)

    def _create_change_mask(
        self,
        delta_ndvi: np.ndarray,
        delta_ndwi: np.ndarray,
        delta_ndbi: np.ndarray,
    ) -> np.ndarray:
        """Create a binary change mask from per-pixel index differences."""
        mask = np.zeros(delta_ndvi.shape, dtype=np.uint8)

        veg_change = np.abs(delta_ndvi) > self.threshold
        water_change = np.abs(delta_ndwi) > self.threshold
        urban_change = np.abs(delta_ndbi) > self.threshold

        mask[veg_change | water_change | urban_change] = 1

        return mask

    def _get_weather_context(
        self,
        region_id: int,
        image_a: dict,
        image_b: dict,
    ) -> Optional[dict]:
        try:
            date_a = str(image_a.get("date", ""))
            date_b = str(image_b.get("date", ""))
            if not date_a or not date_b:
                return None

            if date_a > date_b:
                date_a, date_b = date_b, date_a

            records = get_weather_for_period(region_id, date_a, date_b)
            if not records:
                return None

            temps = [r["temp_max"] for r in records if r.get("temp_max") is not None]
            precips = [r["precipitation"] for r in records if r.get("precipitation") is not None]
            winds = [r["wind_speed"] for r in records if r.get("wind_speed") is not None]

            avg_temp = sum(temps) / len(temps) if temps else None
            total_precip = sum(precips) if precips else None
            avg_wind = sum(winds) / len(winds) if winds else None

            drought_index = 0.0
            if total_precip is not None and avg_temp is not None:
                if total_precip < 20 and avg_temp > 30:
                    drought_index = min(1.0, (30 - total_precip) / 30 * (avg_temp - 25) / 10)
                elif total_precip < 50:
                    drought_index = min(0.5, (50 - total_precip) / 50)

            return {
                "avg_temperature": round(avg_temp, 1) if avg_temp else None,
                "total_precipitation": round(total_precip, 1) if total_precip else None,
                "avg_wind_speed": round(avg_wind, 1) if avg_wind else None,
                "drought_index": round(drought_index, 2),
                "records_count": len(records),
                "period_start": date_a,
                "period_end": date_b,
            }
        except Exception as e:
            logger.warning(f"Failed to fetch weather context: {e}")
            return None

    def _determine_alert_type(
        self,
        veg_change: float,
        water_change: float,
        urban_change: float,
    ) -> str:
        abs_veg = abs(veg_change)
        abs_water = abs(water_change)
        abs_urban = abs(urban_change)

        if abs_veg >= abs_water and abs_veg >= abs_urban:
            if veg_change < -10:
                return "Vegetation Loss"
            elif veg_change > 10:
                return "Vegetation Recovery"
        if abs_water >= abs_urban:
            return "Water Body Change"
        return "Urban Expansion"

    def _generate_alert_message(
        self,
        alert_type: str,
        veg_change: float,
        water_change: float,
        urban_change: float,
        severity: str,
    ) -> str:
        if alert_type == "Vegetation Loss":
            return f"Significant vegetation loss detected ({veg_change:+.1f}%). Severity: {severity}"
        elif alert_type == "Vegetation Recovery":
            return f"Vegetation recovery detected ({veg_change:+.1f}%). Severity: {severity}"
        elif alert_type == "Water Body Change":
            return f"Water body change detected ({water_change:+.1f}%). Severity: {severity}"
        elif alert_type == "Urban Expansion":
            return f"Urban expansion detected ({urban_change:+.1f}%). Severity: {severity}"
        return f"Environmental change detected. Severity: {severity}"
