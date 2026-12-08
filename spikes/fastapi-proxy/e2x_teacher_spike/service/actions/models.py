"""What the user can do, per resource. Drives the UI only; backends enforce."""

from pydantic import BaseModel


class AssignmentActions(BaseModel):
    view: bool
    edit: bool


class AssignmentCollectionActions(BaseModel):
    create: bool
