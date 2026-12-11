from .common import BaseMetadataValidator
from nbformat.notebooknode import NotebookNode

class MetadataValidatorV0(BaseMetadataValidator):
    schema_version = 0

    def __init__(self) -> None:
        super().__init__()

    def upgrade_cell_metadata(self, cell: NotebookNode) -> NotebookNode:
        return cell
