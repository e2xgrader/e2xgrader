"""Starts the service. jupyter-server-proxy runs it as
``python -m e2xgrader_core.service --uds <socket> --root-path <public prefix>``.
"""

import argparse

import uvicorn

from .app import create_app
from .features import load_features


def main() -> None:
    parser = argparse.ArgumentParser(prog="python -m e2xgrader_core.service")
    parser.add_argument("--uds", required=True, help="Unix socket to listen on")
    parser.add_argument(
        "--root-path",
        default="",
        help="Public URL prefix, e.g. /user/<name>/e2xgrader",
    )
    args = parser.parse_args()

    app = create_app(load_features())
    uvicorn.run(app, uds=args.uds, root_path=args.root_path.rstrip("/"))


if __name__ == "__main__":
    main()
