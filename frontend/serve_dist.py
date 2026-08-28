"""
Zero-dependency fallback to serve the pre-built frontend (frontend/dist) if
`npm install` is not possible at the venue:  python serve_dist.py  ->  http://localhost:5173
Serves index.html for unknown routes so client-side routing (/dashboard, /report/..) works.
"""
import os
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

DIST = os.path.join(os.path.dirname(os.path.abspath(__file__)), "dist")
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 5173


class SpaHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIST, **kwargs)

    def do_GET(self):
        path = self.translate_path(self.path)
        if not os.path.exists(path) or os.path.isdir(path) and not os.path.exists(os.path.join(path, "index.html")):
            self.path = "/index.html"
        return super().do_GET()

    def log_message(self, fmt, *args):
        pass


if __name__ == "__main__":
    if not os.path.exists(os.path.join(DIST, "index.html")):
        sys.exit("dist/ not found — run `npm run build` first or use `npm run dev`.")
    print(f"RinSetu frontend (pre-built) at http://localhost:{PORT}  (backend expected at http://localhost:8000)")
    ThreadingHTTPServer(("0.0.0.0", PORT), SpaHandler).serve_forever()
