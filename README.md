# e2xgrader

JupyterLab extensions for creating, distributing and grading assignments.

## Installation

Choose **one** mode:

```bash
pip install "e2xgrader[teacher]"   # for teachers: create and grade assignments
pip install "e2xgrader[student]"   # for students: work on assignments
```

Never install both modes in the same environment. They change the JupyterLab
interface in different ways and do not work together.

`pip install e2xgrader` without a mode installs only the core and the built-in cells.

## Looking for the old e2xgrader?

Versions below 1.0 are the old Jupyter Notebook based e2xgrader.
To keep using it, pin the version: `pip install "e2xgrader<1"`.

## Packages

This repository is a monorepo. The `e2xgrader` package above only bundles these components:

| Package                  | Purpose                              |
| ------------------------ | ------------------------------------ |
| `e2xgrader_core`         | Shared core and API for cell plugins |
| `e2xgrader_choice_cells` | Single and multiple choice cells     |
| `e2xgrader_diagram_cell` | Diagram cell                         |
| `e2xgrader_student`      | Student interface                    |
| `e2xgrader_teacher`      | Teacher interface                    |

## Development

See `CONTRIBUTING.md` in the repository.
