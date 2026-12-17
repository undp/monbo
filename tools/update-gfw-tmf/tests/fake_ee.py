import types


class Node:
    """An Earth Engine expression node that records how it was built."""

    def __init__(self, method, args=(), kwargs=None, parent=None):
        self.method = method
        self.args = args
        self.kwargs = kwargs or {}
        self.parent = parent

    def __getattr__(self, name):
        if name.startswith("__"):
            raise AttributeError(name)

        def call(*args, **kwargs):
            return Node(name, args, kwargs, self)

        return call

    def chain(self):
        node, nodes = self, []
        while node is not None:
            nodes.append(node)
            node = node.parent
        return list(reversed(nodes))

    def methods(self):
        return [node.method for node in self.chain()]


def build_ee():
    ee = types.ModuleType("ee")
    ee.Image = lambda asset_id: Node("Image", (asset_id,))
    ee.ImageCollection = lambda asset_id: Node("ImageCollection", (asset_id,))
    ee.Feature = lambda geometry: Node("Feature", (geometry,))
    ee.Reducer = Node("Reducer")
    ee.FeatureCollection = lambda asset_id: Node("FeatureCollection", (asset_id,))
    ee.Filter = Node("Filter")
    ee.Initialize = lambda **kwargs: None
    return ee
