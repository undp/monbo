import http.server
import io
import json
import threading
import zipfile
from pathlib import Path

import geopandas as gpd
import pyogrio
import pytest
import rasterio
from fastapi.testclient import TestClient
from rasterio.drivers import raster_driver_extensions
from shapely import wkt
from shapely.geometry import MultiPolygon, Point, Polygon

from app.config import gdal
from app.main import app
from app.modules.farms import geo_import

client = TestClient(app)

POLYGON = Polygon(
    [(-84.023, 9.8783), (-84.0201, 9.879), (-84.0195, 9.8761), (-84.0226, 9.8755)]
)
OTHER_POLYGON = Polygon(
    [(-84.015, 9.88), (-84.012, 9.8805), (-84.0118, 9.878), (-84.0148, 9.8776)]
)
POINT = Point(-84.01, 9.87)


def _frame(rows: list[dict], crs: str | None = "EPSG:4326") -> gpd.GeoDataFrame:
    return gpd.GeoDataFrame(rows, geometry="geometry", crs=crs)


def _upload(name: str, content: bytes):
    return client.post("/farms/import", files={"file": (name, content)})


def _write(frame: gpd.GeoDataFrame, path: Path, driver: str) -> bytes:
    frame.to_file(path, driver=driver, engine="pyogrio")
    return path.read_bytes()


def _zip_shapefiles(tmp_path: Path, frames: dict[str, gpd.GeoDataFrame]) -> bytes:
    archive = tmp_path / "farms.zip"
    with zipfile.ZipFile(archive, "w") as zipped:
        for name, frame in frames.items():
            folder = tmp_path / name
            folder.mkdir()
            frame.to_file(folder / f"{name}.shp", engine="pyogrio")
            for file in folder.iterdir():
                zipped.write(file, f"{name}/{file.name}")
    return archive.read_bytes()


def test_geojson_features_come_back_as_wkt_with_their_properties(tmp_path):
    content = _write(
        _frame(
            [
                {"id": "F-1", "quantity": 1200, "geometry": POLYGON},
                {"id": "F-2", "quantity": None, "geometry": POINT},
            ]
        ),
        tmp_path / "farms.geojson",
        "GeoJSON",
    )

    response = _upload("farms.geojson", content)

    assert response.status_code == 200
    [polygon, point] = response.json()["features"]
    assert polygon["position"] == 1
    assert polygon["properties"] == {"id": "F-1", "quantity": 1200}
    assert polygon["geometryType"] == "Polygon"
    assert wkt.loads(polygon["farmCoordinates"]).equals(POLYGON)
    assert polygon["errors"] == []
    assert point["position"] == 2
    assert point["properties"] == {"id": "F-2", "quantity": None}
    assert point["geometryType"] == "Point"
    assert point["farmCoordinates"] == "POINT (-84.01 9.87)"


def test_geojson_in_another_crs_is_reprojected_to_wgs84(tmp_path):
    projected = _frame([{"id": 1, "geometry": POINT}]).to_crs("EPSG:5367")
    content = _write(projected, tmp_path / "farms.geojson", "GeoJSON")

    [feature] = _upload("farms.json", content).json()["features"]

    point = wkt.loads(feature["farmCoordinates"])
    assert point.x == pytest.approx(POINT.x)
    assert point.y == pytest.approx(POINT.y)


def test_kml_reads_every_folder_drops_noise_and_altitude(tmp_path):
    path = tmp_path / "farms.kml"
    _frame(
        [
            {
                "Name": "F-1",
                "geometry": Polygon([(*c, 1500) for c in POLYGON.exterior.coords]),
            }
        ]
    ).to_file(path, driver="LIBKML", layer="polygons", engine="pyogrio")
    _frame([{"Name": "F-2", "geometry": Point(POINT.x, POINT.y, 1500)}]).to_file(
        path, driver="LIBKML", layer="points", engine="pyogrio", append=True
    )

    response = _upload("farms.kml", path.read_bytes())

    assert response.status_code == 200
    features = response.json()["features"]
    assert [f["properties"]["Name"] for f in features] == ["F-1", "F-2"]
    assert [f["position"] for f in features] == [1, 2]
    assert [f["geometryType"] for f in features] == ["Polygon", "Point"]
    assert all("tessellate" not in f["properties"] for f in features)
    assert all(not wkt.loads(f["farmCoordinates"]).has_z for f in features)
    assert "Z" not in features[0]["farmCoordinates"]


