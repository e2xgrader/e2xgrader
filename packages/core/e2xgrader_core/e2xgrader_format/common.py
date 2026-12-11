import re
import json
import os
import jsonschema

from traitlets.config import LoggingConfigurable
from nbformat.notebooknode import NotebookNode

metadata_key = 'extended_cell'
nbgrader_metadata_key = 'nbgrader'

root = os.path.dirname(__file__)

class SchemaMismatchError(Exception):

    def __init__(self, message, actual_version, expected_version):
        super(SchemaMismatchError, self).__init__(message)
        self.actual_version = actual_version
        self.expected_version = expected_version


class SchemaTooOldError(SchemaMismatchError):
    pass


class SchemaTooNewError(SchemaMismatchError):
    pass

class InvalidVersionError(Exception):

    def __init__(self, message, actual_version):
        super(InvalidVersionError, self).__init__(message)
        self.actual_version = actual_version

class BaseMetadataValidator(LoggingConfigurable):
    version_pattern = re.compile(r"^(?:0|[1-9][\d]*)(?:\.(?:0|[1-9][\d]*))?$")

    def __init__(self) -> None:
        with open(os.path.join(root, "v{:d}.json".format(self.schema_version)), "r") as fh:
            self.schema = json.loads(fh.read())

    def upgrade_notebook_metadata(self, nb: NotebookNode) -> NotebookNode:
        for cell in nb.cells:
            self.upgrade_cell_metadata(cell)
        return nb

    def upgrade_cell_metadata(self, cell: NotebookNode) -> NotebookNode:  # pragma: no cover
        raise NotImplementedError("this method must be implemented by subclasses")

    def validate_cell(self, cell: NotebookNode) -> None:
        if metadata_key not in cell.metadata:
            return
        schema = cell.metadata[metadata_key].get('schema_version', 0)

        version_difference = self._compare_versions(schema, self.schema_version)

        if version_difference < 0:
            raise SchemaTooOldError(
                "Outdated schema version: {} (expected {})".format(schema, self.schema_version),
                schema, self.schema_version)
        elif version_difference > 0:
            raise SchemaTooNewError(
                "Schema version is too new: {} (expected {})".format(schema, self.schema_version),
                schema, self.schema_version)
        jsonschema.validate(cell.metadata[metadata_key], self.schema)

    def validate_nb(self, nb: NotebookNode) -> None:
        for cell in nb.cells:
            self.validate_cell(cell)

    def _compare_versions(self, version_a, version_b):
        v_a = self._extract_version_numbers(version_a)
        v_b = self._extract_version_numbers(version_b)

        if v_a[0] < v_b[0]:
            return -1
        elif v_a[0] > v_b[0]:
            return 1
        else:
            if v_a[1] < v_b[1]:
                return -1
            elif v_a[1] > v_b[1]:
                return 1
            else:
                return 0

    def _extract_version_numbers(self, version: str) -> Tuple[int, int]:
        self._validate_version(version)
        parts = version.split(".")
        if len(parts) == 1: #if no sub-version was specified, use 0 instead
            parts.append(0)
        return tuple(int(parts[0]), int(parts[1]))

    def _validate_version(self, version):
        if not self.version_pattern.match(version):
            raise InvalidVersionError('The version string does not match the pattern for version strings!', version)
