"""
Google Drive upload module.
Supports two auth methods:
  1. Service Account (requires Shared Drive)
  2. OAuth2 login (personal Google Drive, one-time browser login)
Falls back to local storage when neither is configured.
"""
import os
import json
import shutil
import threading
from typing import Optional
from http.server import HTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs


class OAuthCallbackHandler(BaseHTTPRequestHandler):
    auth_code = None

    def do_GET(self):
        query = parse_qs(urlparse(self.path).query)
        if "code" in query:
            OAuthCallbackHandler.auth_code = query["code"][0]
            self.send_response(200)
            self.send_header("Content-Type", "text/html")
            self.end_headers()
            self.wfile.write(b"<h1>Login successful!</h1><p>You can close this tab.</p>")
        else:
            self.send_response(400)
            self.end_headers()
            self.wfile.write(b"Missing authorization code")

    def log_message(self, format, *args):
        pass


class DriveUploader:
    def __init__(self):
        self.service = None
        self.local_fallback = os.getenv("LOCAL_STORAGE_PATH", "./storage/uploads")
        self._use_oauth = False
        self.demo_mode = False

        # Try OAuth2 first (personal Google Drive)
        oauth_path = os.getenv("GOOGLE_OAUTH_CREDENTIALS", "credentials/google_oauth.json")
        token_path = os.getenv("GOOGLE_OAUTH_TOKEN", "credentials/google_token.json")

        if os.path.exists(oauth_path) and os.path.exists(token_path):
            self._init_oauth(oauth_path, token_path)
        elif os.path.exists(oauth_path):
            self.demo_mode = True
            print("[DriveUploader] OAuth credentials found but no token. Run 'python -m app.core.drive_login' to authenticate.")
        else:
            # Try service account fallback
            sa_path = os.getenv("GOOGLE_DRIVE_CREDENTIALS", "")
            folder_id = os.getenv("GOOGLE_DRIVE_FOLDER_ID", "")
            if sa_path and folder_id and os.path.exists(sa_path):
                self._init_service_account(sa_path)
            else:
                self.demo_mode = True
                print("[DriveUploader] No Google Drive credentials configured. Using local storage.")

    def _init_oauth(self, oauth_path: str, token_path: str):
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
            self._use_oauth = True
            self.demo_mode = False
            print(f"[DriveUploader] OAuth2 authenticated - personal Google Drive active")
        except Exception as e:
            print(f"[DriveUploader] OAuth init failed: {e}. Using local fallback.")
            self.demo_mode = True

    def _init_service_account(self, sa_path: str):
        try:
            from google.oauth2 import service_account
            from googleapiclient.discovery import build

            creds = service_account.Credentials.from_service_account_file(
                sa_path,
                scopes=["https://www.googleapis.com/auth/drive.file"],
            )
            self.service = build("drive", "v3", credentials=creds)
            self._use_oauth = False
            self.demo_mode = False
            print("[DriveUploader] Service account loaded (may need Shared Drive)")
        except Exception as e:
            print(f"[DriveUploader] Service account init failed: {e}. Using local fallback.")
            self.demo_mode = True

    def _find_existing_file(self, file_name: str, folder_id: str) -> Optional[dict]:
        try:
            query = f"name='{file_name}' and '{folder_id}' in parents and trashed=false"
            results = self.service.files().list(q=query, fields="files(id, webViewLink, size)", pageSize=1).execute()
            files = results.get("files", [])
            if files:
                return files[0]
        except Exception:
            pass
        return None

    async def upload_file(self, local_path: str, remote_name: str, metadata: Optional[dict] = None) -> dict:
        if self.demo_mode or not self.service:
            return self._local_upload(local_path, remote_name)

        try:
            folder_id = os.getenv("GOOGLE_DRIVE_FOLDER_ID", "root")

            existing = self._find_existing_file(remote_name, folder_id)
            if existing:
                print(f"[DriveUploader] File already exists on Drive: {remote_name}")
                return {
                    "drive_id": existing["id"],
                    "url": existing.get("webViewLink", f"https://drive.google.com/file/d/{existing['id']}"),
                    "size_bytes": existing.get("size", 0),
                    "storage": "google_drive",
                }

            file_metadata = {
                "name": remote_name,
                "parents": [folder_id],
            }

            from googleapiclient.http import MediaFileUpload
            media = MediaFileUpload(local_path, resumable=True)

            file = self.service.files().create(
                body=file_metadata,
                media_body=media,
                fields="id, webViewLink, size",
            ).execute()

            self.service.permissions().create(
                fileId=file["id"],
                body={"type": "anyone", "role": "reader"},
            ).execute()

            return {
                "drive_id": file["id"],
                "url": file.get("webViewLink", f"https://drive.google.com/file/d/{file['id']}"),
                "size_bytes": file.get("size", 0),
                "storage": "google_drive",
            }
        except Exception as e:
            err_str = str(e)
            if "storageQuotaExceeded" in err_str:
                print("[DriveUploader] Upload failed - storage quota exceeded. Using local storage.")
            else:
                print(f"[DriveUploader] Google Drive upload failed: {e}. Using local fallback.")
            return self._local_upload(local_path, remote_name)

    async def upload_bytes(self, data: bytes, remote_name: str, metadata: Optional[dict] = None) -> dict:
        os.makedirs(self.local_fallback, exist_ok=True)
        local_path = os.path.join(self.local_fallback, remote_name)
        with open(local_path, "wb") as f:
            f.write(data)
        return await self.upload_file(local_path, remote_name, metadata)

    def _local_upload(self, local_path: str, remote_name: str) -> dict:
        dest_dir = os.path.join(self.local_fallback, "archive")
        os.makedirs(dest_dir, exist_ok=True)
        dest_path = os.path.join(dest_dir, remote_name)
        os.makedirs(os.path.dirname(dest_path), exist_ok=True)

        if os.path.exists(local_path) and local_path != dest_path:
            shutil.copy2(local_path, dest_path)

        return {
            "drive_id": f"local_{remote_name}",
            "url": f"file:///{os.path.abspath(dest_path)}",
            "size_bytes": os.path.getsize(dest_path) if os.path.exists(dest_path) else 0,
            "storage": "local",
        }

    async def list_files(self, max_results: int = 20) -> list:
        if self.demo_mode or not self.service:
            return []

        try:
            folder_id = os.getenv("GOOGLE_DRIVE_FOLDER_ID", "root")
            results = self.service.files().list(
                q=f"'{folder_id}' in parents",
                pageSize=max_results,
                fields="files(id, name, size, createdTime)",
            ).execute()
            return results.get("files", [])
        except Exception:
            return []


drive_uploader = DriveUploader()
