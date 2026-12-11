#!/usr/bin/env python
# coding: utf-8

import sys
import os

from textwrap import dedent

from traitlets import default
from traitlets.config.application import catch_config_error
from jupyter_core.application import NoStart

import e2xgrader_core
# from .baseapp import nbgrader_aliases, nbgrader_flags
from . import (
    NbGrader,
    ValidateApp
)
from traitlets.traitlets import MetaHasTraits
from typing import List

# aliases = {}
# aliases.update(nbgrader_aliases)
# aliases.update({
# })

# flags = {}
# flags.update(nbgrader_flags)
# flags.update({
# })


class E2xGraderApp(NbGrader):

    name = u'e2xgrader'
    description = u'A system for assigning and grading notebooks'
    version = e2xgrader_core.__version__

    aliases = {}
    flags = {}

    examples = """
        The e2xgrader_core application is a system for assigning and grading notebooks.
        Each subcommand of this program corresponds to a different step in the
        grading process. In order to facilitate the grading pipeline, e2xgrader_core
        places some constraints on how the assignments must be structured. By
        default, the directory structure for the assignments must look like this:

            {nbgrader_step}/{student_id}/{assignment_id}/{notebook_id}.ipynb
        """

    subcommands = dict(
        validate=(
            ValidateApp,
            dedent(
                """
                Validate a notebook in an assignment. Intended for use by
                instructors and students.
                """
            ).strip()
        )
    )

    @default("classes")
    def _classes_default(self) -> List[MetaHasTraits]:
        return self.all_configurable_classes()

    @catch_config_error
    def initialize(self, argv: List[str] = None) -> None:
        super(NbGraderApp, self).initialize(argv)

    def start(self) -> None:
        # check: is there a subapp given?
        if self.subapp is None:
            print("No command given (run with --help for options). List of subcommands:\n")
            self.print_subcommands()

        # This starts subapps
        super(NbGraderApp, self).start()

    def print_version(self):
        print("Python version {}".format(sys.version))
        print("e2xgrader version {}".format(e2xgrader_core.__version__))


def main():
    NbGraderApp.launch_instance()
