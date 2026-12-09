import pytest
from fastapi import APIRouter
from fastapi.testclient import TestClient
from pydantic import BaseModel

from e2xgrader_core.errors import NotFound
from e2xgrader_core.service.app import create_app
from e2xgrader_core.service.exception_handlers import PROBLEM_MEDIA_TYPE
from e2xgrader_core.service.features import Feature
from e2xgrader_core.service.problems import Problem, ValidationProblem


class Item(BaseModel):
    name: str


@pytest.fixture
def app():
    router = APIRouter()

    @router.post("/items")
    def create_item(item: Item) -> Item:
        return item

    @router.get("/missing")
    def missing() -> None:
        raise NotFound("A sentence for the user.", assignment_id="ps1")

    return create_app({"demo": Feature(router=router)})


def ref(name: str) -> dict:
    return {"$ref": f"#/components/schemas/{name}"}


def test_problem_schemas_replace_fastapis_validation_error(app):
    schemas = app.openapi()["components"]["schemas"]

    assert {"Problem", "ValidationProblem"} <= schemas.keys()
    assert "HTTPValidationError" not in schemas


def test_feature_routes_declare_problems_as_problem_json(app):
    responses = app.openapi()["paths"]["/api/v1/demo/items"]["post"]["responses"]

    assert responses["422"]["content"] == {PROBLEM_MEDIA_TYPE: {"schema": ref("ValidationProblem")}}
    assert responses["default"]["content"] == {PROBLEM_MEDIA_TYPE: {"schema": ref("Problem")}}
    assert responses["200"]["content"] == {"application/json": {"schema": ref("Item")}}


def test_core_routes_declare_problems_too(app):
    responses = app.openapi()["paths"]["/api/v1/version"]["get"]["responses"]

    assert responses["default"]["content"] == {PROBLEM_MEDIA_TYPE: {"schema": ref("Problem")}}


def test_document_is_stable_across_calls(app):
    assert app.openapi() == app.openapi()


def test_sent_problems_match_the_documented_models(app):
    # Authorization: exempt from the XSRF check, which test_xsrf.py covers.
    client = TestClient(app, headers={"Authorization": "token test"})

    invalid = client.post("/api/v1/demo/items", json={})
    missing = client.get("/api/v1/demo/missing")

    ValidationProblem.model_validate(invalid.json())
    problem = Problem.model_validate(missing.json())
    assert problem.model_extra == {"assignment_id": "ps1"}
