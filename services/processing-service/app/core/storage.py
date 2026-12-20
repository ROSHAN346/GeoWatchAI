"""
Google Drive upload for processing-service tiles.
Reuses the same OAuth2 flow as satellite-service.
Drive-only: there is NO local fallback. Tile uploads raise DriveUnavailable
on failure and the caller (processing.py) returns HTTP 503 to the user.
"""
import os
import json
import time
from typing import Optional

from app.core import config

from googleapiclient.errors import HttpError


class DriveUnavailable(RuntimeError):
    """Raised when Drive auth/upload fails. No silent local fallback."""


def _quarantine_token(token_path: str) -> None:
    try:
        invalid_path = f"{token_path}.{int(time.time())}.invalid"
        os.rename(token_path, invalid_path)
        print(f"[TileUploader] Quarantined broken refresh token to: {invalid_path}")
    except OSError as e:
        print(f"[TileUploader] Could not rename broken token: {e}")


class TileUploader:
    def __init__(self):
        self.service = None
        self.mode_name = "not_initialized"
        self.last_error: Optional[str] = None
        self._init_drive()

    def is_ready(self) -> bool:
        return self.service is not None and self.mode_name in (
            "google_drive_oauth",
            "google_drive_service_account",
        )

    def _init_drive(self):
        oauth_path = config.GOOGLE_OAUTH_CREDENTIALS
        token_path = config.GOOGLE_OAUTH_TOKEN

        if not os.path.exists(oauth_path):
            self.last_error = f"OAuth client JSON missing at {oauth_path}"
            print(
                f"[TileUploader] OAuth client JSON missing at {oauth_path}. "
                "Drive is REQUIRED — tile uploads will raise DriveUnavailable."
            )
            return

        if not os.path.exists(token_path):
            self.last_error = f"OAuth token missing at {token_path}"
            print(
                f"[TileUploader] OAuth token missing at {token_path}. "
                "Drive is REQUIRED — tile uploads will raise DriveUnavailable."
            )
            return

        try:
            from google.oauth2.credentials import Credentials
            from google.auth.transport.requests import Request
            from google.auth.exceptions import RefreshError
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

            if not creds.valid:
                try:
                    creds.refresh(Request())
                    token_data["access_token"] = creds.token
                    if getattr(creds, "expiry", None):
                        token_data["expiry"] = creds.expiry.isoformat()
                    with open(token_path, "w") as f:
                        json.dump(token_data, f, indent=2)
                except RefreshError as re_err:
                    self.last_error = f"RefreshError: {re_err}"
                    print(
                        f"[TileUploader] OAuth refresh failed: {re_err}\n"
                        "  → Drive is REQUIRED. Run satellite-service google_drive_reauth.py."
                    )
                    _quarantine_token(token_path)
                    return
                except Exception as re_err:
                    if "invalid_grant" in str(re_err):
                        self.last_error = f"invalid_grant: {re_err}"
                        print(
                            f"[TileUploader] invalid_grant: {re_err}\n"
                            "  → Drive is REQUIRED. Run satellite-service google_drive_reauth.py."
                        )
                        _quarantine_token(token_path)
                        return
                    raise

            try:
                (
                    build("drive", "v3", credentials=creds)
                    .about()
                    .get(fields="user(emailAddress,displayName)")
                    .execute()
                )
            except Exception as ping_err:
                err_str = str(ping_err)
                self.last_error = err_str
                if "invalid_grant" in err_str or "401" in err_str:
                    print(
                        f"[TileUploader] Drive rejected the token ({err_str}). "
                        "Re-authenticate via satellite-service google_drive_reauth.py."
                    )
                    _quarantine_token(token_path)
                    return
                print(f"[TileUploader] Drive ping warning (will retry on upload): {ping_err}")

            self.service = build("drive", "v3", credentials=creds)
            self.mode_name = "google_drive_oauth"
            print("[TileUploader] Google Drive authenticated")
        except Exception as e:
            self.last_error = str(e)
            print(
                f"[TileUploader] Drive init failed: {e}. "
                "Drive is REQUIRED — tile uploads will raise DriveUnavailable."
            )

    def _find_existing_file(self, file_name: str, folder_id: str) -> Optional[dict]:
        try:
            query = f"name='{file_name}' and '{folder_id}' in parents and trashed=false"
            results = self.service.files().list(q=query, fields="files(id, webViewLink)", pageSize=1).execute()
            files = results.get("files", [])
            if files:
                return files[0]
        except Exception as e:
            err_str = str(e)
            self.last_error = err_str
            if "invalid_grant" in err_str or "401" in err_str:
                print(f"[TileUploader] Drive rejected the token during file list ({err_str}).")
                token_path = config.GOOGLE_OAUTH_TOKEN
                if os.path.exists(token_path):
                    _quarantine_token(token_path)
                self.service = None
                self.mode_name = "auth_failed"
                raise DriveUnavailable(
                    "Drive auth invalid. Run satellite-service google_drive_reauth.py then restart."
                ) from e
        return None

    async def upload_tile(self, local_path: str, remote_name: str) -> dict:
        if not self.is_ready():
            raise DriveUnavailable(
                f"Google Drive is not authenticated for tile upload "
                f"(mode={self.mode_name}, error={self.last_error}). "
                "Re-authenticate via satellite-service google_drive_reauth.py then restart."
            )

        try:
            folder_id = config.GOOGLE_DRIVE_FOLDER_ID or "root"
            file_name = f"tiles/{remote_name}"

            existing = self._find_existing_file(file_name, folder_id)
            if existing:
                print(f"[TileUploader] File already exists on Drive: {file_name}")
                if os.path.exists(local_path):
                    os.remove(local_path)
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

            try:
                self.service.permissions().create(
                    fileId=file["id"],
                    body={"type": "anyone", "role": "reader"},
                ).execute()
            except Exception as perm_err:
                print(f"[TileUploader] (non-fatal) permission set failed: {perm_err}")

            if os.path.exists(local_path):
                os.remove(local_path)

            return {
                "url": file.get("webViewLink", f"https://drive.google.com/file/d/{file['id']}"),
                "storage": "google_drive",
                "drive_id": file["id"],
            }
        except DriveUnavailable:
            raise
        except Exception as e:
            err_str = str(e)
            self.last_error = err_str
            if "invalid_grant" in err_str or "401" in err_str:
                print(
                    f"[TileUploader] Drive rejected token mid-upload ({err_str}). "
                    "Re-authenticate via satellite-service google_drive_reauth.py then restart."
                )
                token_path = config.GOOGLE_OAUTH_TOKEN
                if os.path.exists(token_path):
                    _quarantine_token(token_path)
                self.service = None
                self.mode_name = "auth_failed"
            elif "storageQuotaExceeded" in err_str:
                print("[TileUploader] Drive storage quota exceeded.")
            else:
                print(f"[TileUploader] Drive upload failed: {err_str}")
            raise DriveUnavailable(
                f"Tile upload to Drive failed: {err_str}. "
                "Re-authenticate via satellite-service google_drive_reauth.py then restart. "
                "(no local fallback — by design)."
            ) from e

    def download_file(self, file_id: str, local_path: str):
        if not self.is_ready():
            raise DriveUnavailable(
                f"Google Drive is not authenticated for download "
                f"(mode={self.mode_name}). Re-authenticate first."
            )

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
            err_str = str(e)
            self.last_error = err_str
            if "invalid_grant" in err_str or "401" in err_str:
                raise DriveUnavailable(
                    f"Drive auth invalid during download: {err_str}"
                ) from e
            raise

    def delete_file_by_id(self, file_id: str, expected_name: Optional[str] = None) -> dict:
        """
        Delete a Drive file by id. Used by the /process/indices cleanup hook to free
        Drive storage once NDVI/NDWI/NDBI arrays are persisted to Neon.
        Idempotent — 404s are reported as already_gone=true.
        """
        if not self.is_ready():
            raise DriveUnavailable(
                f"Drive is not ready for delete (mode={self.mode_name}). Re-auth first."
            )
        try:
            self.service.files().delete(fileId=file_id).execute()
            print(
                f"[TileUploader] Deleted file_id={file_id}"
                + (f" (expected name ~= {expected_name!r})" if expected_name else "")
            )
            return {"deleted": True, "file_id": file_id, "already_gone": False, "verified_name": expected_name}
        except HttpError as http_err:
            status = getattr(http_err, "resp", None)
            code = getattr(status, "status", None) if status else None
            err_str = str(http_err)
            self.last_error = err_str
            if code == 404:
                print(f"[TileUploader] File already gone: file_id={file_id}")
                return {"deleted": True, "file_id": file_id, "already_gone": True, "verified_name": expected_name}
            if "invalid_grant" in err_str or code == 401:
                print(f"[TileUploader] Delete failed (auth): {err_str}")
                token_path = config.GOOGLE_OAUTH_TOKEN
                if os.path.exists(token_path):
                    _quarantine_token(token_path)
                self.service = None
                self.mode_name = "auth_failed"
                raise DriveUnavailable(f"Drive auth invalid during delete: {err_str}") from http_err
            if "storageQuotaExceeded" in err_str:
                print("[TileUploader] Delete failed — Drive storage quota. Keeping file.")
                raise DriveUnavailable(f"Drive storage quota blocked delete: {err_str}") from http_err
            print(f"[TileUploader] Drive delete failed: {http_err}")
            raise DriveUnavailable(f"Drive delete failed: {http_err}") from http_err
        except Exception as e:
            self.last_error = str(e)
            print(f"[TileUploader] Drive delete crashed: {e}")
            raise DriveUnavailable(f"Drive delete crashed: {e}") from e


tile_uploader = TileUploader()
