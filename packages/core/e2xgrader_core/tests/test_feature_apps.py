import logging

import pytest
from fastapi import APIRouter
from fastapi.testclient import TestClient

from e2xgrader_core.service.app import create_app
from e2xgrader_core.service.features import AppBundle, Feature
from e2xgrader_core.service.shell import render_shell

# The public prefix behind the proxy on a hub; uvicorn sets it as root_path.
PREFIX = "/user/student/e2xgrader"


@pytest.fixture
def bundle_dir(tmp_path):
    (tmp_path / "assets").mkdir()
    (tmp_path / "main.js").write_text("console.log('app');")
    (tmp_path / "assets" / "main.css").write_text("body {}")
    return tmp_path


def client_for(directory) -> TestClient:
    feature = Feature(router=APIRouter(), app=AppBundle(directory=directory, title="Demo"))
    return TestClient(create_app({"demo": feature}), root_path=PREFIX)


def test_shell_on_the_feature_root(bundle_dir):
    response = client_for(bundle_dir).get(f"{PREFIX}/demo/")

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/html")
    assert '"baseUrl": "/user/student/e2xgrader/demo"' in response.text
    assert '"apiUrl": "/user/student/e2xgrader/api/v1"' in response.text
    assert 'src="/user/student/e2xgrader/static/demo/main.js"' in response.text
    assert "<title>Demo</title>" in response.text


def test_shell_on_a_deep_link(bundle_dir):
    response = client_for(bundle_dir).get(f"{PREFIX}/demo/some/page")

    assert response.status_code == 200
    assert '<div id="root"></div>' in response.text


def test_feature_root_without_slash_redirects_to_the_shell(bundle_dir):
    response = client_for(bundle_dir).get(f"{PREFIX}/demo", follow_redirects=False)

    # Relative, so jupyter-server-proxy does not prepend its prefix a second time.
    assert response.status_code == 307
    assert response.headers["location"] == "demo/"


def test_static_files_are_revalidated(bundle_dir):
    response = client_for(bundle_dir).get(f"{PREFIX}/static/demo/main.js")

    assert response.status_code == 200
    assert response.text == "console.log('app');"
    assert response.headers["cache-control"] == "no-cache"


def test_missing_bundle_answers_404_and_the_shell_still_works(tmp_path, caplog):
    with caplog.at_level(logging.WARNING):
        client = client_for(tmp_path / "not-built")

    assert "is not built" in caplog.text
    assert client.get(f"{PREFIX}/static/demo/main.js").status_code == 404
    assert client.get(f"{PREFIX}/demo/").status_code == 200


def test_shell_pages_are_not_in_the_openapi_document(bundle_dir):
    paths = client_for(bundle_dir).get(f"{PREFIX}/openapi.json").json()["paths"]

    assert not any(path.startswith("/demo") for path in paths)


def test_shell_escapes_the_title_and_the_config():
    page = render_shell(
        title="<b>Demo</b>", static_url="/static/demo", config={"apiUrl": "</script><x>"}
    )

    assert "<title>&lt;b&gt;Demo&lt;/b&gt;</title>" in page
    assert "</script><x>" not in page
    assert "<\\/script><x>" in page
