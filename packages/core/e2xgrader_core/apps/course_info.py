import json

from nbgrader.utils import get_username
from tornado import web

from ..base import BaseApp, E2xApiHandler


class CourseInfoHandler(E2xApiHandler):
    @web.authenticated
    def get(self):
        self.finish(
            json.dumps(
                dict(
                    course_id=self.api.coursedir.course_id,
                    root=self.api.coursedir.root,
                    username=get_username(),
                )
            )
        )


class CourseInfoApp(BaseApp):
    def load_app(self):
        self.log.info("Loading the e2xgrader CourseInfo app.")
        # Old Tornado routes live under e2xgrader-legacy/ until the service replaces
        # them; e2xgrader/ belongs to the service (docs/design/teacher-m1-mode-wiring.md).
        self.add_handlers(
            [
                (r"e2xgrader-legacy/api/course-info", CourseInfoHandler),
            ]
        )