def test_kmz_is_read(tmp_path):
    content = _write(
        _frame([{"Name": "F-1", "geometry": POLYGON}]), tmp_path / "farms.kmz", "LIBKML"
    )

    [feature] = _upload("farms.kmz", content).json()["features"]

    assert feature["properties"]["Name"] == "F-1"
    assert feature["geometryType"] == "Polygon"


def test_zip_with_a_polygons_and_a_points_shapefile_reads_both(tmp_path):
    content = _zip_shapefiles(
        tmp_path,
        {
            "polygons": _frame(
                [
                    {"ID": "F-1", "geometry": POLYGON},
                    {"ID": "F-2", "geometry": OTHER_POLYGON},
                ]
            ),
            "points": _frame([{"ID": 3, "geometry": POINT}]),
        },
    )

    response = _upload("farms.zip", content)

    assert response.status_code == 200
    features = response.json()["features"]
    assert sorted(str(f["properties"]["ID"]) for f in features) == ["3", "F-1", "F-2"]
    assert [f["position"] for f in features] == [1, 2, 3]
    assert sorted(f["geometryType"] for f in features) == [
        "Point",
        "Polygon",
        "Polygon",
    ]


def test_shapefile_without_prj_is_rejected(tmp_path):
    folder = tmp_path / "farms"
    folder.mkdir()
    _frame([{"ID": "F-1", "geometry": POLYGON}]).to_file(
        folder / "farms.shp", engine="pyogrio"
    )
    archive = tmp_path / "farms.zip"
    with zipfile.ZipFile(archive, "w") as zipped:
        for file in folder.iterdir():
            if file.suffix != ".prj":
                zipped.write(file, file.name)

    response = _upload("farms.zip", archive.read_bytes())

    assert response.status_code == 400
    assert response.json()["detail"]["code"] == "missing_prj"
    assert response.json()["detail"]["params"] == {"layer": "farms.shp"}


def test_zip_without_shapefile_is_rejected(tmp_path):
    archive = tmp_path / "farms.zip"
    with zipfile.ZipFile(archive, "w") as zipped:
        zipped.writestr("readme.txt", "no shapefile here")

    response = _upload("farms.zip", archive.read_bytes())

    assert response.status_code == 400
    assert response.json()["detail"]["code"] == "no_shapefile"


def test_zip_bomb_is_rejected_before_reading(tmp_path, monkeypatch):
    monkeypatch.setattr(geo_import, "MAX_UNCOMPRESSED_BYTES", 1000)
    archive = tmp_path / "farms.zip"
    with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_DEFLATED) as zipped:
        zipped.writestr("farms.shp", b"\0" * 2000)

    response = _upload("farms.zip", archive.read_bytes())

    assert response.status_code == 400
    assert response.json()["detail"]["code"] == "archive_too_large"


def test_multipolygons_of_one_part_are_polygons_and_of_several_stay_multipolygons(
    tmp_path,
):
    content = _write(
        _frame(
            [
                {"id": "one", "geometry": MultiPolygon([POLYGON])},
                {"id": "two", "geometry": MultiPolygon([POLYGON, OTHER_POLYGON])},
            ]
        ),
        tmp_path / "farms.geojson",
        "GeoJSON",
    )

    [single, multiple] = _upload("farms.geojson", content).json()["features"]

    assert single["geometryType"] == "Polygon"
    assert wkt.loads(single["farmCoordinates"]).equals(POLYGON)
    assert single["errors"] == []
    # One farm of two parts
    assert multiple["geometryType"] == "MultiPolygon"
    assert wkt.loads(multiple["farmCoordinates"]).equals(
        MultiPolygon([POLYGON, OTHER_POLYGON])
    )
    assert multiple["errors"] == []


def test_lines_and_empty_geometries_are_feature_errors():
    content = (
        b'{"type": "FeatureCollection", "features": ['
        b'{"type": "Feature", "properties": {"id": "a"}, "geometry": '
        b'{"type": "LineString", "coordinates": [[-84, 9], [-84.1, 9.1]]}},'
        b'{"type": "Feature", "properties": {"id": "b"}, "geometry": null}]}'
    )

    [line, empty] = _upload("farms.geojson", content).json()["features"]

    assert line["errors"][0]["code"] == "unsupported_geometry"
    assert line["errors"][0]["params"] == {"position": 1, "geometryType": "LineString"}
    assert empty["errors"][0]["code"] == "empty_geometry"


