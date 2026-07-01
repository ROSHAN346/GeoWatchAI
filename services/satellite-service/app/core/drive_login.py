"""
One-time Google OAuth2 login script.
Opens browser for Google login, saves token for satellite service.
"""
import os
import json
from http.server import HTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs
import threading
import webbrowser

OAUTH_PATH = os.getenv("GOOGLE_OAUTH_CREDENTIALS", "credentials/google_oauth.json")
TOKEN_PATH = os.getenv("GOOGLE_OAUTH_TOKEN", "credentials/google_token.json")
SCOPES = ["https://www.googleapis.com/auth/drive.file"]
REDIRECT_PORT = 8099
REDIRECT_URI = f"http://localhost:{REDIRECT_PORT}/callback"

auth_code = None
auth_server = None


class CallbackHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        global auth_code
        query = parse_qs(urlparse(self.path).query)
        if "code" in query:
            auth_code = query["code"][0]
            self.send_response(200)
            self.send_header("Content-Type", "text/html")
            self.end_headers()
            self.wfile.write(b"<h1>Login successful!</h1><p>You can close this tab now.</p>")
            threading.Thread(target=lambda: auth_server.shutdown()).start()
        else:
            error = query.get("error", ["unknown"])[0]
            self.send_response(400)
            self.send_header("Content-Type", "text/html")
            self.end_headers()
            self.wfile.write(f"<h1>Login failed</h1><p>{error}</p>".encode())
            threading.Thread(target=lambda: auth_server.shutdown()).start()

    def log_message(self, format, *args):
        pass


def main():
    global auth_code, auth_server

    # Load client credentials
    if not os.path.exists(OAUTH_PATH):
        print(f"ERROR: {OAUTH_PATH} not found!")
        print("Create it with: {\"client_id\": \"...\", \"client_secret\": \"...\"}")
        return

    with open(OAUTH_PATH) as f:
        creds = json.load(f)

    client_id = creds["client_id"]
    client_secret = creds["client_secret"]

    # Build auth URL
    auth_url = (
        "https://accounts.google.com/o/oauth2/auth?"
        f"client_id={client_id}&"
        f"redirect_uri={REDIRECT_URI}&"
        "response_type=code&"
        f"scope={'+'.join(SCOPES)}&"
        "access_type=offline&"
        "prompt=consent"
    )

    print("=" * 50)
    print("Google Drive OAuth2 Login")
    print("=" * 50)
    print()
    print("1. Opening browser for Google login...")
    print(f"2. If browser doesn't open, visit:\n   {auth_url}")
    print()

    # Start callback server
    auth_server = HTTPServer(("localhost", REDIRECT_PORT), CallbackHandler)

    # Open browser
    webbrowser.open(auth_url)

    print("Waiting for login...")
    auth_server.serve_forever()

    if not auth_code:
        print("ERROR: No authorization code received")
        return

    # Exchange code for tokens
    print("Exchanging authorization code for tokens...")
    import urllib.request
    import urllib.parse

    token_data = urllib.parse.urlencode({
        "code": auth_code,
        "client_id": client_id,
        "client_secret": client_secret,
        "redirect_uri": REDIRECT_URI,
        "grant_type": "authorization_code",
    }).encode()

    req = urllib.request.Request(
        "https://oauth2.googleapis.com/token",
        data=token_data,
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )

    try:
        with urllib.request.urlopen(req) as resp:
            tokens = json.loads(resp.read())
    except Exception as e:
        print(f"ERROR: Token exchange failed: {e}")
        return

    # Save token
    token_save = {
        "access_token": tokens["access_token"],
        "refresh_token": tokens.get("refresh_token"),
        "client_id": client_id,
        "client_secret": client_secret,
    }

    os.makedirs(os.path.dirname(TOKEN_PATH) or ".", exist_ok=True)
    with open(TOKEN_PATH, "w") as f:
        json.dump(token_save, f, indent=2)

    print()
    print("=" * 50)
    print(f"LOGIN SUCCESSFUL!")
    print(f"Token saved to: {TOKEN_PATH}")
    print("Restart satellite service to use Google Drive.")
    print("=" * 50)


if __name__ == "__main__":
    main()
