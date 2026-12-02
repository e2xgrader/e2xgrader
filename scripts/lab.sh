#!/usr/bin/env bash
# Start JupyterLab for the current setup, isolated from your personal Jupyter config.
#
# Usage: jlpm lab [jupyter lab options]   (after jlpm dev <package>)
#        e.g. jlpm lab --port 8889
#
# A plain `jupyter lab` also reads ~/.jupyter and ~/.local/share/jupyter
# (config, extensions, kernels, settings), no matter which environment is
# active. Old files there can break e2xgrader in ways that are hard to trace.
# This script uses .jupyter-dev/ in the repository instead:
#   .jupyter-dev/config  config files, JupyterLab settings and workspaces
#   .jupyter-dev/data    data files (extensions, kernels, runtime files)
# The config of .venv itself (e.g. enabled server extensions) still applies.

set -euo pipefail

cd "$(dirname "$0")/.."

# Written by `jlpm dev <package>` (scripts/dev.sh).
if [[ ! -f .venv/e2xgrader-dev-setup ]]; then
  echo "Nothing is set up. Run 'jlpm dev <package>' first." >&2
  exit 1
fi

export JUPYTER_CONFIG_DIR="$PWD/.jupyter-dev/config"
export JUPYTER_DATA_DIR="$PWD/.jupyter-dev/data"
# These would add or override paths outside the repository.
unset JUPYTER_PATH JUPYTER_CONFIG_PATH JUPYTERLAB_SETTINGS_DIR JUPYTERLAB_WORKSPACES_DIR

exec .venv/bin/jupyter lab "$@"
