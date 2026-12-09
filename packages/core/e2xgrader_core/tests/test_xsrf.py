import pytest
from fastapi import APIRouter
from fastapi.testclient import TestClient

from e2xgrader_core.service.app import create_app
from e2xgrader_core.service.features import Feature
from e2xgrader_core.service.security import XSRF_COOKIE, XsrfTokenInvalid

TOKEN = "2|0a1b2c3d|4e5f6a7b8c9d|1700000000"  # the shape of Jupyter's _xsrf cookie
URL = "/api/v1/demo/items"


@pytest.fixture
def client() -> TestClient:
    router = APIRouter()

    @router.get("/items")
    def list_items() -> list[str]:
        return []

    @router.post("/items")
    def create_item() -> str:
        return "created"

    return TestClient(create_app({"demo": Feature(router=router)}))


def assert_refused(response) -> None:
    assert response.status_code == 403
    assert response.json()["type"] == XsrfTokenInvalid.type_uri


def test_safe_methods_need_no_token(client):
    assert client.get(URL).status_code == 200


def test_post_without_cookie_and_header_is_refused(client):
    assert_refused(client.post(URL))


def test_post_with_cookie_only_is_refused(client):
    client.cookies.set(XSRF_COOKIE, TOKEN)

    assert_refused(client.post(URL))


def test_post_with_header_only_is_refused(client):
    assert_refused(client.post(URL, headers={"X-XSRFToken": TOKEN}))


def test_post_with_mismatching_header_is_refused(client):
    client.cookies.set(XSRF_COOKIE, TOKEN)

    assert_refused(client.post(URL, headers={"X-XSRFToken": "something else"}))


def test_post_with_non_ascii_header_is_refused_not_a_server_error(client):
    client.cookies.set(XSRF_COOKIE, TOKEN)

    assert_refused(client.post(URL, headers={"X-XSRFToken": "t\xf6ken".encode("latin-1")}))


@pytest.mark.parametrize("header", ["X-XSRFToken", "X-CSRFToken"])
def test_post_with_matching_cookie_and_header_passes(client, header):
    client.cookies.set(XSRF_COOKIE, TOKEN)

    response = client.post(URL, headers={header: TOKEN})

    assert response.status_code == 200


def test_post_with_authorization_header_needs_no_xsrf_token(client):
    response = client.post(URL, headers={"Authorization": "token abc"})

    assert response.status_code == 200
