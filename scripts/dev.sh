#!/usr/bin/env bash
# Set up the development environment for one package and its dependencies.
#
# Usage:
#   jlpm dev <package>   set up <package> (a folder name in packages/), e.g. jlpm dev choice-cells
#                        On a fresh clone, jlpm does not exist yet: bash scripts/dev.sh <package>
#   jlpm dev:status      show the current setup
#   jlpm dev:clean       remove the current setup (.venv and node_modules stay, so the next setup is fast)
#   jlpm dev:reset       back to the state of a fresh clone (also deletes .venv, node_modules
#                        and the JupyterLab settings of `jlpm lab` in .jupyter-dev)
#
# A setup contains <package> plus everything it depends on (its pyproject.toml
# dependencies), and nothing else. This also keeps student and teacher apart:
# neither depends on the other.
#
# Requires uv and Node.js on PATH.

set -euo pipefail

cd "$(dirname "$0")/.."

LINKS=".venv/share/jupyter/labextensions"
# Name of the package the current setup was created for (inside .venv, so it
# disappears together with the setup).
STATE=".venv/e2xgrader-dev-setup"

usage() {
  echo "Usage: jlpm dev <package> | jlpm dev:status | jlpm dev:clean | jlpm dev:reset" >&2
  echo "Packages: $(ls packages | tr '\n' ' ')" >&2
  exit 1
}

require() {
  command -v uv > /dev/null || { echo "uv not found on PATH" >&2; exit 1; }
  command -v node > /dev/null || { echo "Node.js not found on PATH" >&2; exit 1; }
}

# npm name of a package folder, e.g. packages/core -> @e2xgrader/core
npm_name() {
  node -p "require('./$1/package.json').name"
}

# Python name of a package folder, e.g. packages/core -> e2xgrader_core
python_name() {
  awk '/^\[project\]/ { p = 1; next } /^\[/ { p = 0 } p && /^name *=/ { gsub(/[" ]/, "", $0); sub(/^name=/, "", $0); print; exit }' \
    "$1/pyproject.toml"
}

# Remove the JupyterLab links of all our packages. This must happen before uv
# uninstalls anything: otherwise uv deletes build output through the links.
remove_links() {
  for dir in packages/*/; do
    [[ -f "$dir/package.json" ]] || continue
    rm -rf "$LINKS/$(npm_name "${dir%/}")"
  done
}

setup() {
  local dir="packages/$1"
  [[ -f "$dir/pyproject.toml" && -f "$dir/package.json" ]] || usage
  require

  local pyname
  pyname="$(python_name "$dir")"

  # 1. Remove the old setup's links (see remove_links).
  remove_links

  # 2. Python: install the package and its dependencies, remove everything else.
  #    --group dev: the root's development tools (pytest), see pyproject.toml.
  #    SKIP_JUPYTER_BUILDER: uv would run the packages' JS builds in parallel,
  #    and parallel `jlpm install`s break the shared node_modules. Step 4 builds instead.
  SKIP_JUPYTER_BUILDER=1 uv sync --package "$pyname" --group dev

  # Use jlpm and jupyter from .venv (JupyterLab 4), never from another environment.
  export PATH="$PWD/.venv/bin:$PATH"

  # 3. The packages of this setup: uv lists our installed packages as "-e ./packages/...".
  local dirs=() includes=()
  mapfile -t dirs < <(uv export --package "$pyname" --no-hashes --no-header --format requirements.txt | sed -n 's|^-e \./||p')
  for d in "${dirs[@]}"; do
    includes+=(--include "$(npm_name "$d")")
  done

  # 4. JS: install, then build only these packages, one after another in dependency order.
  jlpm install
  jlpm workspaces foreach -tv "${includes[@]}" run build

  # 5. Link them into JupyterLab, so `jlpm build` / `jlpm watch` changes show up.
  for d in "${dirs[@]}"; do
    jupyter-builder develop --overwrite "$d"
  done

  echo "$1" > "$STATE"

  echo
  echo "Ready: $1 (${dirs[*]})"
  echo "Start JupyterLab in your notebook folder with: bash $PWD/scripts/lab.sh"
}

status() {
  if [[ ! -d .venv ]]; then
    echo "Nothing is set up (no .venv). Set up a package with: bash scripts/dev.sh <package>"
    return
  fi
  require

  local installed
  installed="$(uv pip list 2> /dev/null | awk 'NR > 2 { print tolower($1) }')"

  local dir py link inst rows=() any=0 inconsistent=0
  for dir in packages/*/; do
    dir="${dir%/}"
    [[ -f "$dir/package.json" ]] || continue
    py="$(python_name "$dir" | tr '[:upper:]_' '[:lower:]-')"
    grep -qx "$py" <<< "$installed" && inst="yes" || inst="no"
    # "copy": installed without a link, so changes would not show up in JupyterLab.
    link="$LINKS/$(npm_name "$dir")"
    if [[ -L "$link" ]]; then link="yes"; elif [[ -e "$link" ]]; then link="copy"; else link="no"; fi
    [[ "$inst" == "yes" || "$link" != "no" ]] && any=1
    [[ "$inst" == "$link" ]] || inconsistent=1
    rows+=("$(printf "%-16s %-10s %s" "$(basename "$dir")" "$inst" "$link")")
  done

  if [[ -f "$STATE" ]]; then
    echo "Setup: $(cat "$STATE")"
  elif (( any )); then
    echo "Setup: unknown (not created by jlpm dev)"
  else
    echo "Setup: none. Set up a package with: jlpm dev <package>"
    return
  fi
  echo
  printf "%-16s %-10s %s\n" "package" "installed" "linked"
  printf "%s\n" "${rows[@]}"

  if (( inconsistent )); then
    echo
    echo "Installed and linked packages do not match. Repair with: jlpm dev <package>"
  fi
}

clean() {
  require
  remove_links
  rm -f "$STATE"
  if [[ -d .venv ]]; then
    # Uninstall our packages, keep the third-party dependencies.
    SKIP_JUPYTER_BUILDER=1 uv sync --no-install-workspace --group dev
  fi
  if [[ -d .venv && -d node_modules ]]; then
    # Delete the build output of all packages (needs rimraf from node_modules).
    PATH="$PWD/.venv/bin:$PATH" jlpm clean
  fi
  echo "Cleaned. Set up a package with: jlpm dev <package>"
}

reset() {
  clean
  rm -rf .venv node_modules .eslintcache .stylelintcache .jupyter-dev
  echo "Reset to a fresh clone. Set up a package with: bash scripts/dev.sh <package>"
}

case "${1:-}" in
  "") usage ;;
  status) status ;;
  clean) clean ;;
  reset) reset ;;
  *) setup "$1" ;;
esac
