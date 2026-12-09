"""Registers the e2xgrader service with jupyter-server-proxy.

``setup_e2xgrader`` is the target of the ``jupyter_serverproxy_servers`` entry
point in pyproject.toml. The entry point's name is the URL segment: the service
is served at ``{base_url}e2xgrader/``. See docs/design/teacher-mode.md §3.2.
"""

import sys


def setup_e2xgrader() -> dict:
    return {
        # The prefix must match the entry point's name (checked by a test).
        "command": [
            sys.executable,
            "-m",
            "e2xgrader_core.service",
            "--uds",
            "{unix_socket}",
            "--root-path",
            "{base_url}e2xgrader",
        ],
        # Listen on a Unix socket instead of a TCP port, so other users on a
        # shared machine cannot reach the service without going through Jupyter.
        "unix_socket": True,
        # Strip the prefix. uvicorn puts it back: it prepends --root-path to the
        # path and sets it as the ASGI root_path, which Starlette strips again
        # for routing (see service/app.py). With True, the prefix is doubled.
        "absolute_url": False,
        # Seconds to wait for the process to start.
        "timeout": 30,
        # Modes add their own commands to open their pages (teacher-mode §3.4).
        "launcher_entry": {"enabled": False},
    }
