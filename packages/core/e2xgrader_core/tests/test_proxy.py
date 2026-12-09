import sys
from importlib.metadata import entry_points

from e2xgrader_core.proxy import setup_e2xgrader


def _argument(command: list[str], option: str) -> str:
    return command[command.index(option) + 1]


def test_starts_the_service_with_the_same_python_on_a_unix_socket():
    settings = setup_e2xgrader()

    assert settings["command"][:3] == [sys.executable, "-m", "e2xgrader_core.service"]
    assert _argument(settings["command"], "--uds") == "{unix_socket}"
    assert settings["unix_socket"] is True


def test_strips_the_prefix_for_uvicorn_to_put_back():
    # uvicorn prepends --root-path to the path it receives; if the proxy
    # forwarded the full path too, the prefix would be doubled.
    assert setup_e2xgrader()["absolute_url"] is False


def test_has_no_launcher_entry():
    assert setup_e2xgrader()["launcher_entry"] == {"enabled": False}


def test_root_path_matches_the_entry_point_name():
    # The entry point's name is the URL segment jupyter-server-proxy serves.
    (entry_point,) = [
        ep
        for ep in entry_points(group="jupyter_serverproxy_servers")
        if ep.value == "e2xgrader_core.proxy:setup_e2xgrader"
    ]

    root_path = _argument(setup_e2xgrader()["command"], "--root-path")

    assert root_path == "{base_url}" + entry_point.name
