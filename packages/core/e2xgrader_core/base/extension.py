from jinja2 import Environment, FileSystemLoader
from jupyter_server.serverapp import ServerApp
from traitlets import List, Type
from traitlets.config import Application

from ..utils import get_nbgrader_config
from .app import BaseApp


class BaseExtension(Application):
    apps = List(
        trait=Type(klass=BaseApp),
        default_value=[],
    ).tag(config=True)

    def __init__(self, parent: ServerApp, **kwargs):
        super().__init__(parent=parent, **kwargs)
        self.server_app = parent
        self.log = parent.log
        self.config = get_nbgrader_config()
        self.log.info(self.apps)
        self.initialize_jinja_environment()
        self.initialize_apps()

    def initialize_apps(self):
        for app in self.apps:
            app(parent=self.server_app).load_app()

    def initialize_jinja_environment(self):
        self.server_app.web_app.settings["e2xgrader"] = dict(
            jinja_env=Environment(loader=FileSystemLoader([]))
        )
