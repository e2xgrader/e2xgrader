from fastapi import APIRouter
from fastapi.testclient import TestClient

from e2xgrader_core import __version__
from e2xgrader_core.service.app import create_app
from e2xgrader_core.service.features import Feature


def test_version():
    client = TestClient(create_app({}))

    response = client.get("/api/v1/version")

    assert response.status_code == 200
    assert response.json() == {"version": __version__}


def test_version_with_full_path_from_proxy():
    # jupyter-server-proxy forwards the full path (absolute_url: True), and
    # uvicorn sets the prefix as root_path, which Starlette strips.
    prefix = "/user/student/e2xgrader"
    client = TestClient(create_app({}), root_path=prefix)

    response = client.get(f"{prefix}/api/v1/version")

    assert response.status_code == 200
    assert response.json() == {"version": __version__}


def test_feature_routes_are_mounted_under_its_name():
    router = APIRouter()

    @router.get("/ping")
    def ping() -> str:
        return "pong"

    client = TestClient(create_app({"demo": Feature(router=router)}))

    response = client.get("/api/v1/demo/ping")

    assert response.status_code == 200
    assert response.json() == "pong"
