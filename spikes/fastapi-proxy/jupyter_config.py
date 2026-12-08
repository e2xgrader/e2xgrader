# Registers the spike's FastAPI app with jupyter-server-proxy.
# Start Jupyter from an nbgrader course directory with:
#   jupyter lab --config=<this file>
# The real package would register the same thing through the
# `jupyter_serverproxy_servers` entry point, so installing it is enough.
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))

c.ServerProxy.servers = {  # noqa: F821  (`c` is provided by Jupyter)
    "e2xgrader-teacher": {
        "command": [
            sys.executable,
            "-m",
            "e2x_teacher_spike",
            "--uds",
            "{unix_socket}",
            "--prefix",
            "{base_url}e2xgrader-teacher",
        ],
        # Listen on a Unix socket instead of a TCP port, so other users on a
        # shared machine cannot reach the app without going through Jupyter.
        "unix_socket": True,
        # Forward the full path. ASGI expects `path` to include `root_path`;
        # with a stripped path, mounted sub-apps (StaticFiles) resolve wrong.
        # FastAPI removes root_path when routing, so routes stay prefix-free.
        "absolute_url": True,
        "environment": {"PYTHONPATH": HERE},
        "timeout": 30,
        "launcher_entry": {"enabled": True, "title": "e2xgrader (spike)"},
        "new_browser_tab": True,
    }
}
