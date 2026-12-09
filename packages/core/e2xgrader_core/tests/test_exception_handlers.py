import pytest
from fastapi import APIRouter
from fastapi.testclient import TestClient
from pydantic import BaseModel

from e2xgrader_core.errors import APIError, Conflict, Forbidden, NotFound
from e2xgrader_core.service.app import create_app
from e2xgrader_core.service.exception_handlers import (
    INTERNAL_DETAIL,
    INTERNAL_TITLE,
    INTERNAL_TYPE,
    PROBLEM_MEDIA_TYPE,
    VALIDATION_DETAIL,
    VALIDATION_TITLE,
    VALIDATION_TYPE,
)
from e2xgrader_core.service.features import Feature


class AssignmentNotFound(NotFound):
    """A specific error, written the way errors.py describes."""

    type_uri = "urn:e2xgrader:assignment-not-found"
    title = "Assignment not found"

    def __init__(self, assignment_id: str):
        super().__init__(f"There is no assignment '{assignment_id}'.", assignment_id=assignment_id)


BASES = {"not-found": NotFound, "forbidden": Forbidden, "conflict": Conflict}


class Item(BaseModel):
    name: str
    points: int


@pytest.fixture
def client() -> TestClient:
    router = APIRouter()

    @router.get("/assignments/{assignment_id}")
    def get_assignment(assignment_id: str) -> None:
        raise AssignmentNotFound(assignment_id)

    @router.get("/raise/{base}")
    def raise_base(base: str) -> None:
        raise BASES[base]("A sentence for the user.")

    @router.get("/raise-api-error")
    def raise_api_error() -> None:
        raise APIError("A sentence for the user.")

    @router.post("/items")
    def create_item(item: Item) -> Item:
        return item

    @router.get("/crash")
    def crash() -> None:
        raise RuntimeError("internal secret")

    # raise_server_exceptions=False: the client gets the 500 response, as a browser would.
    # Authorization: exempt from the XSRF check, which test_xsrf.py covers.
    return TestClient(
        create_app({"demo": Feature(router=router)}),
        raise_server_exceptions=False,
        headers={"Authorization": "token test"},
    )


def assert_problem(response, type_uri: str, status: int, title: str, detail: str) -> dict:
    assert response.status_code == status
    assert response.headers["content-type"] == PROBLEM_MEDIA_TYPE
    body = response.json()
    assert body["type"] == type_uri
    assert body["title"] == title
    assert body["status"] == status
    assert body["detail"] == detail
    return body


def test_specific_error_has_its_type_and_extensions(client):
    response = client.get("/api/v1/demo/assignments/ps1")

    body = assert_problem(
        response,
        "urn:e2xgrader:assignment-not-found",
        404,
        "Assignment not found",
        "There is no assignment 'ps1'.",
    )
    assert body["assignment_id"] == "ps1"


@pytest.mark.parametrize("base", BASES)
def test_bases_are_about_blank_problems_with_their_status(client, base):
    error = BASES[base]

    response = client.get(f"/api/v1/demo/raise/{base}")

    assert_problem(
        response, "about:blank", error.status_code, error.title, "A sentence for the user."
    )


def test_api_error_itself_is_an_internal_error(client):
    response = client.get("/api/v1/demo/raise-api-error")

    assert_problem(response, INTERNAL_TYPE, 500, INTERNAL_TITLE, "A sentence for the user.")


def test_extensions_cannot_replace_standard_members():
    with pytest.raises(ValueError, match="status"):
        NotFound("A sentence for the user.", status=200)


def test_unknown_url_is_an_about_blank_problem(client):
    response = client.get("/api/v1/nothing")

    assert_problem(response, "about:blank", 404, "Not Found", "Not Found")


def test_wrong_method_is_a_problem_and_keeps_its_headers(client):
    response = client.get("/api/v1/demo/items")

    assert_problem(response, "about:blank", 405, "Method Not Allowed", "Method Not Allowed")
    assert response.headers["allow"] == "POST"


def test_invalid_input_is_a_problem_with_the_invalid_fields(client):
    response = client.post("/api/v1/demo/items", json={"name": "x", "points": "many"})

    body = assert_problem(response, VALIDATION_TYPE, 422, VALIDATION_TITLE, VALIDATION_DETAIL)
    [error] = body["errors"]
    assert error["loc"] == ["body", "points"]
    assert set(error) == {"loc", "msg", "type"}  # no "input": submitted values are not echoed


def test_unexpected_error_is_a_generic_problem(client):
    response = client.get("/api/v1/demo/crash")

    assert_problem(response, INTERNAL_TYPE, 500, INTERNAL_TITLE, INTERNAL_DETAIL)
    assert "internal secret" not in response.text
