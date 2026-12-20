import logging
from dotenv import load_dotenv
load_dotenv()

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from app.routes import satellite, health
from app.core.storage import DriveUnavailable

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)

logger = logging.getLogger(__name__)

app = FastAPI(title="GeoWatch Satellite Service", version="2.0.0")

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
                "POST /satellite/drive/reauth/start, complete the OAuth in your browser, "
                "then POST /satellite/drive/reauth/complete with the code, "
                "then restart the service (docker compose restart satellite-service)."
            ),
        },
    )


app.include_router(health.router, tags=["health"])
app.include_router(satellite.router, prefix="/satellite", tags=["satellite"])
