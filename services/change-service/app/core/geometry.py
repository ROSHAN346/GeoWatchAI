"""
Geometry utilities for change detection.
Handles polygon extraction from change masks and area computation.
"""
import numpy as np
from typing import List, Dict, Any, Optional
from shapely.geometry import MultiPolygon, mapping, Polygon
from shapely.ops import unary_union
from skimage import measure, morphology


def clean_change_mask(
    raw_mask: np.ndarray,
    min_change_pixels: int = 50,
    opening_disk: int = 2,
    closing_disk: int = 3,
) -> np.ndarray:
    """
    Apply morphological operations to clean a raw change mask.
    Removes noise, fills gaps, and filters small objects.
    """
    mask = raw_mask.astype(bool)

    if opening_disk > 0:
        mask = morphology.binary_opening(mask, morphology.disk(opening_disk))

    if closing_disk > 0:
        mask = morphology.binary_closing(mask, morphology.disk(closing_disk))

    if min_change_pixels > 0:
        mask = morphology.remove_small_objects(mask, max_size=min_change_pixels)

    return mask.astype(np.uint8)


def extract_change_polygons(
    change_mask: np.ndarray,
    transform=None,
    min_area_pixels: int = 10,
) -> Optional[Dict[str, Any]]:
    """
    Extract GeoJSON polygons from a binary change mask using connected components.
    If transform is provided, polygons are in geographic coordinates.
    """
    labeled = measure.label(change_mask.astype(int), connectivity=2)
    regions = measure.regionprops(labeled)

    polygons = []
    for region in regions:
        if region.area < min_area_pixels:
            continue

        try:
            contour_coords = measure.find_contours(
                labeled.astype(float), level=region.label - 0.5
            )
        except Exception:
            continue

        for contour in contour_coords:
            if len(contour) < 4:
                continue

            coords = contour.tolist()

            if transform is not None:
                from rasterio.transform import xy
                real_coords = []
                for row, col in coords:
                    try:
                        x, y = xy(transform, row, col)
                        real_coords.append((x, y))
                    except Exception:
                        real_coords.append((col, row))
                coords = real_coords

            try:
                poly = Polygon(coords)
                if poly.is_valid and poly.area > 0:
                    polygons.append(poly)
            except Exception:
                continue

    if not polygons:
        return None

    merged = unary_union(polygons)

    if isinstance(merged, MultiPolygon):
        return mapping(merged)
    elif hasattr(merged, "exterior"):
        return {
            "type": "MultiPolygon",
            "coordinates": [[mapping(merged)["coordinates"]]],
        }
    return None


def compute_change_area_km2(
    change_mask: np.ndarray,
    transform,
    pixel_size_m: float = 10.0,
) -> float:
    """
    Compute the area of changed pixels in km².
    If transform is provided, pixel size is derived from it.
    """
    change_pixels = int(np.sum(change_mask > 0))

    if transform is not None:
        try:
            abs_x = abs(transform.a)
            abs_y = abs(transform.e)
            pixel_area_km2 = (abs_x * abs_y) / 1_000_000
        except Exception:
            pixel_area_km2 = (pixel_size_m * pixel_size_m) / 1_000_000
    else:
        pixel_area_km2 = (pixel_size_m * pixel_size_m) / 1_000_000

    return float(change_pixels * pixel_area_km2)


def compute_percent_changed(
    change_mask: np.ndarray,
    total_pixels: int,
) -> float:
    if total_pixels == 0:
        return 0.0
    return float(np.sum(change_mask > 0) / total_pixels * 100)


def compute_change_by_type(
    delta_ndvi: np.ndarray,
    delta_ndwi: np.ndarray,
    delta_ndbi: np.ndarray,
    threshold: float = 0.2,
) -> Dict[str, float]:
    """
    Compute per-type change statistics from delta arrays.
    Returns percentage of pixels changed for each type.
    """
    total = delta_ndvi.size
    if total == 0:
        return {"vegetation_pct": 0.0, "water_pct": 0.0, "urban_pct": 0.0}

    veg_changed = np.sum(np.abs(delta_ndvi) > threshold) / total * 100
    water_changed = np.sum(np.abs(delta_ndwi) > threshold) / total * 100
    urban_changed = np.sum(np.abs(delta_ndbi) > threshold) / total * 100

    return {
        "vegetation_pct": round(float(veg_changed), 2),
        "water_pct": round(float(water_changed), 2),
        "urban_pct": round(float(urban_changed), 2),
    }
