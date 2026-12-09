from pydantic import BaseModel

from ..backend import BackendInfo, Course


class VersionsResponse(BaseModel):
    e2xgrader: str
    backend: BackendInfo


class ContextResponse(BaseModel):
    """The workspace's course and versions (docs/design/teacher-m3b-api-foundation.md §2.1).

    No ``actions``: whether the course is writable is a fact (``course.writable``),
    see §2.2 there.
    """

    course: Course
    versions: VersionsResponse
