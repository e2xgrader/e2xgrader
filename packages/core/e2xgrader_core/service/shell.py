"""The HTML page that boots a feature's app (frontend.md §4 and §12).

This is the only HTML the service renders. The app itself is the Vite bundle;
the page passes it its runtime configuration as ``window.__APP_CONFIG__``.
"""

import html
import json


def render_shell(*, title: str, static_url: str, config: dict[str, str]) -> str:
    # Escaping "</" keeps a value from closing the <script> element early.
    config_json = json.dumps(config).replace("</", "<\\/")
    static = html.escape(static_url)
    return f"""<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>{html.escape(title)}</title>
    <script>window.__APP_CONFIG__ = {config_json};</script>
    <link rel="stylesheet" href="{static}/assets/main.css" />
    <script type="module" src="{static}/main.js"></script>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>
"""
