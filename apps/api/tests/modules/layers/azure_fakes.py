"""Fakes of an Azure Files share, shared by the tests of the share commands."""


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
