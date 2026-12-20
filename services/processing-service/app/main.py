from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse
from app.routes import processing, health
from app.core import config
from app.core.storage import DriveUnavailable
import logging
import os

logger = logging.getLogger(__name__)

app = FastAPI(title="Processing Service", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(DriveUnavailable)
async def drive_unavailable_handler(request: Request, exc: DriveUnavailable):
    logger.error(f"DriveUnavailable on {request.url.path}: {exc}")
    return JSONResponse(
        status_code=503,
        content={
            "error": "google_drive_unavailable",
            "message": str(exc),
            "next_step": (
                "Drive is REQUIRED. POST /satellite/drive/reauth/start then "
                "/satellite/drive/reauth/complete, then restart the service."
            ),
        },
    )


app.include_router(health.router, tags=["health"])
app.include_router(processing.router, tags=["processing"])

# Tmpfs-backed static directory for tile-overview PNGs.
# Tiles are uploaded to Drive on compute; this local copy is a RAM cache that
# the frontend uses for image overlay. On container restart, the cache is
# wiped and regen'd on-demand from `computed_indices` (zstd arrays in Neon)
# via the /process/tiles route — no Copernicus ZIP hops required.
os.makedirs(config.TILE_OUTPUT_PATH, exist_ok=True)
app.mount("/tiles", StaticFiles(directory=config.TILE_OUTPUT_PATH), name="tiles")