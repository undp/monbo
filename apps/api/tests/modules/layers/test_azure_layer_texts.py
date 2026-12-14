"""The operator's layer-texts upload: only changed attributes files, under a lease,
never over a concurrent admin save. Fakes stand in for the share; no network."""

import json
import sys
import types

import pytest

from app.modules.layers import azure_layer_texts
from app.modules.layers.azure_layer_texts import _attributes_bytes, main, run
from tests.modules.layers.azure_fakes import FakeFile

ES = "CO/metadata/attributes/es/gfw.json"
EN = "CO/metadata/attributes/en/gfw.json"


def dirty(name="Pérdida de bosque"):
    return {
        "name": name,
        "alias": "GFW 2020-2023",
        "resolution": "30 x 30",
        "contentDate": "2000-2023",
        "publishDate": None,
    }


def cleaned(name="Pérdida de bosque"):
    return {"name": name, "alias": "GFW", "resolution": "30 x 30"}


class FakeShare:
    def __init__(self, files: dict[str, object]):
        registry = {"countries": [{"code": "CO"}]}
        self.files = {"countries.json": FakeFile(json.dumps(registry).encode())}
        self.files["CO/index.json"] = FakeFile(
            json.dumps([{"id": 0, "attributes_filename": "gfw.json"}]).encode()
        )
        for path, content in files.items():
            self.files[path] = FakeFile(json.dumps(content).encode())

    def get_file_client(self, path):
        return self.files[path]


def silent(_):
    pass


def share(es=None, en=None):
    return FakeShare({ES: es or dirty(), EN: en or dirty("Forest loss")})


def test_changed_files_are_uploaded_under_a_released_lease_in_the_store_format():
    fake = share()

    assert run(fake, dry_run=False, log=silent) == 0

    assert fake.files[ES].data == _attributes_bytes(cleaned())
    assert fake.files[EN].data == _attributes_bytes(cleaned("Forest loss"))
    assert "Pérdida" in fake.files[ES].data.decode("utf-8")
    for path in (ES, EN):
        assert fake.files[path].releases == 1 and not fake.files[path].leased


def test_an_already_clean_file_is_not_uploaded():
    fake = share(es=cleaned())

    assert run(fake, dry_run=False, log=silent) == 0

    assert fake.files[ES].uploads == 0
    assert fake.files[EN].uploads == 1


def test_a_dry_run_uploads_nothing_and_prints_the_changes():
    fake = share()
    printed = []

    assert run(fake, dry_run=True, log=printed.append) == 0

    assert fake.files[ES].uploads == 0 and fake.files[EN].uploads == 0
    assert "CO 0 es alias: 'GFW 2020-2023' -> 'GFW'" in printed


def test_an_admin_edit_between_download_and_upload_skips_that_file_only():
    fake = share()

    def admin_saves(file):
        file.etag = "admin"

    fake.files[ES].on_download = admin_saves
    printed = []

    assert run(fake, dry_run=False, log=printed.append) == 1

    assert fake.files[ES].uploads == 0 and not fake.files[ES].leased
    assert fake.files[EN].uploads == 1
    assert any(line.startswith(f"{ES}: not uploaded") for line in printed)


def test_a_stale_lease_is_reported_with_the_unlock_hint():
    fake = share()
    fake.files[ES].refuse_lease = True
    printed = []

    assert run(fake, dry_run=False, log=printed.append) == 1

    assert fake.files[EN].uploads == 1
    assert any(f"texts unlock {ES}" in line for line in printed)


def test_a_missing_file_is_a_warning_and_the_other_language_is_cleaned():
    fake = share()

    def not_found(_file):
        class ResourceNotFound(Exception):
            status_code = 404

        raise ResourceNotFound("The specified resource does not exist.")

    fake.files[EN].on_download = not_found
    printed = []

    assert run(fake, dry_run=False, log=printed.append) == 0

    assert any(line.startswith("Warning:") and "missing" in line for line in printed)
    assert fake.files[ES].uploads == 1 and fake.files[EN].uploads == 0


def test_an_unreadable_file_is_reported_and_counted():
    fake = share()
    fake.files[ES].data = b"[]"

    assert run(fake, dry_run=False, log=silent) == 1

    assert fake.files[ES].uploads == 0 and fake.files[EN].uploads == 1


def test_an_unreadable_index_is_reported_and_counted():
    fake = share()
    fake.files["CO/index.json"].data = b"{"
    printed = []

    assert run(fake, dry_run=False, log=printed.append) == 1

    assert any(line.startswith("CO: cannot read CO/index.json") for line in printed)


def test_an_unsafe_file_name_in_the_index_is_refused_before_any_path():
    fake = share()
    fake.files["CO/index.json"].data = json.dumps(
        [{"id": 0, "attributes_filename": "../x.json"}]
    ).encode()

    assert run(fake, dry_run=False, log=silent) == 1


def test_a_tombstone_is_skipped():
    fake = share()
    fake.files["CO/index.json"].data = json.dumps(
        [{"id": 0, "deleted": True, "attributes_filename": "gfw.json"}]
    ).encode()

    assert run(fake, dry_run=False, log=silent) == 0
    assert fake.files[ES].uploads == 0


@pytest.mark.parametrize(
    "path",
    [
        "CO/index.json",
        "CO/metadata/attributes/es/../x.json",
        "co/metadata/attributes/es/x.json",
    ],
)
def test_break_stale_lease_refuses_a_path_that_is_not_an_attributes_file(
    path, monkeypatch
):
    def never(*_args, **_kwargs):
        raise AssertionError("the SDK must not be reached")

    monkeypatch.setenv("AZURE_STORAGE_KEY", "key")
    sdk = types.ModuleType("azure.storage.fileshare")
    sdk.ShareServiceClient = never
    sdk.ShareLeaseClient = never
    errors = types.ModuleType("azure.core.exceptions")
    errors.AzureError = Exception
    for name, module in (
        ("azure", types.ModuleType("azure")),
        ("azure.core", types.ModuleType("azure.core")),
        ("azure.core.exceptions", errors),
        ("azure.storage", types.ModuleType("azure.storage")),
        ("azure.storage.fileshare", sdk),
    ):
        monkeypatch.setitem(sys.modules, name, module)

    with pytest.raises(SystemExit) as exit_info:
        main(["break-stale-lease", "--account", "a", "--share", "s", "--path", path])

    assert exit_info.value.code == 2


def test_the_share_path_is_built_only_from_a_valid_code_language_and_file():
    assert azure_layer_texts.share_attributes_path("CO", "es", "gfw.json") == ES
    for args in (("../", "es", "a.json"), ("CO", "fr", "a.json"), ("CO", "es", "../a")):
        with pytest.raises(ValueError):
            azure_layer_texts.share_attributes_path(*args)