def test_oversized_upload_is_rejected(monkeypatch):
    monkeypatch.setattr(geo_import, "MAX_UPLOAD_BYTES", 10)

    response = _upload("farms.geojson", b"x" * 11)

    assert response.status_code == 413
    assert response.json()["detail"]["code"] == "file_too_large"
    assert response.json()["detail"]["params"] == {"maxMb": geo_import.MAX_UPLOAD_MB}


@pytest.mark.parametrize(
    "name, content, code",
    [
        ("farms.xlsx", b"not geo", "unsupported_format"),
        ("farms.geojson", b"", "empty_file"),
        ("farms.geojson", b"not geojson", "malformed_file"),
        ("farms.kmz", b"not a zip", "unreadable_file"),
        (
            "farms.geojson",
            b'{"type": "FeatureCollection", "features": []}',
            "no_features",
        ),
    ],
)
def test_file_level_problems_are_400_with_a_code(name, content, code):
    response = _upload(name, content)

    assert response.status_code == 400
    assert response.json()["detail"]["code"] == code
    assert response.json()["detail"]["message"]


def test_imported_features_are_accepted_by_the_parser(tmp_path):
    content = _write(
        _frame([{"id": "F-1", "geometry": POLYGON}, {"id": "F-2", "geometry": POINT}]),
        tmp_path / "farms.geojson",
        "GeoJSON",
    )
    features = _upload("farms.geojson", content).json()["features"]

    rows = [
        {
            "id": feature["properties"]["id"],
            "producerName": "Producer",
            "productionDate": "2025-01-01",
            "productionQuantity": 10,
            "productionQuantityUnit": "kg",
            "country": "CR",
            "coordinatesFormat": "WKT",
            "geometryType": feature["geometryType"],
            "farmCoordinates": feature["farmCoordinates"],
            "cropType": "Coffee",
            "area": 2,
            "documents": [],
        }
        for feature in features
    ]
    response = client.post("/farms/parse?locale=en", json=rows)

    assert response.status_code == 200
    assert [farm["polygon"]["type"] for farm in response.json()] == ["polygon", "point"]


# --- KML ids ------------------------------------------------------------------------

KML_POLYGON = (
    "<Polygon><outerBoundaryIs><LinearRing><coordinates>"
    "-84,9 -84.01,9 -84.01,9.01 -84,9"
    "</coordinates></LinearRing></outerBoundaryIs></Polygon>"
)


def _kml(*placemarks: str) -> bytes:
    return (
        '<?xml version="1.0"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document>'
        + "".join(placemarks)
        + "</Document></kml>"
    ).encode()


@pytest.mark.parametrize(
    ("placemark", "expected_id"),
    [
        pytest.param(
            '<Placemark id="fincas.1"><name>N1</name><ExtendedData>'
            '<Data name="id"><value>F-001</value></Data></ExtendedData>'
            f"{KML_POLYGON}</Placemark>",
            "F-001",
            id="XML id and ExtendedData id",
        ),
        pytest.param(
            '<Placemark id="fincas.1"><name>N1</name>' f"{KML_POLYGON}</Placemark>",
            None,
            id="XML id only",
        ),
        pytest.param(
            f"<Placemark><name>N1</name>{KML_POLYGON}</Placemark>",
            None,
            id="name only (Google Earth)",
        ),
    ],
)
def test_kml_id_is_the_extended_data_id_never_the_xml_id(placemark, expected_id):
    body = _upload("farms.kml", _kml(placemark)).json()
    assert body["format"] == "kml"
    [feature] = body["features"]
    assert feature["properties"]["id"] == expected_id
    assert feature["properties"]["Name"] == "N1"
    assert "id2" not in feature["properties"]


def test_kml_typed_schema_id_comes_from_id2(tmp_path):
    # GDAL's KML driver writes a typed schema: on reading, the placemark's XML id is
    # in `id` and the attribute `id` in `id2`
    frame = gpd.GeoDataFrame({"id": ["F-001"], "geometry": [POLYGON]}, crs="EPSG:4326")
    path = tmp_path / "farms.kml"
    frame.to_file(path, driver="KML", engine="pyogrio")

    [feature] = _upload("farms.kml", path.read_bytes()).json()["features"]

    assert feature["properties"]["id"] == "F-001"


def test_the_format_is_returned(tmp_path):
    content = _write(
        _frame([{"id": "a", "geometry": POLYGON}]), tmp_path / "a.geojson", "GeoJSON"
    )
    assert _upload("farms.geojson", content).json()["format"] == "geojson"


