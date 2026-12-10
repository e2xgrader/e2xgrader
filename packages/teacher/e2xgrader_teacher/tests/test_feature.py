from e2xgrader_core.service.features import load_features

from e2xgrader_teacher.service import STATIC_DIR, feature


def test_installed_entry_point_gives_the_teacher_feature():
    assert load_features()["teacher"] is feature


def test_app_is_served_from_the_vite_output():
    assert feature.app is not None
    assert feature.app.directory == STATIC_DIR
