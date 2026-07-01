"""
Google Drive upload for processing-service tiles.
Reuses the same OAuth2 flow as satellite-service.
"""
import os
import json
import shutil
from typing import Optional

from app.core import config


class TileUploader:
    def __init__(self):
        self.service = None
        self.demo_mode = True
        self.local_fallback = config.TILE_OUTPUT_PATH
        self._init_drive()

    def _init_drive(self):
        oauth_path = config.GOOGLE_OAUTH_CREDENTIALS
        token_path = config.GOOGLE_OAUTH_TOKEN

        if os.path.exists(oauth_path) and os.path.exists(token_path):
            try:
                from google.oauth2.credentials import Credentials
                from google.auth.transport.requests import Request
                from googleapiclient.discovery import build

                with open(token_path) as f:
                    token_data = json.load(f)

                creds = Credentials(
                    token=token_data.get("access_token"),
                    refresh_token=token_data.get("refresh_token"),
                    token_uri="https://oauth2.googleapis.com/token",
                    client_id=token_data.get("client_id"),
                    client_secret=token_data.get("client_secret"),
                )

                if creds.expired or not creds.valid:
                    creds.refresh(Request())
                    token_data["access_token"] = creds.token
                    with open(token_path, "w") as f:
                        json.dump(token_data, f)

                self.service = build("drive", "v3", credentials=creds)
                self.demo_mode = False
                print("[TileUploader] Google Drive authenticated")
            except Exception as e:
                print(f"[TileUploader] Drive init failed: {e}. Using local storage.")
                self.demo_mode = True
        else:
            print("[TileUploader] No Drive credentials. Using local storage.")
            self.demo_mode = True

    def _find_existing_file(self, file_name: str, folder_id: str) -> Optional[dict]:
        try:
            query = f"name='{file_name}' and '{folder_id}' in parents and trashed=false"
            results = self.service.files().list(q=query, fields="files(id, webViewLink)", pageSize=1).execute()
            files = results.get("files", [])
            if files:
                return files[0]
        except Exception:
            pass
        return None

    async def upload_tile(self, local_path: str, remote_name: str) -> dict:
        os.makedirs(self.local_fallback, exist_ok=True)
        dest = os.path.join(self.local_fallback, remote_name)
        os.makedirs(os.path.dirname(dest), exist_ok=True)

        if os.path.exists(local_path) and local_path != dest:
            shutil.copy2(local_path, dest)

        if self.demo_mode or not self.service:
            return {
                "url": f"/process/tiles/{remote_name}",
                "storage": "local",
            }

        try:
            folder_id = config.GOOGLE_DRIVE_FOLDER_ID or "root"
            file_name = f"tiles/{remote_name}"

            existing = self._find_existing_file(file_name, folder_id)
            if existing:
                print(f"[TileUploader] File already exists on Drive: {file_name}")
                return {
                    "url": existing.get("webViewLink", f"https://drive.google.com/file/d/{existing['id']}"),
                    "storage": "google_drive",
                    "drive_id": existing["id"],
                }

            from googleapiclient.http import MediaFileUpload

            file_metadata = {
                "name": file_name,
                "parents": [folder_id],
            }
            media = MediaFileUpload(local_path, resumable=True)
            file = self.service.files().create(
                body=file_metadata,
                media_body=media,
                fields="id, webViewLink",
            ).execute()

            self.service.permissions().create(
                fileId=file["id"],
                body={"type": "anyone", "role": "reader"},
            ).execute()

            return {
                "url": file.get("webViewLink", f"https://drive.google.com/file/d/{file['id']}"),
                "storage": "google_drive",
                "drive_id": file["id"],
            }
        except Exception as e:
            print(f"[TileUploader] Drive upload failed: {e}. Using local.")
            return {
                "url": f"/process/tiles/{remote_name}",
                "storage": "local",
            }

    def download_file(self, file_id: str, local_path: str):
        if self.demo_mode or not self.service:
            raise ValueError("Google Drive is not authenticated or in demo mode")

        try:
            from googleapiclient.http import MediaIoBaseDownload
            import io

            os.makedirs(os.path.dirname(local_path) or ".", exist_ok=True)
            request = self.service.files().get_media(fileId=file_id)
            
            with io.FileIO(local_path, "wb") as fh:
                downloader = MediaIoBaseDownload(fh, request)
                done = False
                while not done:
                    status, done = downloader.next_chunk()
                    print(f"[TileUploader] Download progress: {int(status.progress() * 100)}%")
        except Exception as e:
            print(f"[TileUploader] Failed to download file from Google Drive: {e}")
            raise e


tile_uploader = TileUploader()
