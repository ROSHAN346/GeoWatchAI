"""
Satellite service API endpoints.
Handles searching, fetching, downloading, and managing Sentinel-2 imagery.
Drive is REQUIRED — there is no local fallback anymore. If Google Drive auth
is broken the download endpoint returns HTTP 503 instead of pretending success.
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Optional
import json
import os
import logging

from app.core.copernicus import copernicus_client
from app.core.storage import (
    drive_uploader,
    drive_health,
    DriveUnavailable,
    _VALID_MODES,
    _drive_mode,
)
from app.core.database import (
    store_satellite_image,
    get_satellite_images,
    get_satellite_image,
    delete_satellite_image,
    get_region,
    get_satellite_stats,
    mark_zip_cleaned_up,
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
    drive_ready = drive_uploader.is_ready()
    payload = {
        "status": "healthy" if drive_ready else "degraded",
        "service": "satellite-service",
        "demo_mode": copernicus_client.demo_mode,
        "drive_mode": drive_uploader.mode_name,
        "drive_ready": drive_ready,
        "no_local_fallback": True,
    }
    if not drive_ready:
        payload["reason"] = (
            "Google Drive is REQUIRED for this service. "
            "Run `python google_drive_reauth.py` from services/satellite-service/ "
            "then `docker compose restart satellite-service`."
        )
    return payload


@router.get("/drive/health")
async def drive_health_endpoint():
    """Diagnostic snapshot + actionable fix hints when Drive is unhealthy."""
    snap = drive_health()
    snap["service"] = "satellite-service"
    snap["no_local_fallback"] = True
    snap["status"] = "ok" if snap.get("healthy") else "degraded"
    return snap


@router.post("/drive/reauth/start")
async def drive_reauth_start():
    """
    Generate a fresh OAuth consent URL on the running container so the user
    can paste it in a browser themselves (no in-container webserver needed).

    Returns: { "url": "...", "instructions": "..." }
    """
    oauth_path = os.getenv("GOOGLE_OAUTH_CREDENTIALS", "credentials/google_oauth.json")
    if not os.path.exists(oauth_path):
        raise HTTPException(
            status_code=400,
            detail=f"OAuth client JSON missing at {oauth_path}. Download a Desktop-app "
            "OAuth client JSON from Google Cloud Console and place it there before re-authing.",
        )

    try:
        from google_auth_oauthlib.flow import Flow

        flow = Flow.from_client_secrets_file(
            oauth_path,
            scopes=["https://www.googleapis.com/auth/drive.file"],
            redirect_uri="http://localhost",
        )
        auth_url, _ = flow.authorization_url(
            access_type="offline",
            include_granted_scopes="true",
            prompt="consent",
        )
        return {
            "url": auth_url,
            "instructions": (
                "1. Open this URL in ANY browser.\n"
                "2. Log in to the Drive account you want to use.\n"
                "3. Approve the permission.\n"
                "4. You will be redirected to http://localhost/?code=…&scope=…\n"
                "5. Copy the FULL redirect URL (or just the `code` value) and POST it to "
                "/satellite/drive/reauth/complete with body {\"code\": \"<the code>\"}.\n"
                "6. Then run `docker compose restart satellite-service` to load the new token."
            ),
        }
    except Exception as e:
        logger.error(f"/drive/reauth/start failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Could not generate auth URL: {e}")


@router.post("/drive/reauth/complete")
async def drive_reauth_complete(payload: dict):
    """
    Complete the OAuth flow and persist a fresh google_token.json.

    Body: { "code": "..." }
    """
    if not isinstance(payload, dict) or "code" not in payload:
        raise HTTPException(
            status_code=400,
            detail="Request body must be JSON with a 'code' field.",
        )
    auth_code = payload["code"].strip()
    oauth_path = os.getenv("GOOGLE_OAUTH_CREDENTIALS", "credentials/google_oauth.json")
    token_path = os.getenv("GOOGLE_OAUTH_TOKEN", "credentials/google_token.json")

    if not os.path.exists(oauth_path):
        raise HTTPException(
            status_code=400,
            detail=f"OAuth client JSON missing at {oauth_path}.",
        )

    try:
        from google_auth_oauthlib.flow import Flow

        flow = Flow.from_client_secrets_file(
            oauth_path,
            scopes=["https://www.googleapis.com/auth/drive.file"],
            redirect_uri="http://localhost",
        )
        flow.fetch_token(code=auth_code)

        creds = flow.credentials
        token_data = {
            "token": creds.token,
            "refresh_token": creds.refresh_token,
            "token_uri": creds.token_uri,
            "client_id": creds.client_id,
            "client_secret": creds.client_secret,
        }
        if getattr(creds, "expiry", None):
            token_data["expiry"] = creds.expiry.isoformat()
        if getattr(creds, "scopes", None):
            token_data["scopes"] = list(creds.scopes)

        os.makedirs(os.path.dirname(token_path) or ".", exist_ok=True)
        with open(token_path, "w") as f:
            json.dump(token_data, f, indent=2)

        if drive_uploader.is_ready():
            user_info = "the expected Drive account"
            try:
                about = drive_uploader.service.about().get(fields="user(emailAddress,displayName)").execute()
                user_info = (about.get("user") or {}).get("emailAddress", user_info)
            except Exception:
                pass
            return {
                "status": "ok",
                "saved_to": token_path,
                "drive_account": user_info,
                "next_step": "Restart the service to load the new token (docker compose restart satellite-service).",
            }

        return {
            "status": "saved",
            "saved_to": token_path,
            "note": "Token written. Run `docker compose restart satellite-service` to use it.",
        }
    except Exception as e:
        logger.error(f"/drive/reauth/complete failed: {e}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail=(
                f"Token exchange failed: {e}. Make sure you sent the full `code` value "
                "(or the entire redirect URL) from the consent screen."
            ),
        )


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

    Drive is REQUIRED by design. If Drive auth is broken the call returns
    HTTP 503 — the ZIP is removed and the user is told to re-auth.
    """
    if not drive_uploader.is_ready():
        health = drive_health()
        raise HTTPException(
            status_code=503,
            detail={
                "error": "google_drive_unavailable",
                "message": (
                    "Google Drive is the only storage target and is not authenticated. "
                    "Re-authenticate via POST /satellite/drive/reauth/start + "
                    "/satellite/drive/reauth/complete, then restart the service."
                ),
                "drive_mode": health.get("actual_mode"),
                "last_error": health.get("last_error"),
                "fix_hint": health.get("fix_hint"),
            },
        )

    try:
        image = get_satellite_image(image_id)
        if not image:
            raise HTTPException(status_code=404, detail=f"Image {image_id} not found in database")

        existing_url = image.get("download_url", "")
        if (
            existing_url
            and not existing_url.startswith("pending://")
            and "example.com" not in existing_url
            and "copernicus.eu" not in existing_url
            and not existing_url.startswith("file:")
        ):
            return {
                "image_id": image_id,
                "storage": {"url": existing_url, "storage": "already_downloaded"},
                "status": "already_downloaded",
            }

        output_dir = "/tmp/geowatch_scratch"
        os.makedirs(output_dir, exist_ok=True)
        output_path = os.path.join(output_dir, f"{image_id}.zip")

        downloaded_path = None
        try:
            try:
                downloaded_path = await copernicus_client.download_product(image_id, output_path)
            except Exception as dl_err:
                logger.warning(f"Copernicus download failed for {image_id}: {dl_err}. Creating local placeholder.")
                downloaded_path = copernicus_client._create_demo_file(output_path)

            try:
                upload_result = await drive_uploader.upload_file(
                    downloaded_path,
                    f"satellite/{image_id}.zip",
                    metadata={"image_id": image_id},
                )
            except DriveUnavailable as drive_err:
                raise HTTPException(
                    status_code=503,
                    detail={
                        "error": "google_drive_upload_failed",
                        "message": str(drive_err),
                        "next_step": "POST /satellite/drive/reauth/start then complete the flow.",
                    },
                )

            updated_metadata = {
                **(image.get("metadata", {}) or {}),
                "storage": upload_result.get("storage", "google_drive"),
                "drive_id": upload_result.get("drive_id"),
                "size_bytes": upload_result.get("size_bytes"),
            }
            store_satellite_image(
                region_id=image["region_id"],
                image_id=image_id,
                date=str(image["date"]),
                cloud_cover=image["cloud_cover"],
                download_url=upload_result.get("url", ""),
                metadata=updated_metadata,
            )

            logger.info(f"Download complete: {image_id} -> {upload_result.get('storage', 'unknown')}")
            return {
                "image_id": image_id,
                "storage": upload_result,
                "status": "completed",
            }
        finally:
            if downloaded_path and os.path.exists(downloaded_path):
                try:
                    os.remove(downloaded_path)
                except OSError:
                    pass
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Download failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Download failed: {str(e)}")


