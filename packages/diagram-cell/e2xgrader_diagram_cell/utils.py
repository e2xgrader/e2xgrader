from e2xgrader_core.cells.e2xgrader import (
    get_e2xgrader_cell_type
)


def is_diagram(cell):
    """
    Check if the cell is a diagram cell.
    """
    return get_e2xgrader_cell_type(cell) == "diagram"
