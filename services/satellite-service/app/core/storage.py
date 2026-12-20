"""
Google Drive upload module.
Strictly Drive-only: there is NO silent local fallback on Drive failure.
When the Drive auth becomes invalid the upload raises a `DriveUnavailable`
exception so the caller (satellite.py download endpoint) returns a clear
HTTP error to the user instead of pretending the upload succeeded locally.

Modes (DRIVE_STORAGE_MODE env var):
  - "oauth"             (default; personal Google Drive, OAuth user consent)
  - "service_account"   (uses google_drive.json; requires Folder shared with SA email)
"""
import os
import json
import logging
import threading
import time
from datetime import datetime, timezone
from typing import Optional
from http.server import HTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs

from googleapiclient.errors import HttpError

logger = logging.getLogger(__name__)


_VALID_MODES = {"oauth", "service_account"}


class DriveUnavailable(RuntimeError):
    """Raised when Drive auth/upload is not possible. Caller should fail loudly."""


def _drive_mode() -> str:
    m = os.getenv("DRIVE_STORAGE_MODE", "oauth").strip().lower()
    if m not in _VALID_MODES:
        print(
            f"[DriveUploader] DRIVE_STORAGE_MODE={m!r} not recognized. "
            f"Valid: {sorted(_VALID_MODES)}. Defaulting to 'oauth'. "
            "NOTE: there is NO local fallback — Drive must succeed or the upload fails."
        )
        return "oauth"
    return m


def _quarantine_token(token_path: str) -> None:
    """Move the broken token aside so the next start doesn't keep looping on it."""
    try:
        invalid_path = f"{token_path}.{int(time.time())}.invalid"
        os.rename(token_path, invalid_path)
        print(f"[DriveUploader] Quarantined broken token to: {invalid_path}")
    except OSError as e:
        print(f"[DriveUploader] Could not rename broken token: {e}")


