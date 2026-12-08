"""Which conditions each action needs.

There are no roles inside a grader server: the only restriction is the
read-only grader environment, so every write action follows ``course.writable``.
"""

from ...contract import Course
from .models import AssignmentActions, AssignmentCollectionActions


def assignment_actions(course: Course) -> AssignmentActions:
    return AssignmentActions(view=True, edit=course.writable)


def assignment_collection_actions(course: Course) -> AssignmentCollectionActions:
    return AssignmentCollectionActions(create=course.writable)
