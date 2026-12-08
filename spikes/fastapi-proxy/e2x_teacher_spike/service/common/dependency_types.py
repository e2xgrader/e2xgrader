from typing import Annotated

from fastapi import Depends

from ...contract import Backend, Course
from .dependencies import get_backend, get_course

BackendDep = Annotated[Backend, Depends(get_backend)]
CourseDep = Annotated[Course, Depends(get_course)]
