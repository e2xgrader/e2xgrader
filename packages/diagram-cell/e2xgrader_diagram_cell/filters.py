from collections.abc import Callable
from typing import Any

from bs4 import BeautifulSoup

from .utils import is_diagram


def to_diagram_cell(context: dict[str, Any], source: str) -> str:
    """Convert a cell to a diagram cell.

    Args:
        context (Dict[str, Any]): The context dictionary.
        source (str): The source HTML string.
    Returns:
        str: The modified HTML string.
    """
    cell = context.get("cell", {})
    soup = BeautifulSoup(source, "html.parser")

    if not is_diagram(cell):  # if the cell does not match this type, just return source
        return source

    # todo: modify soup here to influence rendering of the cell

    return soup.prettify().replace("\n", "")


diagram_filter: tuple[str, Callable[[Any, str], str]] = (
    "diagram",
    to_diagram_cell,
)
