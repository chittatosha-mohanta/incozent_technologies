import http.server
import socketserver
import json
import sqlite3
import tempfile
import uuid
from pathlib import Path

PORT = 8080

class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def do_POST(self):
        if self.path != "/api/submissions":
            self.send_error(404)
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 1024 * 1024:
                raise ValueError()
            data = json.loads(self.rfile.read(length))
            if not isinstance(data, dict) or not isinstance(data.get("form_type"), str):
                raise ValueError()
        except (ValueError, UnicodeError):
            self.send_error(400)
            return

        reference = str(uuid.uuid4())
        try:
            with sqlite3.connect(self.server.database) as db:
                db.execute("CREATE TABLE IF NOT EXISTS submissions (reference TEXT PRIMARY KEY, payload TEXT NOT NULL)")
                db.execute("INSERT INTO submissions VALUES (?, ?)", (reference, json.dumps(data)))
        except sqlite3.Error:
            self.send_error(500)
            return

        self.send_response(201)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps({"status": "success", "reference": reference}).encode())

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache, no-store, must-revalidate, max-age=0')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        # Security & Privacy hardening headers
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('X-Frame-Options', 'SAMEORIGIN')
        self.send_header('Referrer-Policy', 'strict-origin-when-cross-origin')
        self.send_header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
        self.send_header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
        super().end_headers()

if __name__ == '__main__':
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PORT), NoCacheHandler) as httpd:
        httpd.database = Path(tempfile.mkdtemp(prefix="incozent-preview-")) / "submissions.sqlite3"
        print(f"Local test submissions: {httpd.database}", flush=True)
        print(f'Serving on port {PORT} with no-cache headers...')
        httpd.serve_forever()
