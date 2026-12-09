"""Features: what mode packages add to the service (docs/design/modes.md MD3).

A package adds a feature with an entry point in the group
``e2xgrader.features``. The entry point's name is the feature's name and its
URL segment (``/api/v1/<name>/``); its target is a ``Feature``::

    [project.entry-points."e2xgrader.features"]
    teacher = "e2xgrader_teacher.service:feature"
"""

import logging
import re
from dataclasses import dataclass
from importlib.metadata import entry_points
from pathlib import Path

from fastapi import APIRouter

ENTRY_POINT_GROUP = "e2xgrader.features"

# The name is a URL segment (/api/v1/<name>/, /<name>/, /static/<name>/), so it
# must be URL-safe: lowercase letters, digits, "-" and "_", starting with a letter.
NAME_PATTERN = re.compile(r"[a-z][a-z0-9_-]*")

# A feature's pages live at /<name>/, so these names would collide with the
# service's own paths.
RESERVED_NAMES = frozenset({"api", "static", "docs", "redoc", "openapi.json"})

log = logging.getLogger(__name__)


@dataclass(frozen=True)
class AppBundle:
    """A feature's built web app (docs/design/teacher-m2-app-scaffold.md).

    ``directory`` is the build output with ``main.js`` and ``assets/main.css``;
    ``title`` is the page title.
    """

    directory: Path
    title: str

    def __post_init__(self) -> None:
        _require(isinstance(self.directory, Path), "AppBundle.directory must be a Path", self)
        _require(
            isinstance(self.title, str) and bool(self.title.strip()),
            "AppBundle.title must be a non-empty str",
            self,
        )


@dataclass(frozen=True)
class Feature:
    """What a package adds to the service.

    The fields are checked when the feature is created, i.e. when its package
    is imported. An invalid feature then fails to load and is skipped (see
    ``load_features``) instead of crashing ``create_app`` for all features.
    """

    router: APIRouter
    app: AppBundle | None = None

    def __post_init__(self) -> None:
        _require(isinstance(self.router, APIRouter), "Feature.router must be an APIRouter", self)
        _require(
            self.app is None or isinstance(self.app, AppBundle),
            "Feature.app must be an AppBundle or None",
            self,
        )


def _require(condition: bool, message: str, obj: object) -> None:
    if not condition:
        raise TypeError(f"{message}, got {obj!r}")


def load_features() -> dict[str, Feature]:
    """Load the features of all installed packages, by name.

    A feature that fails to load is logged and skipped, so one broken package
    cannot take down the service for the others.

    Entry points are sorted by name and target, so if two packages register
    the same name, the same one wins on every machine (installation order
    differs between machines).
    """
    features: dict[str, Feature] = {}
    targets: dict[str, str] = {}  # name -> the entry point target that took it
    found = entry_points(group=ENTRY_POINT_GROUP)
    for entry_point in sorted(found, key=lambda ep: (ep.name, ep.value)):
        name = entry_point.name
        if not NAME_PATTERN.fullmatch(name):
            log.error(
                "Skipping feature %r from %s: the name is not URL-safe (%s)",
                name,
                entry_point.value,
                NAME_PATTERN.pattern,
            )
            continue
        if name in RESERVED_NAMES:
            log.error("Skipping feature %r from %s: the name is reserved", name, entry_point.value)
            continue
        if name in features:
            log.error(
                "Skipping feature %r from %s: the name is taken by %s",
                name,
                entry_point.value,
                targets[name],
            )
            continue
        try:
            feature = entry_point.load()
        except Exception:
            log.exception("Skipping feature %r: %s failed to load", name, entry_point.value)
            continue
        if not isinstance(feature, Feature):
            log.error("Skipping feature %r: %s is not a Feature", name, entry_point.value)
            continue
        features[name] = feature
        targets[name] = entry_point.value
    return features