def drive_health() -> dict:
    """Diagnostic snapshot for the /drive/health endpoint."""
    info: dict = {
        "requested_mode": _drive_mode(),
        "actual_mode": drive_uploader.mode_name if "drive_uploader" in globals() else "not_initialized",
        "healthy": False,
        "oauth_file": None,
        "token_file": None,
        "service_account_file": None,
        "folder_id_configured": bool(os.getenv("GOOGLE_DRIVE_FOLDER_ID", "").strip()),
        "fix_hint": None,
        "token_age_days": None,
    }

    oauth_path = os.getenv("GOOGLE_OAUTH_CREDENTIALS", "credentials/google_oauth.json")
    token_path = os.getenv("GOOGLE_OAUTH_TOKEN", "credentials/google_token.json")
    sa_path = os.getenv("GOOGLE_DRIVE_CREDENTIALS", "")

    if "drive_uploader" in globals():
        info["actual_mode"] = drive_uploader.mode_name
        info["healthy"] = drive_uploader.is_ready()
        info["last_error"] = drive_uploader.last_error

    if os.path.exists(oauth_path):
        info["oauth_file"] = {
            "path": oauth_path,
            "size_bytes": os.path.getsize(oauth_path),
            "modified": datetime.fromtimestamp(
                os.path.getmtime(oauth_path), tz=timezone.utc
            ).isoformat(),
        }

    if os.path.exists(token_path):
        mtime = os.path.getmtime(token_path)
        info["token_file"] = {
            "path": token_path,
            "size_bytes": os.path.getsize(token_path),
            "modified": datetime.fromtimestamp(mtime, tz=timezone.utc).isoformat(),
            "age_days": round((time.time() - mtime) / 86400, 1),
        }
        info["token_age_days"] = info["token_file"]["age_days"]

    if sa_path and os.path.exists(sa_path):
        info["service_account_file"] = {
            "path": sa_path,
            "size_bytes": os.path.getsize(sa_path),
        }

    if not info["healthy"]:
        info["fix_hint"] = (
            "Drive is UNAVAILABLE and there is NO local fallback — uploads will fail. "
            "Run `python google_drive_reauth.py` from services/satellite-service/ to "
            "re-authenticate, then `docker compose restart satellite-service`."
        )

    return info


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
        self._use_oauth = False
        self.mode_name = "not_initialized"
        self.last_error: Optional[str] = None

        requested = _drive_mode()

        if requested == "service_account":
            sa_path = os.getenv("GOOGLE_DRIVE_CREDENTIALS", "")
            if sa_path and os.path.exists(sa_path):
                if self._init_service_account(sa_path):
                    return
            self.last_error = "service-account init failed"
            print(
                "[DriveUploader] Service account not configured / failed to init. "
                "Drive is REQUIRED — uploads will raise DriveUnavailable."
            )
            return

        oauth_path = os.getenv("GOOGLE_OAUTH_CREDENTIALS", "credentials/google_oauth.json")
        token_path = os.getenv("GOOGLE_OAUTH_TOKEN", "credentials/google_token.json")

        if not os.path.exists(oauth_path):
            self.last_error = f"OAuth client JSON missing at {oauth_path}"
            print(
                f"[DriveUploader] OAuth client JSON NOT FOUND at {oauth_path}. "
                "Drive is the only storage target. Run `python google_drive_reauth.py` "
                "to bootstrap credentials."
            )
            return

        if not os.path.exists(token_path):
            self.last_error = f"OAuth token missing at {token_path}"
            print(
                f"[DriveUploader] No saved OAuth token at {token_path}. "
                "Drive is the only storage target. Run `python google_drive_reauth.py`."
            )
            return

        self._init_oauth(oauth_path, token_path)

    def is_ready(self) -> bool:
        return self.service is not None and self.mode_name in (
            "google_drive_oauth",
            "google_drive_service_account",
        )

    def _init_oauth(self, oauth_path: str, token_path: str) -> None:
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
                token_uri=token_data.get("token_uri") or "https://oauth2.googleapis.com/token",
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
                    msg = str(re_err)
                    self.last_error = f"OAuth RefreshError: {msg}"
                    print(
                        f"[DriveUploader] OAuth refresh failed: {msg}\n"
                        "  → Drive is REQUIRED. Run `python google_drive_reauth.py` to obtain a new token."
                    )
                    _quarantine_token(token_path)
                    return
                except Exception as re_err:
                    err_str = str(re_err)
                    if "invalid_grant" in err_str:
                        self.last_error = f"OAuth invalid_grant: {err_str}"
                        print(
                            f"[DriveUploader] OAuth refresh returned invalid_grant: {err_str}\n"
                            "  → Drive is REQUIRED. Run `python google_drive_reauth.py`."
                        )
                        _quarantine_token(token_path)
                        return
                    raise

            try:
                about = (
                    build("drive", "v3", credentials=creds)
                    .about()
                    .get(fields="user(emailAddress,permissionId,displayName)")
                    .execute()
                )
                user = (about.get("user") or {}).get("emailAddress", "unknown")
                print(f"[DriveUploader] OAuth2 authenticated as {user}")
            except Exception as ping_err:
                err_str = str(ping_err)
                self.last_error = f"Drive ping: {err_str}"
                if "invalid_grant" in err_str or "401" in err_str:
                    print(
                        f"[DriveUploader] Drive rejected the token ({err_str}). "
                        "Run `python google_drive_reauth.py` to re-authenticate."
                    )
                    _quarantine_token(token_path)
                    return
                print(
                    f"[DriveUploader] Drive ping warning (will retry on upload): {ping_err}"
                )

            self.service = build("drive", "v3", credentials=creds)
            self._use_oauth = True
            self.mode_name = "google_drive_oauth"
        except Exception as e:
            self.last_error = f"OAuth init crashed: {e}"
            print(
                f"[DriveUploader] OAuth init crashed: {e}. "
                "Drive is REQUIRED — uploads will raise DriveUnavailable."
            )

    def _init_service_account(self, sa_path: str) -> bool:
        try:
            from google.oauth2 import service_account
            from googleapiclient.discovery import build

            creds = service_account.Credentials.from_service_account_file(
                sa_path,
                scopes=["https://www.googleapis.com/auth/drive.file"],
            )
            self.service = build("drive", "v3", credentials=creds)
            self._use_oauth = False
            self.mode_name = "google_drive_service_account"
            try:
                with open(sa_path) as f:
                    sa_data = json.load(f)
                sa_email = sa_data.get("client_email", "unknown")
                print(
                    f"[DriveUploader] Service account loaded as {sa_email}. "
                    "Note: this works only if GOOGLE_DRIVE_FOLDER_ID is a Shared Drive "
                    "OR the folder is shared with the service account email."
                )
            except Exception:
                pass
            return True
        except Exception as e:
            self.last_error = f"Service-account init crashed: {e}"
            print(
                f"[DriveUploader] Service account init crashed: {e}. "
                "Drive is REQUIRED — uploads will raise DriveUnavailable."
            )
            return False

    def _find_existing_file(self, file_name: str, folder_id: str) -> Optional[dict]:
        try:
            query = f"name='{file_name}' and '{folder_id}' in parents and trashed=false"
            results = self.service.files().list(q=query, fields="files(id, webViewLink, size)", pageSize=1).execute()
            files = results.get("files", [])
            if files:
                return files[0]
        except Exception as e:
            err_str = str(e)
            self.last_error = err_str
            if "invalid_grant" in err_str or "401" in err_str:
                print(
                    f"[DriveUploader] Drive 'files.list' rejected the token ({err_str}). "
                    "Run `python google_drive_reauth.py`."
                )
                token_path = os.getenv("GOOGLE_OAUTH_TOKEN", "credentials/google_token.json")
                if os.path.exists(token_path):
                    _quarantine_token(token_path)
                self.service = None
                self.mode_name = "auth_failed"
                raise DriveUnavailable(
                    "Drive auth invalid. Run google_drive_reauth.py then restart."
                ) from e
        return None

    async def upload_file(self, local_path: str, remote_name: str, metadata: Optional[dict] = None) -> dict:
        if not self.is_ready():
            raise DriveUnavailable(
                f"Google Drive is not authenticated (mode={self.mode_name}, "
                f"error={self.last_error}). Re-authenticate via "
                "`python google_drive_reauth.py` then restart the service."
            )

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

            try:
                self.service.permissions().create(
                    fileId=file["id"],
                    body={"type": "anyone", "role": "reader"},
                ).execute()
            except Exception as perm_err:
                print(f"[DriveUploader] (non-fatal) permission set failed: {perm_err}")

            if os.path.exists(local_path):
                os.remove(local_path)

            return {
                "drive_id": file["id"],
                "url": file.get("webViewLink", f"https://drive.google.com/file/d/{file['id']}"),
                "size_bytes": file.get("size", 0),
                "storage": "google_drive",
            }
        except DriveUnavailable:
            raise
        except Exception as e:
            err_str = str(e)
            self.last_error = err_str
            if "invalid_grant" in err_str or "401" in err_str:
                print(
                    f"[DriveUploader] Drive rejected the token mid-upload ({err_str}). "
                    "Re-authenticating requires `python google_drive_reauth.py` then restart."
                )
                token_path = os.getenv("GOOGLE_OAUTH_TOKEN", "credentials/google_token.json")
                if os.path.exists(token_path):
                    _quarantine_token(token_path)
                self.service = None
                self.mode_name = "auth_failed"
            elif "storageQuotaExceeded" in err_str:
                print("[DriveUploader] Drive storage quota exceeded. Free space or switch accounts.")
            elif "notFound" in err_str or "404" in err_str:
                print(
                    f"[DriveUploader] Drive folder inaccessible: {err_str}. "
                    "Check GOOGLE_DRIVE_FOLDER_ID and sharing settings."
                )
            else:
                print(f"[DriveUploader] Google Drive upload failed: {err_str}")
            raise DriveUnavailable(
                f"Drive upload failed: {err_str}. Re-authenticate via "
                "`python google_drive_reauth.py` then restart. "
                "(no local fallback — by design)."
            ) from e

    async def upload_bytes(self, data: bytes, remote_name: str, metadata: Optional[dict] = None) -> dict:
        scratch_dir = "/tmp/geowatch_scratch"
        os.makedirs(scratch_dir, exist_ok=True)
        scratch_path = os.path.join(scratch_dir, f"__scratch__{remote_name}")
        with open(scratch_path, "wb") as f:
            f.write(data)
        try:
            return await self.upload_file(scratch_path, remote_name, metadata)
        finally:
            try:
                os.remove(scratch_path)
            except OSError:
                pass

    def delete_file(self, file_id: str, expected_name: Optional[str] = None) -> dict:
        """
        Permanently delete a Drive file by file_id. Idempotent.

        Returns:
          {"deleted": True, "file_id": file_id, "already_gone": bool, "verified_name": str | None}

        Raises DriveUnavailable on auth errors so callers can surface a 503.
        """
        if not self.is_ready():
            raise DriveUnavailable(
                f"Drive is not ready (mode={self.mode_name}). Re-authenticate first."
            )
        try:
            self.service.files().delete(fileId=file_id).execute()
            logger.info(f"[DriveUploader] Deleted file_id={file_id}"
                        + (f" (name≈{expected_name!r})" if expected_name else ""))
            return {"deleted": True, "file_id": file_id, "already_gone": False, "verified_name": expected_name}
        except HttpError as http_err:
            status = getattr(http_err, "resp", None)
            code = getattr(status, "status", None) if status else None
            if code == 404:
                logger.info(f"[DriveUploader] File already gone: file_id={file_id}")
                return {"deleted": True, "file_id": file_id, "already_gone": True, "verified_name": expected_name}
            err_str = str(http_err)
            if "invalid_grant" in err_str or code == 401:
                logger.error(f"[DriveUploader] Delete failed (auth): {err_str}")
                token_path = os.getenv("GOOGLE_OAUTH_TOKEN", "credentials/google_token.json")
                if os.path.exists(token_path):
                    _quarantine_token(token_path)
                self.service = None
                self.mode_name = "auth_failed"
                raise DriveUnavailable(
                    f"Drive auth invalid during delete: {err_str}"
                ) from http_err
            if "storageQuotaExceeded" in err_str:
                logger.warning("[DriveUploader] Delete failed - storage quota. Keeping file.")
                raise DriveUnavailable(
                    f"Drive storage quota blocked delete: {err_str}"
                ) from http_err
            logger.error(f"[DriveUploader] Drive delete failed: {http_err}")
            raise DriveUnavailable(f"Drive delete failed: {http_err}") from http_err
        except Exception as e:
            logger.error(f"[DriveUploader] Drive delete crashed: {e}")
            raise DriveUnavailable(f"Drive delete crashed: {e}") from e

    def get_file_size(self, file_id: str) -> Optional[int]:
        """Return the size in bytes of a Drive file, or None on failure."""
        if not self.is_ready():
            return None
        try:
            meta = self.service.files().get(fileId=file_id, fields="size,name").execute()
            size = meta.get("size")
            return int(size) if size else None
        except Exception:
            return None

    async def list_files(self, max_results: int = 20) -> list:
        if not self.is_ready():
            raise DriveUnavailable(
                f"Drive is not ready (mode={self.mode_name}). Re-authenticate first."
            )
        try:
            folder_id = os.getenv("GOOGLE_DRIVE_FOLDER_ID", "root")
            results = self.service.files().list(
                q=f"'{folder_id}' in parents",
                pageSize=max_results,
                fields="files(id, name, size, createdTime)",
            ).execute()
            return results.get("files", [])
        except Exception as e:
            self.last_error = str(e)
            raise DriveUnavailable(f"Drive list failed: {e}") from e


drive_uploader = DriveUploader()
