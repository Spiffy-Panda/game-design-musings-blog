"""Local http server for the Space Cargo Cannon prototype folder.

The prototype pages load vendored three.js as ES modules, which file:// cannot
do, so they must be opened through http. This serves
space-cargo-cannon/prototype/ (whose index.html is the landing page listing
every prototype build).

Port resolution: --port beats the PORT env var (set by the Claude Code preview
harness when the launch config has autoPort on) beats 8123. Stdlib only.
"""

import argparse
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DIRECTORY = ROOT / "space-cargo-cannon" / "prototype"


class NoCacheHandler(SimpleHTTPRequestHandler):
    """SimpleHTTPRequestHandler that refuses to let anything be cached.

    WHY. The prototypes are ES modules, and a browser caches those hard. With
    the stock handler (which sends Last-Modified and answers 304) an edit to a
    module could be served correctly by the server and still not run in the
    page: the document reloads, the module registry does not, and the old code
    keeps executing. That failure is genuinely confusing, because the file on
    disk is right, curl shows the new bytes, and the stack trace points at line
    numbers that no longer exist.

    Costing a re-download on every request is the correct trade for a
    local dev server whose whole job is showing you what you just changed.
    """

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def send_header(self, keyword, value):
        # Drop the validators that would let a client answer its own request.
        if keyword.lower() in ("last-modified", "etag"):
            return
        super().send_header(keyword, value)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--port", type=int, default=None,
                    help="port to bind (default: PORT env var, else 8123)")
    ap.add_argument("--host", default="127.0.0.1")
    args = ap.parse_args()

    port = args.port if args.port is not None else int(os.environ.get("PORT", "8123"))
    handler = partial(NoCacheHandler, directory=str(DIRECTORY))
    with ThreadingHTTPServer((args.host, port), handler) as httpd:
        print(f"serving {DIRECTORY} at http://{args.host}:{port}/", flush=True)
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
