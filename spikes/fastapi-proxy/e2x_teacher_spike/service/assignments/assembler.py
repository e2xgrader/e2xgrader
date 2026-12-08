from ...contract import Assignment, Course
from ..actions import assignment_actions, assignment_collection_actions
from .schemas import AssignmentCollectionResponse, AssignmentResponse


class AssignmentAssembler:
    """Turns contract models into API responses, adding the actions."""

    def __init__(self, course: Course):
        self.course = course

    def detail(self, assignment: Assignment) -> AssignmentResponse:
        return AssignmentResponse(
            **assignment.model_dump(), actions=assignment_actions(self.course)
        )

    def collection(self, assignments: list[Assignment]) -> AssignmentCollectionResponse:
        return AssignmentCollectionResponse(
            assignments=[self.detail(a) for a in assignments],
            actions=assignment_collection_actions(self.course),
        )
