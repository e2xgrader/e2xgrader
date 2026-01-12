from logging import Logger
from typing import Optional, Tuple

from e2xgrader_core.base.grader import BaseGrader
from nbformat.notebooknode import NotebookNode


class DiagramGrader(BaseGrader):
    """
    Grader for diagram cells.
    """

    def determine_grade(
        self, cell: NotebookNode, log: Logger = None
    ) -> Tuple[Optional[float], float]:
        max_points = float(cell.metadata.get("nbgrader", {}).get("points"))

        # todo: determine grade here

        # Default to manual grading (None)
        return None, max_points


diagram_grader: Tuple[str, BaseGrader] = ("diagram", DiagramGrader())
