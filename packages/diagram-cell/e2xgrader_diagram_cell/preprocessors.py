from typing import Tuple, Type

from nbconvert.exporters.exporter import ResourcesDict
from nbformat.notebooknode import NotebookNode
from nbgrader.preprocessors import ClearSolutions


class DiagramCellPreprocessor:
    @staticmethod
    def clear_solutions(
        preprocessor: ClearSolutions,
        cell: NotebookNode,
        resources: ResourcesDict,
        cell_index: int,
    ) -> Tuple[NotebookNode, ResourcesDict]:
        """
        Preprocess a cell to clear solutions.

        Args:
            preprocessor (ClearSolutions): The preprocessor instance.
            cell (NotebookNode): The cell to preprocess.
            resources (ResourcesDict): The resources dictionary.
            cell_index (int): The index of the cell.

        Returns:
            Tuple[NotebookNode, ResourcesDict]: The preprocessed cell and resources.
        """

        # todo: reset input here
        if cell.attachments.get("diagram.png"):
            del cell.attachments["diagram.png"]

        return cell, resources


diagram_preprocessor: Tuple[str, Type] = ("diagram", DiagramCellPreprocessor)
