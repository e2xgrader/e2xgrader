from fastapi import APIRouter

from ..common.dependency_types import BackendDep
from .dependencies import AssignmentAssemblerDep, LoadedAssignment
from .schemas import AssignmentCollectionResponse, AssignmentResponse, AssignmentUpdate

# Plain `def` endpoints on purpose: nbgrader blocks, and FastAPI runs sync
# endpoints in its thread pool instead of on the event loop.
router = APIRouter(prefix="/assignments", tags=["Assignments"])


@router.get("", response_model=AssignmentCollectionResponse)
def list_assignments(
    backend: BackendDep, assembler: AssignmentAssemblerDep
) -> AssignmentCollectionResponse:
    return assembler.collection(backend.list_assignments())


@router.get("/{name}", response_model=AssignmentResponse)
def get_assignment(
    assignment: LoadedAssignment, assembler: AssignmentAssemblerDep
) -> AssignmentResponse:
    return assembler.detail(assignment)


@router.patch("/{name}", response_model=AssignmentResponse)
def update_assignment(
    name: str, body: AssignmentUpdate, backend: BackendDep, assembler: AssignmentAssemblerDep
) -> AssignmentResponse:
    return assembler.detail(backend.set_duedate(name, body.duedate))
