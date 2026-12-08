from datetime import datetime

from pydantic import BaseModel

from ...contract import Assignment
from ..actions import AssignmentActions, AssignmentCollectionActions


class AssignmentResponse(Assignment):
    actions: AssignmentActions


class AssignmentCollectionResponse(BaseModel):
    assignments: list[AssignmentResponse]
    actions: AssignmentCollectionActions


class AssignmentUpdate(BaseModel):
    """Request body for changing an assignment. ``null`` removes the due date."""

    duedate: datetime | None
