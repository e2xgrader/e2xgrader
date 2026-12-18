from .common import BaseMetadataValidator, metadata_key, nbgrader_metadata_key
from .v0 import MetadataValidatorV0
from nbformat.notebooknode import NotebookNode
from nbgrader.utils import is_solution
import re
import uuid

TASK_COLORS = [
    '#EF5350',
    '#F06292',
    '#BA68C8',
    '#7E57C2',
    '#5C6BC0',
    '#42A5F5',
    '#81D4FA',
    '#4DD0E1',
    '#4DB6AC',
    '#66BB6A',
    '#9CCC65',
    '#D4E157',
    '#FFEE58',
    '#FFCA28',
    '#FFA726',
    '#FF7043'
]

PERCEIVED_COLOR_RED_FACTOR = 0.2126
PERCEIVED_COLOR_GREEN_FACTOR = 0.7152
PERCEIVED_COLOR_BLUE_FACTOR = 0.0722

class MetadataValidatorV0_1(BaseMetadataValidator):
    schema_version = "0.1"
    solution_grade_ids = dict()
    tasks = dict()
    parent_grade_ids = dict()
    grade_id_regex = re.compile(r"^test_([A-Za-z0-9_\-]+?)\d+$|^([A-Za-z0-9_\-]+?)_Description\d+$|^([A-Za-z0-9_\-]+)$")
    hex_color_regex = re.compile(r"^#([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$", flags=re.IGNORECASE)
    task_color_index = -1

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
            grade_id = self._to_clean_grade_id(nbgrader_meta['grade_id'])
            if grade_id in self.solution_grade_ids:
                meta['task'] = self.tasks[                  # get the task_metadata by the task_id
                        self.solution_grade_ids[grade_id]   # retrieve the task_id by the grade_id
                    ]
            elif grade_id in self.parent_grade_ids:
                meta['task'] =  self.tasks[                 # get the task_metadata by the task_id
                    self.parent_grade_ids[grade_id]         # retrieve the task_id by the grade_id
                ]

        if meta['task']['parent_id'] is None:               # remove parent_id if it is None, as the JSON-schema expects it to be string or undefined (otherwise it would be serialized as null)
            del meta['task']['parent_id']

        cell.metadata[metadata_key] = meta
        return cell

    def upgrade_notebook_metadata(self, nb: NotebookNode) -> NotebookNode:
        self.tasks = {}
        self.solution_grade_ids = {}
        self.parent_grade_ids = {}

        for cell in nb.cells:
            if is_solution(cell):
                self._extract_grade_id(cell) # identifies every task by its grade_id

        for grade_id in sorted(self.solution_grade_ids.keys(), key=len, reverse=True): # iterate through all grade_ids and find their immediate parent
            parents = []

            for cell in nb.cells:
                if nbgrader_metadata_key in cell.metadata and not is_solution(cell):
                    potential_parent_grade_id = self._to_clean_grade_id(cell.metadata[nbgrader_metadata_key]['grade_id'])
                    if potential_parent_grade_id != str(grade_id) and str(grade_id) in potential_parent_grade_id:
                        parents.append(potential_parent_grade_id)

            if len(parents) > 1:
                raise Exception(f'more than one potential parent found for grade_id {grade_id} : {parents}')
            elif len(parents) == 1:
                if parents[0] not in self.parent_grade_ids:
                    task_id = str(uuid.uuid4())
                    task_color = self._get_next_color()
                    self.tasks[task_id] = {
                        'id': task_id,
                        'name': parents[0],
                        'parent_id': None,
                        'color': task_color,
                        'is_light_color': self._is_light_color(task_color)
                    }
                    self.parent_grade_ids[parents[0]] = task_id
                else:
                    task_id = self.parent_grade_ids[parents[0]]

                self.tasks[self.solution_grade_ids[grade_id]]['parent_id'] = task_id

        for cell in nb.cells:
            self.upgrade_cell_metadata(cell)

        return nb

    def upgrade_cell_metadata(self, cell: NotebookNode) -> NotebookNode:
        if nbgrader_metadata_key not in cell.metadata: # if a cell does not have nbgrader metadata it will not be an e2xgrader cell
            return cell

        if metadata_key not in cell.metadata:
            if cell.metadata[nbgrader_metadata_key]['grade_id'] is not None:                            # if a cell has a grade_id it maybe should get e2xgrader-metadata
                grade_id = self._to_clean_grade_id(cell.metadata[nbgrader_metadata_key]['grade_id'])
                if grade_id in self.solution_grade_ids or grade_id in self.parent_grade_ids:            # check if the cell was identified as a task
                    cell.metadata[metadata_key] = {}
                else:
                    return cell
            else:
                return cell

        if 'schema_version' not in cell.metadata[metadata_key]:
            cell.metadata[metadata_key]['schema_version'] = "0.1"
            return self._upgrade_v0_to_v0_1(cell)

        return cell

    def _extract_grade_id(self, cell: NotebookNode) -> None:
        if nbgrader_metadata_key not in cell.metadata or cell.metadata[nbgrader_metadata_key]['grade_id'] is None:
            return

        clean_grade_id = self._to_clean_grade_id(cell.metadata[nbgrader_metadata_key]['grade_id'])

        if not clean_grade_id in self.solution_grade_ids:     # if a grade_id was not found before add it as a new task
            self._add_task(clean_grade_id)

    def _add_task(self, clean_grade_id: str) -> None:
        task_id = str(uuid.uuid4())  # assign a new uuidv4 to the task
        task_color = self._get_next_color()
        self.solution_grade_ids[clean_grade_id] = task_id
        self.tasks[task_id] = {
            'id': task_id,
            'name': clean_grade_id,
            'parent_id': None,
            'color': task_color,
            'is_light_color': self._is_light_color(task_color)
        }

    def _to_clean_grade_id(self, grade_id: str) -> str:
        matches = self.grade_id_regex.search(grade_id)
        if matches:
            if matches.group(1):
                return matches.group(1)
            elif matches.group(2):
                return matches.group(2)
            elif matches.group(3):
                return matches.group(3)

        return grade_id

    def _get_next_color(self) -> str:
        self.task_color_index += 1
        if self.task_color_index >= len(TASK_COLORS):
            self.task_color_index = 0

        return TASK_COLORS[self.task_color_index]

    def _is_light_color(self, color: str) -> bool:
        color_matches = self.hex_color_regex.search(color)
        if color_matches and color_matches.group(1) and color_matches.group(2) and color_matches.group(3):
            return ((int(color_matches.group(1), 16) * PERCEIVED_COLOR_RED_FACTOR
                    + int(color_matches.group(2), 16) * PERCEIVED_COLOR_GREEN_FACTOR
                    + int(color_matches.group(3), 16) * PERCEIVED_COLOR_BLUE_FACTOR)
                    >= 128)
        return True # if the color could not be read, assume it to be a light color as a fallback

    def _find_parent_grade_id(self, grade_id: str) -> str|None:
        parents = [x for x in self.solution_grade_ids.keys() if grade_id.startswith(x) and grade_id != x]    # find all grade_ids that are a prefix of the current grade_id and exclude itself
        if len(parents) == 0:                                                                       # if no parents where found return None
            return None
        return str(max(parents, key=len))                                                           # return the longest prefix as it has to be the immediate parent
