import pytest
from fastapi import APIRouter, Response
from fastapi.testclient import TestClient

from e2xgrader_core.service.app import create_app
from e2xgrader_core.service.features import AppBundle, Feature
from e2xgrader_core.service.security import FRAME_ANCESTORS

OWN_CSP = "default-src 'none'"


@pytest.fixture
def client(tmp_path) -> TestClient:
    (tmp_path / "main.js").write_text("console.log('app');")
    router = APIRouter()

    @router.post("/items")
    def create_item() -> str:
        return "created"

    @router.get("/own-csp")
    def own_csp() -> Response:
        return Response("x", headers={"Content-Security-Policy": OWN_CSP})

    feature = Feature(router=router, app=AppBundle(directory=tmp_path, title="Demo"))
    return TestClient(create_app({"demo": feature}))


@pytest.mark.parametrize(
    ("method", "url", "status"),
    [
        ("GET", "/api/v1/version", 200),  # API
        ("GET", "/demo/", 200),  # shell
        ("GET", "/static/demo/main.js", 200),  # static file
        ("GET", "/api/v1/nothing", 404),  # problem
        ("POST", "/api/v1/demo/items", 403),  # XSRF problem
    ],
)
def test_every_response_may_only_be_framed_by_the_same_origin(client, method, url, status):
    response = client.request(method, url)

    assert response.status_code == status
    assert response.headers["content-security-policy"] == FRAME_ANCESTORS


def test_a_response_keeps_its_own_csp(client):
    response = client.get("/api/v1/demo/own-csp")

    assert response.headers["content-security-policy"] == OWN_CSP
