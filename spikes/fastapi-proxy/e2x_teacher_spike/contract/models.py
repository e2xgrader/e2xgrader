"""Domain models shared by all backends.

These are *our* vocabulary, shaped by what the UI needs. A backend translates
its own types into them, so nothing nbgrader-specific leaks past the contract.
"""

from datetime import datetime

from pydantic import BaseModel


class Course(BaseModel):
    course_id: str
    writable: bool
    """False in the read-only grader environment (course directory mounted read-only)."""


class Assignment(BaseModel):
    name: str
    duedate: datetime | None
    num_submissions: int
