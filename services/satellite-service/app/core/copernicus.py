"""
Copernicus Data Space Ecosystem (CDSE) API client.
Handles authentication, product search, and download for Sentinel-2 imagery.

Setup:
1. Register at https://dataspace.copernicus.eu/
2. Create OAuth2 client credentials at https://identity.dataspace.copernicus.eu/
3. Set COPERNICUS_CLIENT_ID and COPERNICUS_CLIENT_SECRET in .env

The catalogue search (search_products) is public and works without credentials.
Download requires authentication via OAuth2 client_credentials flow.
"""
import httpx
import os
import time
import logging
from typing import Optional, List, Dict
from datetime import datetime

logger = logging.getLogger(__name__)

CDSE_CATALOGUE = "https://catalogue.dataspace.copernicus.eu"
CDSE_TOKEN_URL = "https://identity.dataspace.copernicus.eu/auth/realms/CDSE/protocol/openid-connect/token"
CDSE_ZIPPER = "https://zipper.dataspace.copernicus.eu"


class CopernicusClient:
    def __init__(self):
        self.client_id = os.getenv("COPERNICUS_CLIENT_ID", "")
        self.client_secret = os.getenv("COPERNICUS_CLIENT_SECRET", "")
        self.username = os.getenv("COPERNICUS_USERNAME", "")
        self.password = os.getenv("COPERNICUS_PASSWORD", "")
        self._token: Optional[str] = None
        self._token_expiry: float = 0
        self._dl_token: Optional[str] = None
        self._dl_token_expiry: float = 0
        self.demo_mode = not (self.client_id and self.client_secret)

        if self.demo_mode:
            logger.warning("[Copernicus] Running in DEMO mode - no credentials configured.")
        else:
            logger.info("[Copernicus] Initialized with real credentials - CDSE API active.")
        if self.username and self.password:
            logger.info("[Copernicus] Download credentials configured (cdse-public).")
        else:
            logger.warning("[Copernicus] No download credentials - set COPERNICUS_USERNAME and COPERNICUS_PASSWORD for downloads.")

    async def _get_token(self) -> str:
        """Get or refresh OAuth2 access token from CDSE (client_credentials for search)."""
        if self._token and time.time() < self._token_expiry:
            return self._token

        logger.info("[Copernicus] Fetching new OAuth2 token from CDSE...")
        async with httpx.AsyncClient(timeout=30) as client:
            resp = await client.post(
                CDSE_TOKEN_URL,
                data={
                    "grant_type": "client_credentials",
                    "client_id": self.client_id,
                    "client_secret": self.client_secret,
                },
            )
            resp.raise_for_status()
            data = resp.json()
            self._token = data["access_token"]
            self._token_expiry = time.time() + data.get("expires_in", 600) - 60
            logger.info(f"[Copernicus] Token acquired, expires in {data.get('expires_in', 600)}s")
            return self._token

    async def _get_download_token(self) -> str:
        """Get download token using cdse-public + username/password (different audience)."""
        if self._dl_token and time.time() < self._dl_token_expiry:
            return self._dl_token

        if not self.username or not self.password:
            raise ValueError("COPERNICUS_USERNAME and COPERNICUS_PASSWORD required for downloads")

        logger.info("[Copernicus] Fetching download token (cdse-public)...")
        async with httpx.AsyncClient(timeout=30) as client:
            resp = await client.post(
                CDSE_TOKEN_URL,
                data={
                    "grant_type": "password",
                    "client_id": "cdse-public",
                    "username": self.username,
                    "password": self.password,
                },
            )
            resp.raise_for_status()
            data = resp.json()
            self._dl_token = data["access_token"]
            self._dl_token_expiry = time.time() + data.get("expires_in", 600) - 60
            logger.info(f"[Copernicus] Download token acquired, expires in {data.get('expires_in', 600)}s")
            return self._dl_token

    async def search_products(
        self,
        lat: float,
        lng: float,
        start_date: str,
        end_date: str,
        max_cloud_cover: int = 20,
        max_results: int = 10,
    ) -> List[Dict]:
        """
        Search for Sentinel-2 products matching the given criteria.
        Catalogue search is public (no auth needed).
        Falls back to demo data if real search fails.
        """
        try:
            return await self._real_search(lat, lng, start_date, end_date, max_cloud_cover, max_results)
        except httpx.HTTPStatusError as e:
            logger.error(f"[Copernicus] CDSE API error {e.response.status_code}: {e.response.text[:200]}")
            return self._demo_search(start_date, end_date)
        except Exception as e:
            logger.error(f"[Copernicus] Search failed: {e}. Using demo data.")
            return self._demo_search(start_date, end_date)

    async def _real_search(
        self,
        lat: float,
        lng: float,
        start_date: str,
        end_date: str,
        max_cloud_cover: int = 20,
        max_results: int = 10,
    ) -> List[Dict]:
        """Real CDSE OData catalogue search."""
        # Build WKT polygon for spatial filter (0.5 degree buffer around point)
        buffer = 0.5
        wkt_polygon = (
            f"POLYGON(({lng - buffer} {lat - buffer},"
            f"{lng + buffer} {lat - buffer},"
            f"{lng + buffer} {lat + buffer},"
            f"{lng - buffer} {lat + buffer},"
            f"{lng - buffer} {lat - buffer}))"
        )
        spatial_filter = f"OData.CSC.Intersects(area=geography'SRID=4326;{wkt_polygon}')"

        # OData filters
        date_filter = (
            f"ContentDate/Start ge {start_date}T00:00:00.000Z and "
            f"ContentDate/Start le {end_date}T23:59:59.999Z"
        )
        cloud_filter = (
            f"Attributes/OData.CSC.DoubleAttribute/any("
            f"att:att/Name eq 'cloudCover' and "
            f"att/OData.CSC.DoubleAttribute/Value le {max_cloud_cover})"
        )
        collection_filter = "Collection/Name eq 'SENTINEL-2'"
        product_type_filter = "Attributes/OData.CSC.StringAttribute/any(att:att/Name eq 'productType' and att/OData.CSC.StringAttribute/Value eq 'S2MSI2A')"

        filters = f"{collection_filter} and {product_type_filter} and {date_filter} and {cloud_filter} and {spatial_filter}"

        url = f"{CDSE_CATALOGUE}/odata/v1/Products"
        params = {
            "$filter": filters,
            "$top": max_results,
            "$orderby": "ContentDate/Start desc",
            "$expand": "Attributes",
        }

        logger.info(f"[Copernicus] Searching CDSE: lat={lat}, lng={lng}, dates={start_date}/{end_date}, cloud<={max_cloud_cover}")

        async with httpx.AsyncClient(timeout=60) as client:
            resp = await client.get(url, params=params)
            resp.raise_for_status()
            data = resp.json()

        products = []
        for item in data.get("value", []):
            cloud_cover = 0
            for attr in item.get("Attributes", []):
                if attr.get("Name") == "cloudCover":
                    cloud_cover = attr.get("Value", 0)
                    break

            products.append({
                "id": item["Id"],
                "name": item["Name"],
                "date": item["ContentDate"]["Start"][:10],
                "cloud_cover": round(cloud_cover, 1),
                "online": item.get("Online", False),
                "size_bytes": item.get("ContentLength", 0),
            })

        logger.info(f"[Copernicus] Found {len(products)} products")
        return products

    async def get_download_url(self, product_id: str) -> str:
        """Get authenticated download URL for a product."""
        if self.demo_mode:
            return f"https://example.com/demo/{product_id}.zip"

        token = await self._get_download_token()
        return f"{CDSE_ZIPPER}/odata/v1/Products({product_id})/$value?token={token}"

    async def download_product(self, product_id: str, output_path: str) -> str:
        """Download a product ZIP from CDSE to local file."""
        if self.demo_mode:
            return self._create_demo_file(output_path)

        token = await self._get_download_token()
        url = f"{CDSE_ZIPPER}/odata/v1/Products({product_id})/$value"

        logger.info(f"[Copernicus] Downloading product {product_id}...")

        os.makedirs(os.path.dirname(output_path) or ".", exist_ok=True)

        async with httpx.AsyncClient(timeout=600) as client:
            async with client.stream("GET", url, headers={"Authorization": f"Bearer {token}"}) as resp:
                resp.raise_for_status()
                total = int(resp.headers.get("content-length", 0))
                downloaded = 0
                with open(output_path, "wb") as f:
                    async for chunk in resp.aiter_bytes(chunk_size=65536):
                        f.write(chunk)
                        downloaded += len(chunk)
                        if total > 0 and downloaded % (10 * 1024 * 1024) == 0:
                            logger.info(f"[Copernicus] Download progress: {downloaded / 1024 / 1024:.1f}MB / {total / 1024 / 1024:.1f}MB")

        logger.info(f"[Copernicus] Download complete: {output_path} ({os.path.getsize(output_path)} bytes)")
        return output_path

    def _demo_search(self, start_date: str, end_date: str) -> List[Dict]:
        """Generate synthetic demo products for testing."""
        demo_products = []
        current = datetime.strptime(start_date, "%Y-%m-%d")
        end = datetime.strptime(end_date, "%Y-%m-%d")
        idx = 0

        while current <= end and idx < 5:
            demo_products.append({
                "id": f"DEMO_S2_{current.strftime('%Y%m%d')}",
                "name": f"S2A_MSIL2A_{current.strftime('%Y%m%d')}T000000",
                "date": current.strftime("%Y-%m-%d"),
                "cloud_cover": round(5 + idx * 3.5, 1),
                "online": True,
                "size_bytes": 800_000_000,
            })
            # Advance by ~15 days
            next_day = current.day + 15
            if next_day > 28:
                next_month = current.month + 1
                next_year = current.year
                if next_month > 12:
                    next_month = 1
                    next_year += 1
                current = current.replace(year=next_year, month=next_month, day=1)
            else:
                current = current.replace(day=next_day)
            idx += 1

        logger.info(f"[Copernicus] Demo mode: generated {len(demo_products)} synthetic products")
        return demo_products

    def _create_demo_file(self, output_path: str) -> str:
        """Create a small demo file for testing."""
        os.makedirs(os.path.dirname(output_path) or ".", exist_ok=True)
        with open(output_path, "wb") as f:
            f.write(b"DEMO_SENTINEL2_DATA")
        return output_path


copernicus_client = CopernicusClient()
