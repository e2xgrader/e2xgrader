"""Started by jupyter-server-proxy; see ../jupyter_config.py."""

import argparse

import uvicorn

from .loader import load_backend
from .service.app import create_app

parser = argparse.ArgumentParser(prog="e2x_teacher_spike")
parser.add_argument("--uds", help="Unix socket to listen on")
parser.add_argument("--port", type=int, default=8765, help="TCP port, if no --uds")
parser.add_argument(
    "--prefix", default="", help="Public URL prefix, e.g. /user/x/e2xgrader-teacher"
)
args = parser.parse_args()

app = create_app(load_backend(), prefix=args.prefix)
if args.uds:
    uvicorn.run(app, uds=args.uds)
else:
    uvicorn.run(app, host="127.0.0.1", port=args.port)
