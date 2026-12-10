from e2xgrader_core.service.backend import BackendDep, Course
from e2xgrader_core.service.problems import Problem
from fastapi import APIRouter, status

from ..backend import Assignment, TeacherBackendDep
from .actions import assignment_actions, collection_actions
from .schemas import (
    AssignmentCollectionResponse,
    AssignmentCreate,
    AssignmentResponse,
    AssignmentUpdate,
)

# Plain def endpoints: FastAPI runs them in its thread pool, so nbgrader
# cannot block the event loop.
router = APIRouter(prefix="/assignments", tags=["assignments"])

READ_ONLY = {403: {"model": Problem, "description": "The course is read-only"}}
NOT_FOUND = {404: {"model": Problem, "description": "No such assignment"}}


def _response(assignment: Assignment, course: Course) -> AssignmentResponse:
    return AssignmentResponse(
        **assignment.model_dump(), actions=assignment_actions(assignment, course)
    )


@router.get("")
def list_assignments(
    teacher: TeacherBackendDep, backend: BackendDep
) -> AssignmentCollectionResponse:
    course = backend.course()
    return AssignmentCollectionResponse(
        assignments=[_response(a, course) for a in teacher.list_assignments()],
        actions=collection_actions(course),
    )


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    responses={**READ_ONLY, 409: {"model": Problem, "description": "The assignment exists"}},
)
def create_assignment(
    body: AssignmentCreate, teacher: TeacherBackendDep, backend: BackendDep
) -> AssignmentResponse:
    created = teacher.create_assignment(body.name, body.duedate)
    return _response(created, backend.course())


@router.patch("/{name}", responses={**READ_ONLY, **NOT_FOUND})
def update_assignment(
    name: str, body: AssignmentUpdate, teacher: TeacherBackendDep, backend: BackendDep
) -> AssignmentResponse:
    updated = teacher.set_duedate(name, body.duedate)
    return _response(updated, backend.course())


@router.delete(
    "/{name}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={
        **READ_ONLY,
        **NOT_FOUND,
        409: {"model": Problem, "description": "Released, or has submissions"},
    },
)
def delete_assignment(name: str, teacher: TeacherBackendDep) -> None:
    teacher.delete_assignment(name)