def _geojson_with_quantities(quantities: list) -> bytes:
    features = [
        {
            "type": "Feature",
            "properties": {"id": f"F-{index}", "productionQuantity": quantity},
            "geometry": {"type": "Point", "coordinates": [-84.01, 9.87]},
        }
        for index, quantity in enumerate(quantities, start=1)
    ]
    return json.dumps({"type": "FeatureCollection", "features": features}).encode()


def test_a_geojson_column_mixing_numbers_and_text_keeps_the_text():
    content = _geojson_with_quantities([1500, "1.200", 1500])

    response = _upload("farms.geojson", content)

    assert response.status_code == 200
    quantities = [
        feature["properties"]["productionQuantity"]
        for feature in response.json()["features"]
    ]
    assert quantities == ["1500", "1.200", "1500"]


def test_a_three_decimal_number_in_a_mixed_column_comes_back_as_text():
    content = _geojson_with_quantities([1.234, "2.5"])

    response = _upload("farms.geojson", content)

    assert response.status_code == 200
    quantities = [
        feature["properties"]["productionQuantity"]
        for feature in response.json()["features"]
    ]
    assert quantities == ["1.234", "2.5"]


def test_a_geojson_column_mixing_a_list_and_text_joins_the_list():
    content = _geojson_with_quantities([[1, 2], "1.200"])

    response = _upload("farms.geojson", content)

    assert response.status_code == 200
    quantities = [
        feature["properties"]["productionQuantity"]
        for feature in response.json()["features"]
    ]
    assert quantities == ["1, 2", "1.200"]


def test_a_geojson_column_of_numbers_keeps_its_numbers():
    content = _geojson_with_quantities([1500, 1200.5, 7])

    response = _upload("farms.geojson", content)

    quantities = [
        feature["properties"]["productionQuantity"]
        for feature in response.json()["features"]
    ]
    assert quantities == [1500, 1200.5, 7]


# --- A file is read only as the format its name declares -------------------------


def _foreign_document(target: Path) -> bytes:
    return (
        f"<settings><source>CSV:{target}</source><layer>x</layer></settings>"
    ).encode()


def _sentinel(tmp_path: Path) -> Path:
    sentinel = tmp_path / "sentinel.csv"
    sentinel.write_text("name,value\nsentinel-marker,hunter2\n")
    return sentinel


def _zip_with(content: bytes, member: str) -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as zipped:
        zipped.writestr(member, content)
    return buffer.getvalue()


@pytest.mark.parametrize(
    "name", ["farms.geojson", "farms.json", "farms.kml", "farms.zip", "farms.kmz"]
)
def test_rejects_file_whose_contents_dont_match_declared_extension(tmp_path, name):
    payload = _foreign_document(_sentinel(tmp_path))
    if name.endswith("zip"):
        content = _zip_with(payload, "farms.shp")
    elif name.endswith("kmz"):
        content = _zip_with(payload, "doc.kml")
    else:
        content = payload

    response = _upload(name, content)

    assert response.status_code == 400
    assert response.json()["detail"]["code"] == "malformed_file"
    assert "hunter2" not in response.text


def test_shapefile_zip_with_extra_members_is_read(tmp_path):
    folder = tmp_path / "shp"
    folder.mkdir()
    _frame([{"Name": "F-1", "geometry": POLYGON}]).to_file(
        folder / "farms.shp", engine="pyogrio"
    )
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as zipped:
        for file in folder.iterdir():
            zipped.write(file, file.name)
        zipped.writestr("farms.shp.xml", "<metadata/>")
        zipped.writestr("readme.txt", "notes")
        zipped.writestr(".DS_Store", b"\x00\x01")
        zipped.writestr("__MACOSX/._farms.shp", b"\x00")

    response = _upload("farms.zip", buffer.getvalue())

    assert response.status_code == 200
    [feature] = response.json()["features"]
    assert feature["properties"]["Name"] == "F-1"


def test_kmz_with_non_kml_members_is_read(tmp_path):
    content = _write(
        _frame([{"Name": "F-1", "geometry": POLYGON}]), tmp_path / "farms.kmz", "LIBKML"
    )
    buffer = io.BytesIO()
    with zipfile.ZipFile(io.BytesIO(content)) as source:
        with zipfile.ZipFile(buffer, "w") as zipped:
            for info in source.infolist():
                zipped.writestr(info.filename, source.read(info))
            zipped.writestr("files/icon.png", b"\x89PNG\r\n\x1a\n")

    response = _upload("farms.kmz", buffer.getvalue())

    assert response.status_code == 200
    [feature] = response.json()["features"]
    assert feature["properties"]["Name"] == "F-1"


