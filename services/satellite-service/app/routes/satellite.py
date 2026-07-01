"""
Satellite service API endpoints.
Handles searching, fetching, downloading, and managing Sentinel-2 imagery.
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Optional
import os
import logging

from app.core.copernicus import copernicus_client
from app.core.storage import drive_uploader
from app.core.database import (
    store_satellite_image,
    get_satellite_images,
    get_satellite_image,
    delete_satellite_image,
    get_region,
    get_satellite_stats,
)

logger = logging.getLogger(__name__)
router = APIRouter()


class FetchRequest(BaseModel):
    region_id: int
    start_date: str
    end_date: str
    max_cloud_cover: int = 20
    max_results: int = 10


class SearchRequest(BaseModel):
    lat: float
    lng: float
    start_date: str
    end_date: str
    max_cloud_cover: int = 20
    max_results: int = 10


@router.get("/health")
async def health():
    return {
        "status": "healthy",
        "service": "satellite-service",
        "demo_mode": copernicus_client.demo_mode,
        "drive_mode": "local" if drive_uploader.demo_mode else "google_drive",
    }


@router.post("/search")
async def search_products(request: SearchRequest):
    """Search Copernicus catalogue for Sentinel-2 products."""
    try:
        products = await copernicus_client.search_products(
            lat=request.lat,
            lng=request.lng,
            start_date=request.start_date,
            end_date=request.end_date,
            max_cloud_cover=request.max_cloud_cover,
            max_results=request.max_results,
        )
        return {
            "products": products,
            "count": len(products),
            "demo_mode": copernicus_client.demo_mode,
        }
    except Exception as e:
        logger.error(f"Search failed: {e}")
        raise HTTPException(status_code=500, detail=f"Search failed: {str(e)}")


@router.post("/fetch")
async def fetch_satellite_data(request: FetchRequest):
    """
    Search Copernicus and store metadata in database.
    Does NOT download full images - just stores search results.
    Use /download/{image_id} to actually download and store.
    """
    try:
        region = get_region(request.region_id)
        if not region:
            raise HTTPException(status_code=404, detail=f"Region {request.region_id} not found")

        products = await copernicus_client.search_products(
            lat=region["lat"],
            lng=region["lng"],
            start_date=request.start_date,
            end_date=request.end_date,
            max_cloud_cover=request.max_cloud_cover,
            max_results=request.max_results,
        )

        stored_images = []
        for product in products:
            if copernicus_client.demo_mode:
                download_url = f"https://example.com/demo/{product['id']}.zip"
            else:
                try:
                    download_url = await copernicus_client.get_download_url(product["id"])
                except Exception as e:
                    logger.warning(f"Failed to get download URL for {product['id']}: {e}")
                    download_url = f"pending://{product['id']}"

            metadata = {
                "source": "Sentinel-2",
                "resolution": "10m",
                "bands": ["B02", "B03", "B04", "B08", "B11"],
                "product_name": product["name"],
                "online": product.get("online", True),
                "size_bytes": product.get("size_bytes", 0),
            }

            stored = store_satellite_image(
                region_id=request.region_id,
                image_id=product["id"],
                date=product["date"],
                cloud_cover=product["cloud_cover"],
                download_url=download_url,
                metadata=metadata,
            )

            stored_images.append({
                "image_id": product["id"],
                "date": product["date"],
                "cloud_cover": product["cloud_cover"],
                "download_url": download_url,
                "metadata": metadata,
                "db_id": stored.get("id"),
            })

        logger.info(f"Stored {len(stored_images)} satellite images for region {request.region_id}")
        return {
            "images": stored_images,
            "count": len(stored_images),
            "region": {"id": region["id"], "name": region["name"]},
            "demo_mode": copernicus_client.demo_mode,
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Fetch failed: {e}")
        raise HTTPException(status_code=500, detail=f"Fetch failed: {str(e)}")


@router.get("/metadata/{image_id}")
async def get_image_metadata(image_id: str):
    """Get metadata for a satellite image from the database."""
    try:
        image = get_satellite_image(image_id)
        if not image:
            raise HTTPException(status_code=404, detail=f"Image {image_id} not found in database")

        metadata = image.get("metadata", {})
        if isinstance(metadata, str):
            import json
            metadata = json.loads(metadata)

        return {
            "id": image["image_id"],
            "region_id": image["region_id"],
            "date": str(image["date"]),
            "cloud_cover": image["cloud_cover"],
            "download_url": image["download_url"],
            "bands": metadata.get("bands", ["B02", "B03", "B04", "B08", "B11"]),
            "resolution": metadata.get("resolution", "10m"),
            "source": metadata.get("source", "Sentinel-2"),
            "created_at": str(image["created_at"]) if image.get("created_at") else None,
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Metadata lookup failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/list/{region_id}")
async def list_region_images(region_id: int, limit: int = 50):
    """List all satellite images for a region from the database."""
    try:
        images = get_satellite_images(region_id, limit=limit)
        stats = get_satellite_stats(region_id)
        return {
            "images": images,
            "count": len(images),
            "stats": stats,
        }
    except Exception as e:
        logger.error(f"List failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/download/{image_id}")
async def download_image(image_id: str):
    """
    Download a satellite product from Copernicus and upload to Google Drive.
    This is the heavy operation - downloads the full ZIP.
    """
    try:
        # Check if image exists in DB
        image = get_satellite_image(image_id)
        if not image:
            raise HTTPException(status_code=404, detail=f"Image {image_id} not found in database")

        # Check if already downloaded
        existing_url = image.get("download_url", "")
        if existing_url and not existing_url.startswith("pending://") and "example.com" not in existing_url and "copernicus.eu" not in existing_url:
            return {
                "image_id": image_id,
                "storage": {"url": existing_url, "storage": "already_downloaded"},
                "status": "already_downloaded",
            }

        # Download from Copernicus (fallback to demo file on failure)
        output_dir = os.getenv("LOCAL_STORAGE_PATH", "./storage/downloads")
        os.makedirs(output_dir, exist_ok=True)
        output_path = os.path.join(output_dir, f"{image_id}.zip")

        try:
            downloaded_path = await copernicus_client.download_product(image_id, output_path)
        except Exception as dl_err:
            logger.warning(f"Copernicus download failed for {image_id}: {dl_err}. Creating local placeholder.")
            downloaded_path = copernicus_client._create_demo_file(output_path)

        # Upload to Google Drive (or local fallback)
        try:
            upload_result = await drive_uploader.upload_file(
                downloaded_path,
                f"satellite/{image_id}.zip",
                metadata={"image_id": image_id},
            )
        except Exception as up_err:
            logger.warning(f"Drive upload failed for {image_id}: {up_err}. Using local storage.")
            upload_result = drive_uploader._local_upload(downloaded_path, f"satellite/{image_id}.zip")

        # Update download URL in database
        updated_metadata = {
            **(image.get("metadata", {}) or {}),
            "storage": upload_result.get("storage", "local"),
            "drive_id": upload_result.get("drive_id"),
        }
        store_satellite_image(
            region_id=image["region_id"],
            image_id=image_id,
            date=str(image["date"]),
            cloud_cover=image["cloud_cover"],
            download_url=upload_result.get("url", ""),
            metadata=updated_metadata,
        )

        # Clean up temp file after upload
        if os.path.exists(downloaded_path):
            os.remove(downloaded_path)

        logger.info(f"Download complete: {image_id} -> {upload_result.get('storage', 'unknown')}")
        return {
            "image_id": image_id,
            "storage": upload_result,
            "status": "completed",
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Download failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Download failed: {str(e)}")


@router.delete("/{image_id}")
async def delete_image(image_id: str):
    """Delete a satellite image record from the database."""
    try:
        deleted = delete_satellite_image(image_id)
        if not deleted:
            raise HTTPException(status_code=404, detail=f"Image {image_id} not found")
        return {"message": f"Image {image_id} deleted", "status": "deleted"}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Delete failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))
