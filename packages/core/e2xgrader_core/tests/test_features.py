import logging
from dataclasses import dataclass
from pathlib import Path

import pytest
from fastapi import APIRouter

from e2xgrader_core.service import features
from e2xgrader_core.service.features import (
    ENTRY_POINT_GROUP,
    AppBundle,
    Feature,
    load_features,
)


@dataclass
class FakeEntryPoint:
    """Stands in for importlib.metadata.EntryPoint.

    ``load()`` returns ``target``, or raises it if it is an exception.
    """

    name: str
    target: object
    value: str = "some_package.service:feature"

    def load(self) -> object:
        if isinstance(self.target, Exception):
            raise self.target
        return self.target


@pytest.fixture
def installed(monkeypatch):
    """Sets which entry points load_features() finds."""

    def install(*entry_points: FakeEntryPoint) -> None:
        def fake_entry_points(group: str) -> list[FakeEntryPoint]:
            return list(entry_points) if group == ENTRY_POINT_GROUP else []

        monkeypatch.setattr(features, "entry_points", fake_entry_points)

    return install


def test_loads_a_feature(installed):
    feature = Feature(router=APIRouter())
    installed(FakeEntryPoint("demo", feature))

    assert load_features() == {"demo": feature}


def test_skips_a_feature_that_fails_to_load(installed, caplog):
    good = Feature(router=APIRouter())
    installed(FakeEntryPoint("broken", ImportError("no module")), FakeEntryPoint("good", good))

    with caplog.at_level(logging.ERROR):
        assert load_features() == {"good": good}

    assert "'broken'" in caplog.text


def test_skips_a_target_that_is_not_a_feature(installed, caplog):
    installed(FakeEntryPoint("bare", APIRouter()))

    with caplog.at_level(logging.ERROR):
        assert load_features() == {}

    assert "is not a Feature" in caplog.text


@pytest.mark.parametrize("name", ["Teacher", "my feature", "a/b", "v1.0", "2nd", "-x"])
def test_skips_a_name_that_is_not_url_safe(installed, caplog, name):
    installed(FakeEntryPoint(name, Feature(router=APIRouter())))

    with caplog.at_level(logging.ERROR):
        assert load_features() == {}

    assert "the name is not URL-safe" in caplog.text


@pytest.mark.parametrize("name", ["student_exam", "student-exam", "m2"])
def test_loads_url_safe_names(installed, name):
    feature = Feature(router=APIRouter())
    installed(FakeEntryPoint(name, feature))

    assert load_features() == {name: feature}


# An invalid Feature raises while its package is imported, i.e. in entry_point.load(),
# so load_features() skips it (test_skips_a_feature_that_fails_to_load).
@pytest.mark.parametrize(
    ("build", "field"),
    [
        (lambda: Feature(router=None), "Feature.router"),
        (lambda: Feature(router=APIRouter(), app="dist"), "Feature.app"),
        (lambda: AppBundle(directory="dist", title="App"), "AppBundle.directory"),
        (lambda: AppBundle(directory=Path("dist"), title=" "), "AppBundle.title"),
    ],
)
def test_invalid_fields_are_rejected_when_the_feature_is_created(build, field):
    with pytest.raises(TypeError, match=field):
        build()


def test_skips_a_reserved_name(installed, caplog):
    installed(FakeEntryPoint("static", Feature(router=APIRouter())))

    with caplog.at_level(logging.ERROR):
        assert load_features() == {}

    assert "the name is reserved" in caplog.text


@pytest.mark.parametrize("reverse", [False, True], ids=["a-first", "b-first"])
def test_the_same_feature_wins_a_duplicate_name_in_any_installation_order(
    installed, caplog, reverse
):
    a = FakeEntryPoint("demo", Feature(router=APIRouter()), value="a_package.service:feature")
    b = FakeEntryPoint("demo", Feature(router=APIRouter()), value="b_package.service:feature")
    installed(*([b, a] if reverse else [a, b]))

    with caplog.at_level(logging.ERROR):
        assert load_features() == {"demo": a.target}

    assert "b_package.service:feature: the name is taken by a_package.service:feature" in (
        caplog.text
    )
