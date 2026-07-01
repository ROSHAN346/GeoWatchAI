from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime
import httpx
import os

router = APIRouter()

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

@router.post("/generate")
async def generate_report(request: GenerateRequest):
    try:
        # Call RAG service for context
        rag_url = os.getenv("RAG_SERVICE_URL", "http://localhost:8004")
        
        # Build query based on changes
        query = f"Environmental changes in {request.region_name}: vegetation {request.vegetation_change}%, water {request.water_change}%, urban {request.urban_change}%"
        
        # In production, call RAG service
        # rag_response = await httpx.AsyncClient().post(f"{rag_url}/rag/query", json={"query": query})
        
        # Generate report content
        title = f"Environmental Report - {request.region_name}"
        
        summary = f"""Analysis of environmental changes in {request.region_name} reveals significant alterations across multiple indicators. 
Vegetation cover has changed by {request.vegetation_change}%, water bodies by {request.water_change}%, 
and urban areas by {request.urban_change}%. The overall severity is classified as {request.severity}."""
        
        content = f"""# Environmental Analysis Report

## Region: {request.region_name}
## Date: {datetime.utcnow().strftime('%Y-%m-%d')}
## Severity: {request.severity}

## Executive Summary
{summary}

## Detailed Analysis

### Vegetation Changes
The vegetation index (NDVI) analysis shows a {abs(request.vegetation_change)}% {"decrease" if request.vegetation_change < 0 else "increase"} in vegetation cover. This {"loss" if request.vegetation_change < 0 else "gain"} may be attributed to {"deforestation, agricultural expansion, or drought conditions" if request.vegetation_change < 0 else "reforestation efforts or favorable growing conditions"}.

### Water Body Changes
Water surface area has {"decreased" if request.water_change < 0 else "increased"} by {abs(request.water_change)}%. This could indicate {"drought conditions, increased water extraction, or evaporation" if request.water_change < 0 else "improved water management or increased precipitation"}.

### Urban Expansion
Urban areas have expanded by {request.urban_change}%, indicating {"significant" if request.urban_change > 5 else "moderate"} development pressure in the region.

## Risk Assessment
Based on the detected changes, the risk level is classified as **{request.severity}**.

## Recommendations
1. Implement monitoring programs for affected areas
2. Consider conservation measures for vegetation loss
3. Review water management policies
4. Plan sustainable urban development strategies"""

        recommendations = [
            "Implement immediate monitoring programs for affected areas",
            "Establish conservation zones for critical vegetation areas",
            "Review and update water resource management policies",
            "Develop sustainable urban planning guidelines",
            "Conduct further analysis to identify root causes"
        ]

        return {
            "title": title,
            "summary": summary,
            "content": content,
            "recommendations": recommendations
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/{report_id}")
async def get_report(report_id: str):
    return {
        "id": report_id,
        "title": "Environmental Report",
        "content": "Report content...",
        "generated_at": datetime.utcnow().isoformat()
    }

@router.get("/{report_id}/download")
async def download_report(report_id: str):
    return {
        "download_url": f"https://storage.example.com/reports/{report_id}.pdf",
        "expires_in": 3600
    }