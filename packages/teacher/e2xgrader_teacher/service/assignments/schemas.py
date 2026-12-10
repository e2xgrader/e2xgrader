"""Request and response models of /api/v1/teacher/assignments.

docs/design/teacher-m4-assignments.md §2.
"""

from e2xgrader_core.service.backend import ASSIGNMENT_NAME
from pydantic import AwareDatetime, BaseModel, Field

from ..backend import Assignment


class AssignmentActions(BaseModel):
    """What the teacher can do with one assignment (teacher-mode D5)."""

    update: bool
    delete: bool
    generate: bool  # docs/design/teacher-m5a-jobs.md §3.1


class AssignmentResponse(Assignment):
    actions: AssignmentActions


class AssignmentCollectionActions(BaseModel):
    create: bool


class AssignmentCollectionResponse(BaseModel):
    assignments: list[AssignmentResponse]
    actions: AssignmentCollectionActions


class AssignmentCreate(BaseModel):
    # Anchored: like JSON Schema's, pydantic's pattern matches anywhere in the string.
    name: str = Field(pattern=f"^{ASSIGNMENT_NAME.pattern}$", examples=["week-03"])
    # Aware: a due date without a time zone would be ambiguous.
    duedate: AwareDatetime | None = None


class AssignmentUpdate(BaseModel):
    """``duedate: null`` removes the due date. Required, so clearing is explicit."""

    duedate: AwareDatetime | None
