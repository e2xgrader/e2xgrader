"""Starts the service. jupyter-server-proxy runs it as

    python -m e2xgrader_core.service --uds <socket> --root-path <public prefix>
"""

import argparse

import uvicorn

from .app import create_app


def main() -> None:
    parser = argparse.ArgumentParser(prog="python -m e2xgrader_core.service")
    parser.add_argument("--uds", required=True, help="Unix socket to listen on")
    parser.add_argument(
        "--root-path",
        default="",
        help="Public URL prefix, e.g. /user/<name>/e2xgrader",
    )
    args = parser.parse_args()

    uvicorn.run(create_app(), uds=args.uds, root_path=args.root_path.rstrip("/"))


if __name__ == "__main__":
    main()