def test_shapefile_zip_with_a_foreign_shp_and_extra_member_is_malformed(tmp_path):
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as zipped:
        zipped.writestr("farms.shp", _foreign_document(_sentinel(tmp_path)))
        zipped.writestr("farms.xml", "<metadata/>")

    response = _upload("farms.zip", buffer.getvalue())

    assert response.status_code == 400
    assert response.json()["detail"]["code"] == "malformed_file"
    assert "hunter2" not in response.text


def test_kmz_without_a_kml_is_malformed():
    response = _upload("farms.kmz", _zip_with(b"\x89PNG", "icon.png"))

    assert response.status_code == 400
    assert response.json()["detail"]["code"] == "malformed_file"


@pytest.mark.parametrize(
    "name, content",
    [
        ("farms.geojson", b"[1, 2]"),
        ("farms.geojson", b'{"type": "Unknown"}'),
        ("farms.geojson", b"\xff\xfe"),
        ("farms.kml", b"<gpx></gpx>"),
        ("farms.kml", b"not xml"),
    ],
)
def test_content_that_is_not_the_declared_format_is_malformed(name, content):
    response = _upload(name, content)

    assert response.status_code == 400
    assert response.json()["detail"]["code"] == "malformed_file"


def test_geospatial_reader_does_not_read_local_paths(tmp_path):
    path = tmp_path / "upload.geojson"
    path.write_bytes(_foreign_document(_sentinel(tmp_path)))

    with pytest.raises(Exception) as raised:
        pyogrio.read_dataframe(path)

    assert "hunter2" not in str(raised.value)


def test_geospatial_reader_does_not_reach_the_network():
    hits: list[str] = []

    class Handler(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            hits.append(self.path)
            self.send_response(404)
            self.end_headers()

        do_HEAD = do_GET

        def log_message(self, *args):
            pass

    server = http.server.HTTPServer(("127.0.0.1", 0), Handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        url = f"http://127.0.0.1:{server.server_port}/farms.geojson"
        with pytest.raises(Exception):
            pyogrio.list_layers(url)
        with pytest.raises(Exception):
            rasterio.open(url)
    finally:
        server.shutdown()

    assert hits == []


def test_unneeded_drivers_are_not_available():
    vector_drivers = pyogrio.list_drivers()
    raster_drivers = raster_driver_extensions().values()
    assert not set(gdal.VECTOR_DRIVERS_OFF) & set(vector_drivers)
    assert not set(gdal.RASTER_DRIVERS_OFF) & set(raster_drivers)
    assert "GTiff" in raster_drivers


@pytest.mark.parametrize("member", [".shp", "d/.shp", "D/.SHP"])
def test_shapefile_zip_with_a_dot_named_foreign_shp_is_malformed(tmp_path, member):
    response = _upload(
        "farms.zip", _zip_with(_foreign_document(_sentinel(tmp_path)), member)
    )

    assert response.status_code == 400
    assert response.json()["detail"]["code"] == "malformed_file"
    assert "hunter2" not in response.text


@pytest.mark.parametrize("member", [".kml", "d/.kml"])
def test_kmz_with_a_dot_named_foreign_kml_is_malformed(tmp_path, member):
    response = _upload(
        "farms.kmz", _zip_with(_foreign_document(_sentinel(tmp_path)), member)
    )

    assert response.status_code == 400
    assert response.json()["detail"]["code"] == "malformed_file"
    assert "hunter2" not in response.text


def test_shapefile_zip_with_a_valid_shp_and_a_hidden_foreign_one_is_malformed(
    tmp_path,
):
    folder = tmp_path / "shp"
    folder.mkdir()
    _frame([{"Name": "F-1", "geometry": POLYGON}]).to_file(
        folder / "farms.shp", engine="pyogrio"
    )
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as zipped:
        for file in folder.iterdir():
            zipped.write(file, file.name)
        zipped.writestr("d/.shp", _foreign_document(_sentinel(tmp_path)))

    response = _upload("farms.zip", buffer.getvalue())

    assert response.status_code == 400
    assert response.json()["detail"]["code"] == "malformed_file"
    assert "hunter2" not in response.text
