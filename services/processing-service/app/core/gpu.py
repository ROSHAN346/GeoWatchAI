"""
GPU acceleration module using CuPy for Sentinel-2 index computation.
Optimized for 4GB VRAM (RTX 2050) with automatic CPU fallback.

Strategy for limited VRAM:
- Process full arrays on GPU when they fit
- Fall back to chunked CPU processing for large arrays
- Aggressively free GPU memory after each operation
"""
import logging
import gc
import numpy as np

logger = logging.getLogger(__name__)

GPU_AVAILABLE = False
xp = np

try:
    import cupy as cp
    GPU_AVAILABLE = True
    xp = cp
    logger.info(f"[GPU] CuPy loaded — CUDA {cp.cuda.runtime.getDeviceCount()} device(s) available")
except ImportError:
    logger.warning("[GPU] CuPy not installed — falling back to NumPy CPU")
except Exception as e:
    logger.warning(f"[GPU] CuPy init failed: {e} — falling back to NumPy CPU")


def get_gpu_memory_info():
    """Get current GPU memory usage."""
    if not GPU_AVAILABLE:
        return {"free": 0, "total": 0, "used": 0}
    try:
        free, total = cp.cuda.Device().mem_info
        return {"free": free / (1024**3), "total": total / (1024**3), "used": (total - free) / (1024**3)}
    except Exception:
        return {"free": 0, "total": 0, "used": 0}


def _estimate_array_mb(shape, dtype=np.float32):
    """Estimate memory needed for an array in MB."""
    return np.prod(shape) * np.dtype(dtype).itemsize / (1024**2)


def to_gpu(array):
    """Move array to GPU. Returns cupy array."""
    if not GPU_AVAILABLE:
        return array
    return cp.asarray(array, dtype=np.float32)


def to_cpu(gpu_array):
    """Move array from GPU to CPU. Returns numpy array."""
    if not GPU_AVAILABLE:
        return gpu_array
    result = cp.asnumpy(gpu_array)
    del gpu_array
    gc.collect()
    return result


def free_gpu():
    """Aggressively free GPU memory."""
    if not GPU_AVAILABLE:
        return
    try:
        mempool = cp.get_default_memory_pool()
        mempool.free_all_blocks()
        gc.collect()
    except Exception:
        pass


def gpu_compute_index(arr_a, arr_b, operation):
    """
    Compute a spectral index on GPU with automatic fallback.
    
    Args:
        arr_a: First band array (numpy)
        arr_b: Second band array (numpy)
        operation: 'ndvi', 'ndwi', or 'ndbi'
    
    Returns:
        Result array as numpy float32
    """
    if not GPU_AVAILABLE:
        return _cpu_compute_index(arr_a, arr_b, operation)

    mem = get_gpu_memory_info()
    array_mb = _estimate_array_mb(arr_a.shape) * 3  # input A + input B + result
    
    if mem["free"] < array_mb / 1024 + 0.5:
        logger.warning(f"[GPU] Not enough VRAM ({mem['free']:.1f}GB free, need ~{array_mb:.0f}MB). Falling back to CPU.")
        return _cpu_compute_index(arr_a, arr_b, operation)

    try:
        a_gpu = cp.asarray(arr_a, dtype=cp.float32)
        b_gpu = cp.asarray(arr_b, dtype=cp.float32)

        if operation == "ndvi":
            result = (a_gpu - b_gpu) / (a_gpu + b_gpu + 1e-10)
        elif operation == "ndwi":
            result = (a_gpu - b_gpu) / (a_gpu + b_gpu + 1e-10)
        elif operation == "ndbi":
            result = (a_gpu - b_gpu) / (a_gpu + b_gpu + 1e-10)
        else:
            raise ValueError(f"Unknown operation: {operation}")

        result_cpu = cp.asnumpy(result).astype(np.float32)

        del a_gpu, b_gpu, result
        free_gpu()

        return result_cpu

    except Exception as e:
        logger.warning(f"[GPU] Computation failed: {e}. Falling back to CPU.")
        free_gpu()
        return _cpu_compute_index(arr_a, arr_b, operation)


def _cpu_compute_index(arr_a, arr_b, operation):
    """CPU fallback for index computation."""
    a = arr_a.astype(np.float32)
    b = arr_b.astype(np.float32)
    result = (a - b) / (a + b + 1e-10)
    return result.astype(np.float32)


def gpu_normalize(index):
    """Normalize array to 0-1 range on GPU with CPU fallback."""
    if not GPU_AVAILABLE:
        return _cpu_normalize(index)

    mem = get_gpu_memory_info()
    array_mb = _estimate_array_mb(index.shape) * 2

    if mem["free"] < array_mb / 1024 + 0.3:
        return _cpu_normalize(index)

    try:
        gpu_arr = cp.asarray(index, dtype=cp.float32)
        vmin = float(gpu_arr.min())
        vmax = float(gpu_arr.max())
        if vmax - vmin < 1e-10:
            del gpu_arr
            free_gpu()
            return np.zeros_like(index, dtype=np.float32)
        result = (gpu_arr - vmin) / (vmax - vmin)
        result_cpu = cp.asnumpy(result).astype(np.float32)
        del gpu_arr, result
        free_gpu()
        return result_cpu
    except Exception as e:
        logger.warning(f"[GPU] Normalize failed: {e}. Using CPU.")
        free_gpu()
        return _cpu_normalize(index)


def _cpu_normalize(index):
    """CPU fallback for normalization."""
    vmin, vmax = float(index.min()), float(index.max())
    if vmax - vmin < 1e-10:
        return np.zeros_like(index, dtype=np.float32)
    return ((index - vmin) / (vmax - vmin)).astype(np.float32)


def gpu_colormap(index_01, cmap):
    """
    Apply colormap on GPU. For 4GB VRAM, processes in chunks.
    Returns RGB uint8 array.
    """
    h, w = index_01.shape
    rgb = np.zeros((h, w, 3), dtype=np.uint8)

    chunk_size = 2048

    for y_start in range(0, h, chunk_size):
        y_end = min(y_start + chunk_size, h)
        for x_start in range(0, w, chunk_size):
            x_end = min(x_start + chunk_size, w)

            chunk = index_01[y_start:y_end, x_start:x_end]

            if GPU_AVAILABLE:
                try:
                    chunk_gpu = cp.asarray(chunk, dtype=cp.float32)
                    rgba = cmap(cp.asnumpy(chunk_gpu))
                    del chunk_gpu
                    free_gpu()
                except Exception:
                    rgba = cmap(chunk)
            else:
                rgba = cmap(chunk)

            rgb_chunk = (rgba[:, :, :3] * 255).astype(np.uint8)
            rgb[y_start:y_end, x_start:x_end] = rgb_chunk

    return rgb
