import json, os, urllib.request, urllib.parse
from http.server import HTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs
import threading, webbrowser

OAUTH_PATH = "credentials/google_oauth.json"
TOKEN_PATH = "credentials/google_token.json"
SCOPES = ["https://www.googleapis.com/auth/drive.file"]
PORT = 8099
REDIRECT_URI = f"http://localhost:{PORT}/callback"

auth_code = None
server_ref = None

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        global auth_code
        q = parse_qs(urlparse(self.path).query)
        if "code" in q:
            auth_code = q["code"][0]
            self.send_response(200)
            self.send_header("Content-Type", "text/html")
            self.end_headers()
            self.wfile.write(b"<h1>OK! Close this tab.</h1>")
            threading.Thread(target=lambda: server_ref.shutdown()).start()
        else:
            self.send_response(400)
            self.end_headers()
    def log_message(self, *a): pass

with open(OAUTH_PATH) as f:
    c = json.load(f)

url = (
    f"https://accounts.google.com/o/oauth2/auth?"
    f"client_id={c['client_id']}&"
    f"redirect_uri={REDIRECT_URI}&"
    "response_type=code&"
    f"scope={'+'.join(SCOPES)}&"
    "access_type=offline&prompt=consent"
)

print("Open this URL in your browser:\n")
print(url)
print("\nWaiting for callback on port 8099...")

server_ref = HTTPServer(("localhost", PORT), Handler)
webbrowser.open(url)
server_ref.serve_forever()

if auth_code:
    data = urllib.parse.urlencode({
        "code": auth_code,
        "client_id": c["client_id"],
        "client_secret": c["client_secret"],
        "redirect_uri": REDIRECT_URI,
        "grant_type": "authorization_code",
    }).encode()
    req = urllib.request.Request("https://oauth2.googleapis.com/token", data=data,
        headers={"Content-Type": "application/x-www-form-urlencoded"})
    resp = urllib.request.urlopen(req)
    tokens = json.loads(resp.read())
    token = {"access_token": tokens["access_token"], "refresh_token": tokens.get("refresh_token"),
             "client_id": c["client_id"], "client_secret": c["client_secret"]}
    with open(TOKEN_PATH, "w") as f:
        json.dump(token, f, indent=2)
    print(f"\nSUCCESS! Token saved to {TOKEN_PATH}")
else:
    print("FAILED - no code received")
