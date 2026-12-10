#!/usr/bin/env bash
# Watch the packages of the current setup and rebuild them on changes.
#
# Usage: jlpm watch   (after jlpm dev <package>)
#
# Only packages that `jlpm dev` linked into JupyterLab are watched. Watching
# any other package is unsafe: `jupyter-builder watch` pip-installs a package
# whose Python part is missing, which could put student and teacher into the
# same environment.

set -euo pipefail

cd "$(dirname "$0")/.."

# Use jlpm and jupyter-builder from .venv, never from another environment:
# a different jupyter-builder does not see the packages installed in .venv.
export PATH="$PWD/.venv/bin:$PATH"

links=".venv/share/jupyter/labextensions"
includes=()
for dir in packages/*/; do
  [[ -f "$dir/package.json" ]] || continue
  name="$(node -p "require('./${dir%/}/package.json').name")"
  [[ -e "$links/$name" ]] && includes+=(--include "$name")
done

if (( ${#includes[@]} == 0 )); then
  echo "Nothing is set up. Run 'jlpm dev <package>' first." >&2
  exit 1
fi

# -p parallel, -i print output live, -v prefix lines with the package name,
# -j unlimited: watchers never finish, so all of them must run at once.
exec jlpm workspaces foreach -piv -j unlimited "${includes[@]}" run watch
