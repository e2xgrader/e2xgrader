#!/usr/bin/env bash
# Start JupyterLab for the current setup, isolated from your personal Jupyter config.
#
# Usage (after jlpm dev <package>):
#   jlpm lab [jupyter lab options]                    inside the repository
#   bash <repository>/scripts/lab.sh [options]        from anywhere else
#   e.g. cd ~/courses/test-course && bash <repository>/scripts/lab.sh --port 8889
#
# JupyterLab starts in the directory you call this from (for notebooks and
# courses, e.g. nbgrader reads nbgrader_config.py there).
#
# A plain `jupyter lab` also reads ~/.jupyter and ~/.local/share/jupyter
# (config, extensions, kernels, settings), no matter which environment is
# active. Old files there can break e2xgrader in ways that are hard to trace.
# This script uses .jupyter-dev/ in the repository instead:
#   .jupyter-dev/config  config files, JupyterLab settings and workspaces
#   .jupyter-dev/data    data files (extensions, kernels, runtime files)
# The config of .venv itself (e.g. enabled server extensions) still applies.

set -euo pipefail

# The repository (for .venv and .jupyter-dev), wherever this script is called from.
repo="$(cd "$(dirname "$0")/.." && pwd)"

# Written by `jlpm dev <package>` (scripts/dev.sh).
if [[ ! -f "$repo/.venv/e2xgrader-dev-setup" ]]; then
  echo "Nothing is set up. Run 'jlpm dev <package>' in $repo first." >&2
  exit 1
fi

# Start where you called it: jlpm runs scripts from the repository root and
# passes the original directory as INIT_CWD.
cd "${INIT_CWD:-$PWD}"

export JUPYTER_CONFIG_DIR="$repo/.jupyter-dev/config"
export JUPYTER_DATA_DIR="$repo/.jupyter-dev/data"
# These would add or override paths outside the repository.
unset JUPYTER_PATH JUPYTER_CONFIG_PATH JUPYTERLAB_SETTINGS_DIR JUPYTERLAB_WORKSPACES_DIR

exec "$repo/.venv/bin/jupyter" lab "$@"
