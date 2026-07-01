"""
Spectral index computation: NDVI, NDWI, NDBI.
Operates on Sentinel-2 band arrays.
GPU-accelerated via CuPy with automatic CPU fallback for 4GB VRAM.
"""
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap
from PIL import Image
import os

from app.core.gpu import (
    gpu_compute_index,
    gpu_normalize,
    gpu_colormap,
    GPU_AVAILABLE,
    free_gpu,
)


def compute_ndvi(nir: np.ndarray, red: np.ndarray) -> np.ndarray:
    return gpu_compute_index(nir, red, "ndvi")


def compute_ndwi(green: np.ndarray, nir: np.ndarray) -> np.ndarray:
    return gpu_compute_index(green, nir, "ndwi")


def compute_ndbi(nir: np.ndarray, swir: np.ndarray) -> np.ndarray:
    return gpu_compute_index(swir, nir, "ndbi")


NDVI_CMAP = LinearSegmentedColormap.from_list(
    "ndvi",
    [
        (0.0, "#8B4513"),
        (0.2, "#D2691E"),
        (0.4, "#FFD700"),
        (0.5, "#ADFF2F"),
        (0.6, "#228B22"),
        (0.8, "#006400"),
        (1.0, "#003300"),
    ],
)

NDWI_CMAP = LinearSegmentedColormap.from_list(
    "ndwi",
    [
        (0.0, "#8B4513"),
        (0.3, "#D2B48C"),
        (0.5, "#FFFFFF"),
        (0.6, "#87CEEB"),
        (0.8, "#4169E1"),
        (1.0, "#00008B"),
    ],
)

NDBI_CMAP = LinearSegmentedColormap.from_list(
    "ndbi",
    [
        (0.0, "#006400"),
        (0.3, "#228B22"),
        (0.5, "#FFFF00"),
        (0.6, "#FF8C00"),
        (0.8, "#FF4500"),
        (1.0, "#8B0000"),
    ],
)

COLORMAPS = {
    "NDVI": NDVI_CMAP,
    "NDWI": NDWI_CMAP,
    "NDBI": NDBI_CMAP,
}


def normalize_to_01(index: np.ndarray) -> np.ndarray:
    return gpu_normalize(index)


def index_to_image(index_01: np.ndarray, index_name: str, output_path: str, tile_size: int = 256) -> str:
    cmap = COLORMAPS.get(index_name, NDVI_CMAP)
    rgb = gpu_colormap(index_01, cmap)
    img = Image.fromarray(rgb)

    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    img.save(output_path, "PNG")
    return output_path


def generate_tiles(index_01: np.ndarray, index_name: str, output_dir: str, tile_size: int = 256) -> list:
    cmap = COLORMAPS.get(index_name, NDVI_CMAP)
    rgb = gpu_colormap(index_01, cmap)
    img = Image.fromarray(rgb)

    h, w = index_01.shape
    tiles = []

    os.makedirs(output_dir, exist_ok=True)

    cols = (w + tile_size - 1) // tile_size
    rows = (h + tile_size - 1) // tile_size

    for y in range(rows):
        for x in range(cols):
            x0 = x * tile_size
            y0 = y * tile_size
            x1 = min(x0 + tile_size, w)
            y1 = min(y0 + tile_size, h)

            tile = img.crop((x0, y0, x1, y1))

            if tile.size != (tile_size, tile_size):
                padded = Image.new("RGB", (tile_size, tile_size), (0, 0, 0))
                padded.paste(tile, (0, 0))
                tile = padded

            tile_path = os.path.join(output_dir, f"{index_name}_{y}_{x}.png")
            tile.save(tile_path, "PNG")
            tiles.append({"x": x, "y": y, "path": tile_path})

    free_gpu()
    return tiles


def compute_statistics(index: np.ndarray) -> dict:
    return {
        "min": float(np.nanmin(index)),
        "max": float(np.nanmax(index)),
        "mean": float(np.nanmean(index)),
        "std": float(np.nanstd(index)),
    }


def compute_band_statistics(band: np.ndarray) -> dict:
    return {
        "min": float(np.nanmin(band)),
        "max": float(np.nanmax(band)),
        "mean": float(np.nanmean(band)),
    }
