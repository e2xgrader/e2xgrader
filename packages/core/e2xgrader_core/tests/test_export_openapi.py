import json

import pytest
from fastapi import APIRouter

from e2xgrader_core.service.app import API_VERSION
from e2xgrader_core.service.export_openapi import export_openapi, main, parse_feature
from e2xgrader_core.service.features import Feature

_router = APIRouter()


@_router.get("/ping")
def ping() -> str:
    return "pong"


# Referenced by its entry-point style path in the tests below.
demo_feature = Feature(router=_router)
not_a_feature = "just a string"
DEMO_SPEC = f"demo={__name__}:demo_feature"


def test_parses_a_feature_spec():
    assert parse_feature(DEMO_SPEC) == ("demo", demo_feature)


def test_document_has_core_and_exactly_the_given_features():
    paths = json.loads(export_openapi(dict([parse_feature(DEMO_SPEC)])))["paths"]

    assert {"/api/v1/version", "/api/v1/context", "/api/v1/demo/ping"} <= paths.keys()
    # Not what happens to be installed (teacher is, in a teacher dev setup).
    assert not any(path.startswith("/api/v1/teacher") for path in paths)


def test_output_is_stable():
    first = export_openapi({"demo": demo_feature})
    second = export_openapi({"demo": demo_feature})

    sorted_and_indented = json.dumps(
        json.loads(first), indent=2, sort_keys=True, ensure_ascii=False
    )
    assert first == second
    assert first == sorted_and_indented + "\n"


def test_document_version_is_the_api_version():
    # Not the package version: that differs between environments ("dev"
    # without _version.py) and releases, and would break check:api-types.
    info = json.loads(export_openapi({}))["info"]

    assert info["version"] == API_VERSION


def test_main_writes_the_output_file(tmp_path):
    output = tmp_path / "openapi.json"

    main([DEMO_SPEC, "--output", str(output)])

    assert "/api/v1/demo/ping" in json.loads(output.read_text())["paths"]


@pytest.mark.parametrize(
    "spec",
    [
        "demo",  # no target
        f"demo={__name__}.demo_feature",  # no ":attribute"
        f"Demo={__name__}:demo_feature",  # name not URL-safe
        f"demo={__name__}:not_a_feature",  # not a Feature
    ],
)
def test_invalid_specs_are_command_line_errors(spec, capsys):
    with pytest.raises(SystemExit):
        main([spec])

    assert "error:" in capsys.readouterr().err
