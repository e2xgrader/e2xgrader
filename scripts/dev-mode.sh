#!/usr/bin/env bash
# Set up, or switch, the development environment for one mode.
#
# Usage:
#   bash scripts/dev-mode.sh student|teacher    (first time, on a fresh clone)
#   jlpm dev:student / jlpm dev:teacher          (afterwards)
#
# student and teacher must never be active together. This script:
#   1. removes the old extension links from .venv
#   2. installs the Python packages of the mode (without building JS)
#   3. builds the JS of all packages, in dependency order
#   4. links only the extensions of the chosen mode into JupyterLab (jupyter-builder develop)
#
# Requires uv and Node.js on PATH.

set -euo pipefail

mode="${1:-}"
if [[ "$mode" != "student" && "$mode" != "teacher" ]]; then
  echo "Usage: $0 student|teacher" >&2
  exit 1
fi

cd "$(dirname "$0")/.."

command -v uv > /dev/null || { echo "uv not found on PATH" >&2; exit 1; }
command -v node > /dev/null || { echo "Node.js not found on PATH" >&2; exit 1; }

# 1. Remove old links first. Otherwise, when uv uninstalls the other mode, it
#    deletes build output through the links, and stale links stay active.
rm -rf .venv/share/jupyter/labextensions/@e2xgrader

# 2. Python packages only. SKIP_JUPYTER_BUILDER disables the packages' JS build
#    hooks: uv runs them in parallel, and parallel `jlpm install`s break node_modules.
SKIP_JUPYTER_BUILDER=1 uv sync --extra "$mode"

# Use jlpm and jupyter from .venv (JupyterLab 4), never from another environment.
export PATH="$PWD/.venv/bin:$PATH"

# 3. JS of all packages, one after another in dependency order (core first).
jlpm install
jlpm build

# 4. Link the extensions of this mode, so `jlpm build` / `jlpm watch` changes show up.
#    That is every package except the other mode; new packages are picked up automatically.
if [[ "$mode" == "student" ]]; then other="teacher"; else other="student"; fi
for dir in packages/*/; do
  pkg="$(basename "$dir")"
  [[ "$pkg" == "$other" || ! -f "$dir/package.json" ]] && continue
  jupyter-builder develop --overwrite "packages/$pkg"
done

echo
echo "Ready: $mode mode. Start JupyterLab with: .venv/bin/jupyter lab"
