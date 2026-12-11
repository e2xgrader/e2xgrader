from .common import BaseMetadataValidator, metadata_key, nbgrader_metadata_key
from .v0 import MetadataValidatorV0
from jsonschema import ValidationError
from nbformat.notebooknode import NotebookNode
import re
import uuid

class MetadataValidatorV0_1(BaseMetadataValidator):
    schema_version = "0.1"
    grade_ids = dict()
    tasks = {}
    grade_id_regex = re.compile(r"^(?:test_)?([A-Za-z0-9_]+?)(?:_Description\d+)?$")

    def __init__(self) -> None:
        super().__init__()
        self.v0 = MetadataValidatorV0()

    def _upgrade_v0_to_v0_1(self, cell: NotebookNode) -> NotebookNode:
        if not nbgrader_metadata_key in cell.metadata:
            return cell                                                                 # cell does not belong to a task nothing to upgrade

        nbgrader_meta = cell.metadata[nbgrader_metadata_key]
        meta = cell.metadata[metadata_key] if metadata_key in cell.metadata else {}
        meta['schema_version'] = self.schema_version

        if 'grade_id' in nbgrader_meta:                                                 # if a cell has a grade_id its task-metadata shall be set
            meta['task'] = self.tasks[                                                  # get the task_metadata by the task_id
                    self.grade_ids[self._to_clean_grade_id(nbgrader_meta['grade_id'])   # retrieve the task_id by the grade_id
                ]
            ]

        cell.metadata[metadata_key] = meta
        return cell

    def upgrade_notebook_metadata(self, nb: NotebookNode) -> NotebookNode:
        self.tasks = {}
        self.grade_ids = {}

        for cell in nb.cells:
            self._extract_grade_id(cell) # identifies every tasks by its grade_id

        for grade_id in sorted(self.grade_ids.keys(), key=len, reverse=True): # iterate through all grade_ids and find their immediate parent
            parent_grade_id = self._find_parent_grade_id(str(grade_id))
            if parent_grade_id is not None:
                task_id = self.grade_ids[grade_id]
                self.tasks[task_id]['parent_id'] = self.grade_ids[parent_grade_id]                          # set parent task_id
                self.tasks[task_id]['name'] = self.tasks[task_id]['name'].removeprefix(parent_grade_id)     # remove prefixed parent grade_id from the task name

        for cell in nb.cells:
            self.upgrade_cell_metadata(cell)
        return nb

    def upgrade_cell_metadata(self, cell: NotebookNode) -> NotebookNode:
        if metadata_key not in cell.metadata:
            return cell

        if 'schema_version' not in cell.metadata[metadata_key]:
            cell.metadata[metadata_key]['schema_version'] = "0.1"
            return self._upgrade_v0_to_v0_1(cell)

        return cell

    def _extract_grade_id(self, cell: NotebookNode) -> None:
        if not nbgrader_metadata_key in cell.metadata:
            return

        clean_grade_id = self._to_clean_grade_id(cell.metadata[nbgrader_metadata_key]['grade_id'])
        if not clean_grade_id in self.grade_ids:     # if a grade_id was not found before add it as a new task
            self._add_task(clean_grade_id)

    def _add_task(self, clean_grade_id: str) -> None:
        task_id = uuid.uuid4()  # assign a new uuidv4 to the task
        task_color = self._get_next_color()
        self.grade_ids[clean_grade_id] = task_id
        self.tasks[task_id] = {
            'id': task_id,
            'name': clean_grade_id,
            'parent_id': None,
            'color': task_color,
            'is_light_color': self._is_light_color(task_color)
        }

    def _to_clean_grade_id(self, grade_id: str) -> str:
        matches = self.grade_id_regex.search(grade_id)
        return matches[0] if matches else grade_id

    def _get_next_color(self) -> str:
        return '#20ffff' #todo implement colors

    def _is_light_color(self, color: str) -> bool:
        return True #todo implement perceived brightness

    def _find_parent_grade_id(self, grade_id: str) -> str|None:
        parents = [x for x in self.grade_ids.keys() if grade_id.startswith(x) and grade_id != x]    # find all grade_ids that are a prefix of the current grade_id and exclude itself
        if len(parents) == 0:                                                                       # if no parents where found return None
            return None
        return str(max(parents, key=len))                                                           # return the longest prefix as it has to be the immediate parent
