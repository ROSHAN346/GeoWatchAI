"""
Google Drive OAuth2 Re-auth — Manual flow.

Use this script when the in-container `refresh_token` has been revoked or
expired. It does NOT require a local webserver — you paste the auth code
yourself after granting access in your browser.

Usage from a developer shell (where Python + the credentials are local):

    cd services/satellite-service
    python google_drive_reauth.py

The script will:
  1. Generate a Google OAuth consent URL.
  2. Print it. Open it in your browser.
  3. After approving, Google redirects you to http://localhost/?code=...&scope=...
  4. Paste the FULL redirect URL here, or just the `code` query parameter.
  5. The script exchanges the code for tokens, writes google_token.json,
     and validates it against the Drive API about endpoint.

After this completes successfully:
  - Run: `docker compose restart satellite-service processing-service`
  - Then call: `curl http://localhost:3001/satellite/drive/health` for status

If you are already inside the satellite-service container, the in-container
endpoints `/satellite/drive/reauth/start` + `/satellite/drive/reauth/complete`
do the same thing without leaving the container.
"""
import json
import os
import sys

from google_auth_oauthlib.flow import Flow

SCOPES = ["https://www.googleapis.com/auth/drive.file"]
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
OAUTH_FILE = os.path.join(BASE_DIR, "credentials", "google_oauth.json")
TOKEN_FILE = os.path.join(BASE_DIR, "credentials", "google_token.json")


def main():
    if not os.path.exists(OAUTH_FILE):
        print(f"ERROR: {OAUTH_FILE} not found.")
        print("  Download a Desktop-app OAuth client from Google Cloud Console and")
        print(f"  save it as {OAUTH_FILE} BEFORE running this script.")
        sys.exit(1)

    flow = Flow.from_client_secrets_file(
        OAUTH_FILE,
        scopes=SCOPES,
        redirect_uri="http://localhost",
    )

    auth_url, _ = flow.authorization_url(
        access_type="offline",
        include_granted_scopes="true",
        prompt="consent",
    )

    print("=" * 70)
    print("STEP 1 — open this URL in any browser and approve the permission:")
    print("=" * 70)
    print(auth_url)
    print()
    print("=" * 70)
    print("STEP 2 — after approving, your browser will land on a page showing")
    print("         a URL like:")
    print("  http://localhost/?code=4/0AeaYSHB-…XyZ&scope=https://…")
    print()
    print("Paste the ENTIRE redirect URL (or just the value after `code=`) below.")
    print("=" * 70)

    raw = input("Paste redirect URL or code: ").strip()
    if not raw:
        print("ABORT: no code provided.")
        sys.exit(2)
    if "code=" in raw:
        try:
            code = raw.split("code=", 1)[1].split("&", 1)[0]
        except Exception:
            code = raw
    else:
        code = raw

    print(f"\nExchanging code (first 12 chars): {code[:12]}…")
    try:
        flow.fetch_token(code=code)
    except Exception as e:
        print(f"ERROR fetching token: {e}")
        print("Make sure you pasted the FULL value from the `code=` parameter.")
        sys.exit(3)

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

    os.makedirs(os.path.dirname(TOKEN_FILE), exist_ok=True)
    with open(TOKEN_FILE, "w") as f:
        json.dump(token_data, f, indent=2)
    os.chmod(TOKEN_FILE, 0o600)

    print()
    print("=" * 70)
    print(f"SUCCESS — wrote {TOKEN_FILE}")
    print(f"  access_token  (first 30): {creds.token[:30]}…")
    print(f"  refresh_token (first 30): {(creds.refresh_token or '')[:30]}…")
    print()
    print("Validate it (should print 'Authenticated as …'):")
    print("=" * 70)

    try:
        from googleapiclient.discovery import build

        service = build("drive", "v3", credentials=creds)
        about = service.about().get(fields="user(displayEmail,permissionId)").execute()
        user = (about.get("user") or {}).get("displayEmail", "unknown")
        print(f"Authenticated as {user} ✓")
    except Exception as e:
        print(f"Drive API ping FAILED: {e}")
        print("  → the token WAS saved but Drive rejected it (scope, account, or")
        print("    folder-sharing issue). Debug separately.")
        sys.exit(4)

    print()
    print("=" * 70)
    print("Next step — restart the affected containers so they load the token:")
    print("  docker compose restart satellite-service processing-service")
    print("=" * 70)


if __name__ == "__main__":
    main()
