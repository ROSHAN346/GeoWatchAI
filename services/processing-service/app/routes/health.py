from datetime import datetime

from fastapi import APIRouter

from app.core.storage import tile_uploader

router = APIRouter()


@router.get("/health")
async def health_check():
    healthy = tile_uploader.is_ready()
    payload = {
        "status": "healthy" if healthy else "degraded",
        "service": "processing-service",
        "timestamp": datetime.utcnow().isoformat(),
        "drive_ready": healthy,
        "drive_mode": tile_uploader.mode_name,
        "no_local_fallback": True,
    }
    if not healthy:
        payload["fix_hint"] = (
            "Drive is REQUIRED. Run `python google_drive_reauth.py` from "
            "services/satellite-service/ then `docker compose restart processing-service satellite-service`."
        )
    return payload