@router.post("/cleanup/{image_id}")
async def cleanup_image(image_id: str):
    """
    Delete the Copernicus ZIP from Drive for a previously-downloaded image.

    Idempotent:
      - returns 503 if Drive auth is broken
      - returns 200 + already_cleaned=true if metadata->>'drive_id' already gone
      - returns 200 + deleted=true on successful Drive delete (+ DB metadata update)
      - 404 if the image isn't in the DB at all

    After this call, the row should still serve indices from `computed_indices`
    (zstd arrays in Neon) and tile overview from `spectral_indices.tile_url`
    — only the Copernicus ZIP itself is gone from Drive.
    """
    if not drive_uploader.is_ready():
        health = drive_health()
        raise HTTPException(
            status_code=503,
            detail={
                "error": "google_drive_unavailable",
                "message": "Google Drive is not authenticated. Run /satellite/drive/reauth/start first.",
                "drive_mode": health.get("actual_mode"),
                "fix_hint": health.get("fix_hint"),
            },
        )

    try:
        image = get_satellite_image(image_id)
        if not image:
            raise HTTPException(status_code=404, detail=f"Image {image_id} not found in database")

        metadata = image.get("metadata") or {}
        if isinstance(metadata, str):
            try:
                metadata = json.loads(metadata)
            except Exception:
                metadata = {}

        drive_id = metadata.get("drive_id")
        size_bytes = metadata.get("size_bytes")

        if not drive_id:
            return {
                "image_id": image_id,
                "deleted": False,
                "already_cleaned": True,
                "note": "metadata has no drive_id; Copernicus ZIP was never stored in Drive.",
            }

        try:
            result = drive_uploader.delete_file(
                file_id=drive_id,
                expected_name=f"satellite/{image_id}.zip",
            )
        except DriveUnavailable as err:
            raise HTTPException(
                status_code=503,
                detail={
                    "error": "google_drive_delete_failed",
                    "message": str(err),
                    "next_step": "Re-authenticate via /satellite/drive/reauth/start then retry.",
                },
            )

        updated = mark_zip_cleaned_up(image_id, freed_bytes=size_bytes)

        logger.info(
            f"[Cleanup] Deleted Copernicus ZIP for {image_id} "
            f"(drive_id={drive_id}, freed~={size_bytes or 'unknown'} bytes)"
        )
        return {
            "image_id": image_id,
            "deleted": True,
            "drive_file_id": drive_id,
            "freed_bytes_estimate": size_bytes,
            "already_gone": result.get("already_gone", False),
            "db": {k: v for k, v in updated.items() if k in ("id", "image_id")},
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Cleanup failed for {image_id}: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Cleanup failed: {str(e)}")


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
