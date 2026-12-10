"""The operator's periods upload: only changed indexes, under a lease, never over a
concurrent admin save. Fakes stand in for the share; no network."""

import json

import pytest

from app.modules.layers.azure_periods import IndexLeased, publish_index, run


def layer(layer_id=3, attributes="ideam.json", **overrides):
    return {
        "id": layer_id,
        "attributes_filename": attributes,
        "baseline": "2020",
        "compared_against": "2023",
        **overrides,
    }


class FakeLease:
    def __init__(self, file):
        self.file = file

    def release(self):
        self.file.leased = False
        self.file.releases += 1


class FakeDownload:
    def __init__(self, data):
        self.data = data

    def readall(self):
        return self.data


class FakeFile:
    def __init__(self, data):
        self.data = data
        self.etag = "v1"
        self.leased = False
        self.releases = 0
        self.uploads = 0
        self.refuse_lease = False
        self.fail_upload = False
        self.on_download = None

    def get_file_properties(self):
        return type("Properties", (), {"etag": self.etag})()

    def download_file(self):
        data = self.data
        if self.on_download is not None:
            self.on_download(self)
        return FakeDownload(data)

    def acquire_lease(self):
        if self.refuse_lease:

            class LeaseAlreadyPresent(Exception):
                status_code = 409
                error_code = "LeaseAlreadyPresent"

            raise LeaseAlreadyPresent("There is already a lease present.")
        assert not self.leased
        self.leased = True
        return FakeLease(self)

    def upload_file(self, data, lease=None):
        assert lease is not None and lease.file is self
        if self.fail_upload:
            raise OSError("upload failed")
        self.data = data
        self.etag = "v2"
        self.uploads += 1


class FakeShare:
    def __init__(self, indexes: dict[str, list[dict]]):
        registry = {"countries": [{"code": code} for code in indexes]}
        self.files = {"countries.json": FakeFile(json.dumps(registry).encode())}
        for code, entries in indexes.items():
            self.files[f"{code}/index.json"] = FakeFile(json.dumps(entries).encode())

    def get_file_client(self, path):
        return self.files[path]

    def index(self, code):
        return self.files[f"{code}/index.json"]


def silent(_):
    pass


def test_a_changed_index_is_uploaded_under_the_lease_in_the_store_format():
    share = FakeShare({"CO": [layer()]})

    assert run(share, dry_run=False, log=silent) == 0

    uploaded = share.index("CO").data
    expected = [layer(period_start="2020-01-01", period_end="2023-12-31")]
    assert uploaded == (json.dumps(expected, indent=2) + "\n").encode()
    assert share.index("CO").releases == 1 and not share.index("CO").leased


def test_an_unchanged_country_is_not_uploaded():
    done = layer(period_start="2020-01-01", period_end="2023-12-31")
    share = FakeShare({"CO": [done], "EC": [layer()]})

    assert run(share, dry_run=False, log=silent) == 0

    assert share.index("CO").uploads == 0
    assert share.index("EC").uploads == 1


def test_a_dry_run_uploads_nothing_and_prints_the_changes():
    share = FakeShare({"CO": [layer()]})
    printed = []

    assert run(share, dry_run=True, log=printed.append) == 0

    assert share.index("CO").uploads == 0
    assert printed == [
        "CO 3 period_start: null -> 2020-01-01",
        "CO 3 period_end: null -> 2023-12-31",
    ]


def test_an_admin_edit_between_download_and_upload_skips_that_country_only():
    share = FakeShare({"CO": [layer()], "EC": [layer()]})

    def admin_saves(file):
        file.etag = "admin"

    share.index("CO").on_download = admin_saves
    printed = []

    assert run(share, dry_run=False, log=printed.append) == 1

    assert share.index("CO").uploads == 0
    assert share.index("EC").uploads == 1
    assert not share.index("CO").leased
    assert any(line.startswith("CO: not uploaded") for line in printed)


def test_a_stale_lease_is_reported_with_the_unlock_hint_and_the_others_go_on():
    share = FakeShare({"CO": [layer()], "EC": [layer()]})
    share.index("CO").refuse_lease = True
    printed = []

    assert run(share, dry_run=False, log=printed.append) == 1

    assert share.index("EC").uploads == 1
    assert share.index("EC").releases == 1
    assert any("periods unlock CO" in line for line in printed)


def test_publish_raises_leased_with_the_unlock_hint():
    share = FakeShare({"CO": [layer()]})
    share.index("CO").refuse_lease = True

    with pytest.raises(IndexLeased, match="periods unlock CO"):
        publish_index(share, "CO", "v1", [layer()])


def test_the_lease_is_released_when_the_upload_fails():
    share = FakeShare({"CO": [layer()]})
    share.index("CO").fail_upload = True

    with pytest.raises(OSError):
        run(share, dry_run=False, log=silent)

    assert share.index("CO").releases == 1 and not share.index("CO").leased


def test_a_country_code_that_is_not_a_folder_name_is_refused():
    share = FakeShare({"CO": [layer()]})

    with pytest.raises(ValueError):
        publish_index(share, "../x", "v1", [])


@pytest.mark.parametrize("content", [b"{", b'{"a": 1}', b"[1]"])
def test_an_unreadable_index_is_reported_and_the_next_country_is_uploaded(content):
    share = FakeShare({"CO": [layer()], "EC": [layer()]})
    share.index("CO").data = content
    printed = []

    assert run(share, dry_run=False, log=printed.append) == 1

    assert share.index("CO").uploads == 0
    assert share.index("EC").uploads == 1
    assert any(line.startswith("CO: cannot read CO/index.json") for line in printed)


def test_a_registered_code_that_is_not_a_folder_name_is_refused_before_any_path():
    share = FakeShare({"CO": [layer()]})
    share.files["countries.json"].data = json.dumps(
        {"countries": [{"code": "../x"}]}
    ).encode()
    requested = []
    get_file_client = share.get_file_client

    def spy(path):
        requested.append(path)
        return get_file_client(path)

    share.get_file_client = spy

    with pytest.raises(ValueError, match="Invalid country code"):
        run(share, dry_run=False, log=silent)

    assert requested == ["countries.json"]


def test_a_tombstone_is_published_unchanged_next_to_a_layer_to_fill():
    tombstone = {"id": 4, "deleted": True}
    share = FakeShare({"CO": [tombstone, layer()]})

    assert run(share, dry_run=False, log=silent) == 0

    uploaded = json.loads(share.index("CO").data)
    assert uploaded[0] == tombstone
    assert uploaded[1]["period_start"] == "2020-01-01"
