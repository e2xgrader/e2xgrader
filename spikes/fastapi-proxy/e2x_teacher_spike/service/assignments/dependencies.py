from typing import Annotated

from fastapi import Depends

from ...contract import Assignment
from ..common.dependency_types import BackendDep, CourseDep
from .assembler import AssignmentAssembler


def get_assignment_assembler(course: CourseDep) -> AssignmentAssembler:
    return AssignmentAssembler(course)


def load_assignment(name: str, backend: BackendDep) -> Assignment:
    return backend.get_assignment(name)


AssignmentAssemblerDep = Annotated[AssignmentAssembler, Depends(get_assignment_assembler)]
LoadedAssignment = Annotated[Assignment, Depends(load_assignment)]
