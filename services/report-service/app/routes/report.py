import json
import logging
import os
from datetime import datetime, timezone
from typing import List, Optional

import httpx
import psycopg2
from psycopg2.extras import RealDictCursor
from fastapi import APIRouter, HTTPException
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel

logger = logging.getLogger(__name__)
router = APIRouter()

DATABASE_URL = os.getenv("DATABASE_URL")
RAG_SERVICE_URL = os.getenv("RAG_SERVICE_URL", "http://localhost:8004").rstrip("/")


class GenerateRequest(BaseModel):
    change_id: str
    region_name: str
    vegetation_change: float
    water_change: float
    urban_change: float
    severity: str


class ReportResponse(BaseModel):
    title: str
    summary: str
    content: str
    recommendations: List[str]
    rag_context_used: bool = False


def _get_db():
    if not DATABASE_URL:
        raise RuntimeError("DATABASE_URL is not configured")
    return psycopg2.connect(DATABASE_URL)


def _fetch_report_row(report_id: str) -> Optional[dict]:
    if not report_id.isdigit():
        raise HTTPException(status_code=400, detail="Report ID must be an integer")
    conn = _get_db()
    try:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            cur.execute(
                """
                SELECT r.id, r.region_id, r.change_id, r.title, r.summary,
                       r.content, r.risk_level, r.recommendations, r.file_url,
                       r.generated_at, rg.name AS region_name
                FROM reports r
                LEFT JOIN regions rg ON rg.id = r.region_id
                WHERE r.id = %s
                """,
                (int(report_id),),
            )
            row = cur.fetchone()
            return dict(row) if row else None
    finally:
        conn.close()


def _build_recommendations(
    vegetation_change: float,
    water_change: float,
    urban_change: float,
    severity: str,
) -> List[str]:
    recs: List[str] = []
    sev = severity.upper()
    if sev in ("CRITICAL", "HIGH"):
        recs.append(
            f"Escalate {sev.lower()}-severity change for field verification within 48 hours."
        )
    if vegetation_change <= -10:
        recs.append(
            "Investigate rapid vegetation loss (possible deforestation, clearing, or drought stress) and prioritize canopy restoration."
        )
    elif vegetation_change < 0:
        recs.append("Monitor NDVI trends over the next 2–3 Sentinel-2 passes to confirm seasonal vs. permanent decline.")
    else:
        recs.append("Vegetation cover is stable or improving; maintain baseline monitoring cadence.")

    if water_change <= -10:
        recs.append(
            "Assess surface water depletion, extraction rates, and seasonal reservoir levels immediately."
        )
    elif water_change >= 10:
        recs.append(
            "Screen expanded water footprint for potential flooding or drainage obstruction."
        )

    if urban_change >= 5:
        recs.append(
            "Review land-use permits and impervious surface growth against sustainable zoning guidelines."
        )
    if not recs:
        recs.append("Continue scheduled geospatial monitoring for the region.")
    return recs


async def _fetch_rag_context(query: str) -> Optional[str]:
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.post(
                f"{RAG_SERVICE_URL}/rag/query",
                json={"query": query, "limit": 5},
            )
            if resp.status_code == 200:
                data = resp.json()
                results = data.get("results") or []
                answer = (data.get("answer") or "").strip()
                if results and answer:
                    return answer
    except Exception as exc:
        logger.debug("RAG service unavailable (%s); generating report without external context", exc)
    return None


@router.post("/generate", response_model=ReportResponse)
async def generate_report(request: GenerateRequest):
    try:
        rag_query = (
            f"Environmental changes in {request.region_name}: "
            f"vegetation {request.vegetation_change}%, "
            f"water {request.water_change}%, "
            f"urban {request.urban_change}%, severity {request.severity}"
        )
        rag_context = await _fetch_rag_context(rag_query)
        recommendations = _build_recommendations(
            request.vegetation_change,
            request.water_change,
            request.urban_change,
            request.severity,
        )

        title = f"Environmental Report - {request.region_name}"
        generated_date = datetime.now(timezone.utc).strftime("%Y-%m-%d")

        summary = (
            f"Analysis of environmental changes in {request.region_name} indicates "
            f"vegetation change of {request.vegetation_change:+.2f}%, water body change of "
            f"{request.water_change:+.2f}%, and urban expansion change of "
            f"{request.urban_change:+.2f}%. Overall severity is classified as {request.severity.upper()}."
        )

        context_section = (
            f"\n## Retrieved Knowledge Context\n{rag_context}\n"
            if rag_context
            else ""
        )
        rec_lines = "\n".join(f"{i + 1}. {r}" for i, r in enumerate(recommendations))

        content = f"""# Environmental Analysis Report

## Region: {request.region_name}
## Date: {generated_date}
## Severity: {request.severity.upper()}

## Executive Summary
{summary}
{context_section}
## Detailed Analysis

### Vegetation Changes (NDVI)
Vegetation cover shifted by **{request.vegetation_change:+.2f}%** ({"loss" if request.vegetation_change < 0 else "gain / stable"}).

### Water Body Changes (NDWI)
Surface water coverage shifted by **{request.water_change:+.2f}%** ({"decrease" if request.water_change < 0 else "increase / stable"}).

### Urban Expansion (NDBI)
Built-up area shifted by **{request.urban_change:+.2f}%** ({"significant pressure" if request.urban_change >= 5 else "moderate or minimal change"}).

## Recommendations
{rec_lines}"""

        return ReportResponse(
            title=title,
            summary=summary,
            content=content,
            recommendations=recommendations,
            rag_context_used=bool(rag_context),
        )
    except Exception as exc:
        logger.error("Report generation failed: %s", exc, exc_info=True)
        raise HTTPException(status_code=500, detail=f"Report generation failed: {exc}")


@router.get("/{report_id}")
async def get_report(report_id: str):
    try:
        row = _fetch_report_row(report_id)
        if not row:
            raise HTTPException(status_code=404, detail="Report not found")
        if row.get("generated_at") is not None:
            row["generated_at"] = row["generated_at"].isoformat()
        if isinstance(row.get("recommendations"), str):
            row["recommendations"] = json.loads(row["recommendations"])
        return row
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Failed to fetch report %s: %s", report_id, exc, exc_info=True)
        raise HTTPException(status_code=500, detail=f"Failed to fetch report: {exc}")


@router.get("/{report_id}/download")
async def download_report(report_id: str):
    try:
        row = _fetch_report_row(report_id)
        if not row:
            raise HTTPException(status_code=404, detail="Report not found")
        markdown = row.get("content") or f"# {row.get('title', 'Report')}\n\n{row.get('summary', '')}\n"
        return PlainTextResponse(
            content=markdown,
            media_type="text/markdown; charset=utf-8",
            headers={
                "Content-Disposition": f'attachment; filename="geowatch_report_{report_id}.md"'
            },
        )
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Failed to download report %s: %s", report_id, exc, exc_info=True)
        raise HTTPException(status_code=500, detail=f"Failed to download report: {exc}")
