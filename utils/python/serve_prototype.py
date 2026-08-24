"""Local http server for a musing's prototype folder.

Prototype pages load vendored three.js as ES modules and fetch their data as
JSON, neither of which file:// can do, so they must be opened through http.

Defaults to space-cargo-cannon/prototype/ (the first consumer, and what
.claude/launch.json's `scc-prototype` entry invokes with no arguments). Pass
--root to serve a different musing's prototype folder, repo-root-relative:

    py utils/python/serve_prototype.py --root sorting-game-lab/prototype

Port resolution: --port beats the PORT env var (set by the Claude Code preview
harness when the launch config has autoPort on) beats 8123. Stdlib only.

Needs Python 3.7+ (ThreadingHTTPServer, and `partial(handler, directory=)`). It
does not merely require it — it RE-EXECS itself under a newer interpreter if it
finds one, see the guard below.
"""

# ————————————————————— interpreter guard —————————————————————
# WHY THIS EXISTS. `python` on a developer machine is whatever won the PATH race,
# and that is not a thing this repo controls: a single installer reordering PATH
# is enough to make `python` mean 3.6, at which point the import three lines down
# raises ImportError and the server never starts. That failed here on 2026-08-19
# with `cannot import name 'ThreadingHTTPServer'`, and the failure is confusing in
# exactly the wrong way — the file is fine, the tool is fine, and the traceback
# points at the standard library.
#
# So rather than requiring the caller to know which launcher to type (`py` on
# Windows, `python3` on Linux, `python` in CI), the script fixes it itself: on an
# interpreter that is too old it finds a newer one and re-execs. That keeps
# `.claude/launch.json` and the Pages workflow on plain `python`, which is correct
# on Linux where `py` does not exist, without that being a lie on Windows.
#
# The env marker is the recursion guard: a child that was already re-launched
# never re-launches again, so a machine with no usable interpreter fails with one
# clear message instead of forking forever.
import sys

_MIN_PY = (3, 7)
_RELAUNCH_FLAG = "SERVE_PROTOTYPE_RELAUNCHED"

if sys.version_info < _MIN_PY:  # pragma: no cover — only runs on a stale interpreter
    import os as _os
    import shutil as _shutil
    import subprocess as _subprocess

    _need = ".".join(str(n) for n in _MIN_PY)
    _have = ".".join(str(n) for n in sys.version_info[:3])

    if _os.environ.get(_RELAUNCH_FLAG):
        raise SystemExit(
            "error: re-launched interpreter is still Python %s, and this script needs %s+.\n"
            "       Install a current Python, or run it directly:  py -3 %s"
            % (_have, _need, __file__))

    # `py -3` first: the Windows launcher reads the registry rather than PATH, so
    # it is the one thing on this platform a broken PATH cannot take away.
    _candidates = []
    if _shutil.which("py"):
        _candidates.append([_shutil.which("py"), "-3"])
    for _name in ("python3", "python3.13", "python3.12", "python3.11"):
        _found = _shutil.which(_name)
        if _found:
            _candidates.append([_found])

    _env = dict(_os.environ, **{_RELAUNCH_FLAG: "1"})
    for _cmd in _candidates:
        # Everything in this block must run on the OLD interpreter, so: no
        # capture_output (3.7+), no text=, no f-strings beyond 3.6. The first
        # draft used capture_output and died on 3.6 inside the 3.6 workaround,
        # which is funny exactly once.
        try:
            _probe = _subprocess.Popen(
                _cmd + ["-c", "import sys; print(sys.version_info[:2])"],
                stdout=_subprocess.PIPE, stderr=_subprocess.PIPE, env=_env)
            _out, _ = _probe.communicate()
        except OSError:
            continue
        if _probe.returncode != 0 or b"(3, 6" in _out or b"(2," in _out:
            continue
        sys.stderr.write(
            "serve_prototype: `python` here is %s; re-launching under %s\n"
            % (_have, " ".join(_cmd)))
        raise SystemExit(_subprocess.call(_cmd + [__file__] + sys.argv[1:], env=_env))

    raise SystemExit(
        "error: this script needs Python %s+ but `python` is %s, and no newer\n"
        "       interpreter was found via `py -3` or `python3`." % (_need, _have))
# ——————————————————— end interpreter guard ———————————————————

import argparse
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_ROOT = "space-cargo-cannon/prototype"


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
    ap.add_argument("--root", default=DEFAULT_ROOT,
                    help=f"prototype folder to serve, relative to the repo root "
                         f"(default: {DEFAULT_ROOT})")
    args = ap.parse_args()

    directory = (ROOT / args.root).resolve()
    if not directory.is_dir():
        raise SystemExit(f"error: {directory} is not a directory")
    # Refuse to serve anything outside the repo: this handler has no auth and the
    # --root flag is the only thing choosing what gets exposed on localhost.
    if ROOT not in directory.parents and directory != ROOT:
        raise SystemExit(f"error: --root must be inside the repo ({ROOT})")

    port = args.port if args.port is not None else int(os.environ.get("PORT", "8123"))
    handler = partial(NoCacheHandler, directory=str(directory))
    with ThreadingHTTPServer((args.host, port), handler) as httpd:
        print(f"serving {directory} at http://{args.host}:{port}/", flush=True)
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
