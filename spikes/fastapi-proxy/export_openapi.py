"""Export the OpenAPI document without a running server or a course.

Unlike e2x-course-hub's script, this needs no hand-kept router list:
``create_app`` is a factory, so it is called with a backend that is never used.
"""

import json
import sys
from pathlib import Path

from e2x_teacher_spike.service.app import create_app


class _UnusedBackend:
    """Schema generation never calls the backend."""


def main() -> None:
    destination = Path(sys.argv[1] if len(sys.argv) > 1 else "openapi.json")
    app = create_app(backend=_UnusedBackend())  # type: ignore[arg-type]
    destination.write_text(json.dumps(app.openapi(), indent=2) + "\n")
    print(f"Wrote {destination}")


if __name__ == "__main__":
    main()
