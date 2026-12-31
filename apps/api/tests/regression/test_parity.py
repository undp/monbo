from tests.regression.parity import compare_clients


class _StubClient:
    def __init__(self, map_ids):
        self.map_ids = map_ids

    def get(self, path):
        assert path == "/maps"
        client = self

        class _Response:
            def raise_for_status(self):
                pass

            def json(self):
                return [{"id": i} for i in client.map_ids]

        return _Response()


def test_different_published_layers_are_reported():
    diffs = compare_clients(_StubClient([0, 1, 2]), _StubClient([0, 1]))

    assert diffs == ["Published layers differ: [0, 1, 2] vs [0, 1]"]
