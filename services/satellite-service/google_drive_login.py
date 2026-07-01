"""
Google Drive OAuth2 Login - Simple version
Uses run_local_server for automatic callback handling.
"""
import os
import sys
import json
from google_auth_oauthlib.flow import InstalledAppFlow

SCOPES = ["https://www.googleapis.com/auth/drive.file"]
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
OAUTH_FILE = os.path.join(BASE_DIR, "credentials", "google_oauth.json")
TOKEN_FILE = os.path.join(BASE_DIR, "credentials", "google_token.json")


def main():
    if not os.path.exists(OAUTH_FILE):
        print(f"ERROR: {OAUTH_FILE} not found!")
        sys.exit(1)

    flow = InstalledAppFlow.from_client_secrets_file(OAUTH_FILE, SCOPES)

    print("=" * 60)
    print("Starting local server on port 8090...")
    print("Browser will open for Google login.")
    print("Login as: demros2112@gmail.com")
    print("=" * 60)

    creds = flow.run_local_server(
        port=8090,
        prompt="consent",
        access_type="offline",
    )

    token_data = {
        "token": creds.token,
        "refresh_token": creds.refresh_token,
        "token_uri": creds.token_uri,
        "client_id": creds.client_id,
        "client_secret": creds.client_secret,
    }

    os.makedirs(os.path.dirname(TOKEN_FILE), exist_ok=True)
    with open(TOKEN_FILE, "w") as f:
        json.dump(token_data, f, indent=2)

    print()
    print("=" * 60)
    print("SUCCESS! Token saved!")
    print(f"File: {TOKEN_FILE}")
    print(f"Access token:  {creds.token[:30]}...")
    print(f"Refresh token: {creds.refresh_token[:30]}...")
    print("=" * 60)


if __name__ == "__main__":
    main()
