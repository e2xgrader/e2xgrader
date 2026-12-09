"""Write the service's OpenAPI document for one app.

See docs/design/teacher-m3b-api-foundation.md §3.3. Usage::

    python -m e2xgrader_core.service.export_openapi \\
        teacher=e2xgrader_teacher.service:feature --output openapi.json

The app is built with core's routes and **exactly the features given**, not
with what happens to be installed, so each app's document (and its generated
types) contains only what that app can call. No server, course or backend is
needed. The output is stable (sorted keys, trailing newline), so CI can diff it.
"""

import argparse
import json
import sys
from collections.abc import Mapping, Sequence
from importlib.metadata import EntryPoint
from pathlib import Path

from .app import create_app
from .features import NAME_PATTERN, Feature


def parse_feature(spec: str) -> tuple[str, Feature]:
    """``name=module:attribute``, the syntax of an entry point in pyproject.toml."""
    name, separator, target = spec.partition("=")
    if not separator or ":" not in target:
        raise argparse.ArgumentTypeError(f"expected name=module:attribute, got {spec!r}")
    if not NAME_PATTERN.fullmatch(name):
        raise argparse.ArgumentTypeError(f"{name!r} is not a URL-safe feature name")
    feature = EntryPoint(name=name, value=target, group="").load()
    if not isinstance(feature, Feature):
        raise argparse.ArgumentTypeError(f"{target} is not a Feature")
    return name, feature


def export_openapi(features: Mapping[str, Feature]) -> str:
    document = create_app(features).openapi()
    return json.dumps(document, indent=2, sort_keys=True, ensure_ascii=False) + "\n"


def main(argv: Sequence[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("features", nargs="*", type=parse_feature, metavar="name=module:attribute")
    parser.add_argument("--output", type=Path, help="file to write (default: stdout)")
    args = parser.parse_args(argv)

    document = export_openapi(dict(args.features))
    if args.output is None:
        sys.stdout.write(document)
    else:
        args.output.write_text(document, encoding="utf-8")


if __name__ == "__main__":
    main()
