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


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--port", type=int, default=None,
                    help="port to bind (default: PORT env var, else 8123)")
    ap.add_argument("--host", default="127.0.0.1")
    args = ap.parse_args()

    port = args.port if args.port is not None else int(os.environ.get("PORT", "8123"))
    handler = partial(SimpleHTTPRequestHandler, directory=str(DIRECTORY))
    with ThreadingHTTPServer((args.host, port), handler) as httpd:
        print(f"serving {DIRECTORY} at http://{args.host}:{port}/", flush=True)
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
