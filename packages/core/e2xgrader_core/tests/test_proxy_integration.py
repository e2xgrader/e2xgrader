"""The service through the real jupyter-server-proxy, under a hub-style base_url.

See docs/design/teacher-m3b-api-foundation.md §3.6. TestClient calls the app
directly and missed the M2 redirect bug (the proxy rewrites absolute
redirects). These tests take the real path: Jupyter server, the proxy, a Unix
socket and the service process (uvicorn with --root-path). Starting the
process takes a second or two.
"""

import importlib.util
import json
from urllib.parse import urljoin, urlparse

import pytest

from e2xgrader_core.service.exception_handlers import PROBLEM_MEDIA_TYPE
from e2xgrader_core.service.security import FRAME_ANCESTORS

pytestmark = pytest.mark.integration

BASE_URL = "/user/test/"
teacher_installed = importlib.util.find_spec("e2xgrader_teacher") is not None


@pytest.fixture
def jp_base_url():
    return BASE_URL


@pytest.fixture
def jp_server_config(jp_server_config):
    jp_server_config["ServerApp"]["jpserver_extensions"]["jupyter_server_proxy"] = True
    return jp_server_config


async def fetch(jp_fetch, *parts, **kwargs):
    # Proxy-start can take a moment; 3xx/4xx are results here, not errors.
    return await jp_fetch("e2xgrader", *parts, raise_error=False, request_timeout=60, **kwargs)


async def test_api_answers_through_the_proxy(jp_fetch):
    response = await fetch(jp_fetch, "api", "v1", "version")

    assert response.code == 200
    assert "version" in json.loads(response.body)


async def test_errors_are_problems_with_the_csp_through_the_proxy(jp_fetch):
    response = await fetch(jp_fetch, "api", "v1", "nothing")

    assert response.code == 404
    assert response.headers["Content-Type"] == PROBLEM_MEDIA_TYPE
    assert response.headers["Content-Security-Policy"] == FRAME_ANCESTORS


@pytest.mark.skipif(not teacher_installed, reason="needs the teacher feature installed")
async def test_feature_root_redirects_to_its_shell_under_the_base_url(jp_fetch):
    # The M2 bug: an absolute Location got the proxy prefix a second time.
    response = await fetch(jp_fetch, "teacher", follow_redirects=False)
    target = urljoin(response.effective_url, response.headers["Location"])

    assert response.code == 307
    # The whole path, not endswith(): the doubled URL ends the same way.
    assert urlparse(target).path == f"{BASE_URL}e2xgrader/teacher/"


@pytest.mark.skipif(not teacher_installed, reason="needs the teacher feature installed")
async def test_shell_knows_its_public_urls(jp_fetch):
    response = await fetch(jp_fetch, "teacher/", follow_redirects=False)

    assert response.code == 200
    page = response.body.decode()
    assert f'"baseUrl": "{BASE_URL}e2xgrader/teacher"' in page
    assert f'"apiUrl": "{BASE_URL}e2xgrader/api/v1"' in page
