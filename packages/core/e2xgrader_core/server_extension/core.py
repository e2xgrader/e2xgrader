from traitlets import default

from ..apps import AssignmentListApp, CourseInfoApp, E2xGraderApiApp, SharedMaterialsApp
from ..base import BaseExtension


class CoreExtension(BaseExtension):
    @default("apps")
    def _default_apps(self):
        return [E2xGraderApiApp, CourseInfoApp, SharedMaterialsApp, AssignmentListApp]


def load_jupyter_server_extension(server_app):
    server_app.log.info("Loading the e2xgrader core server extension.")
    CoreExtension(parent=server_app)
