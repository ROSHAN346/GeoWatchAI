from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
from datetime import datetime
import logging

from app.core.detector import ChangeDetector
from app.core.database import get_change_history, get_change_statistics

logger = logging.getLogger(__name__)

router = APIRouter()


class DetectRequest(BaseModel):
    region_id: int
    image_a_id: str
    image_b_id: str


class DetectResponse(BaseModel):
    change_id: int
    region_id: int
    vegetation_change: float
    water_change: float
    urban_change: float
    severity: str
    severity_score: float
    weather_context: Optional[Dict[str, Any]] = None
    polygons: Optional[Dict[str, Any]] = None
    details: Dict[str, Any]
    alerts_created: int


@router.post("/detect")
async def detect_changes(request: DetectRequest):
    try:
        detector = ChangeDetector()
        result = detector.detect(
            region_id=request.region_id,
            image_a_id=request.image_a_id,
            image_b_id=request.image_b_id,
        )
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Change detection failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Change detection failed: {str(e)}")


@router.get("/history")
async def get_change_history_endpoint(region_id: int, limit: int = 10):
    try:
        changes = get_change_history(region_id, limit)
        return {"changes": changes, "total": len(changes)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/statistics")
async def get_statistics(region_id: int):
    try:
        stats = get_change_statistics(region_id)
        return stats
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
