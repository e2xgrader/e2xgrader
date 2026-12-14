import traceback

from jsonschema import ValidationError

from ..e2xgrader_format import MetadataValidator
from nbgrader.preprocessors import NbGraderPreprocessor
from nbformat.notebooknode import NotebookNode
from typing import Dict, Tuple

class CheckE2xCellMetadata(NbGraderPreprocessor):
    """A preprocessor for checking that grade ids are unique."""

    def preprocess(self, nb: NotebookNode, resources: Dict) -> Tuple[NotebookNode, Dict]:
        try:
            print('validating notebook')
            MetadataValidator().validate_nb(nb)
        except ValidationError:
            self.log.error(traceback.format_exc())
            msg = "Notebook failed to validate; the e2xgrader metadata may be corrupted."
            self.log.error(msg)
            raise ValidationError(msg)

        return nb, resources
