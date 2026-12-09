"""core switches off nbgrader's server extensions in every mode (docs/design/modes.md MD1).

Jupyter merges the *.json files in etc/jupyter/jupyter_server_config.d in
alphabetical order, and the later file wins. Our file must therefore sort after
nbgrader's own nbgrader.json, which switches the extensions on.
"""

import json
import sys
from pathlib import Path

OUR_FILE = "nbgrader_disabled_by_e2xgrader.json"
NBGRADER_FILE = "nbgrader.json"

SOURCE_DIR = Path(__file__).parents[2] / "jupyter-config" / "server-config"
INSTALLED_DIR = Path(sys.prefix) / "etc" / "jupyter" / "jupyter_server_config.d"


def _extensions(path: Path) -> dict[str, bool]:
    return json.loads(path.read_text())["ServerApp"]["jpserver_extensions"]


def test_switches_every_extension_off():
    extensions = _extensions(SOURCE_DIR / OUR_FILE)

    assert extensions
    assert all(enabled is False for enabled in extensions.values())


def test_is_read_after_nbgrader_json():
    assert sorted([OUR_FILE, NBGRADER_FILE]) == [NBGRADER_FILE, OUR_FILE]


def test_covers_every_extension_the_installed_nbgrader_switches_on():
    # Fails when an nbgrader upgrade adds or renames a server extension.
    ours = _extensions(SOURCE_DIR / OUR_FILE)
    nbgraders = _extensions(INSTALLED_DIR / NBGRADER_FILE)

    assert set(ours) == set(nbgraders)
