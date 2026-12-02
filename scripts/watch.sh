#!/usr/bin/env bash
# Watch all packages of the active mode and rebuild them on changes.
#
# Usage: jlpm watch   (after jlpm dev:student or jlpm dev:teacher)
#
# The other mode's package must not be watched: `jupyter-builder watch` would
# pip-install it when its Python package is missing, and then both modes
# would be installed at once.

set -euo pipefail

cd "$(dirname "$0")/.."

links=".venv/share/jupyter/labextensions/@e2xgrader"
if [[ -e "$links/student" ]]; then
  other="teacher"
elif [[ -e "$links/teacher" ]]; then
  other="student"
else
  echo "No mode set up. Run 'jlpm dev:student' or 'jlpm dev:teacher' first." >&2
  exit 1
fi

# -p parallel, -i print output live, -v prefix lines with the package name,
# -j unlimited: watchers never finish, so all of them must run at once.
exec jlpm workspaces foreach -piv -j unlimited \
  --exclude e2xgrader-monorepo --exclude "@e2xgrader/$other" \
  run watch
