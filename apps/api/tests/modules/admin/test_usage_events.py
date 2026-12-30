"""`GET /admin/usage/events`: the raw events as CSV (spec "Raw usage events as CSV")."""

import csv
import io

import pytest

from app.config import env
from app.modules.admin import usage as usage_route
from app.modules.usage.export import EVENT_CSV_COLUMNS
from tests.modules.admin.support import TODAY, event, write_events

NOVEMBER = {"from": "2026-11-01", "to": "2026-11-30"}


def get_csv(client, admin_headers, **params):
    response = client.get("/admin/usage/events", params=params, headers=admin_headers)
    assert response.status_code == 200, response.text
    return response, list(csv.reader(io.StringIO(response.text)))


def test_export_a_month(client, admin_headers, usage_dir):
    write_events(
        usage_dir,
        [
            event("2026-11-20", "analysis", farms=2, maps=1),
            event("2026-11-02", "upload", farms=3, polygons=3, points=0),
        ],
        name="r1-1.jsonl",
    )
    write_events(
        usage_dir,
        [event("2026-11-10", "report_downloaded", format="pdf", farms=2)],
        name="r2-1.jsonl",
    )
    response, rows = get_csv(client, admin_headers, **NOVEMBER)
    assert response.headers["content-type"].startswith("text/csv")
    assert response.headers["content-disposition"] == (
        'attachment; filename="monbo-usage-events_2026-11-01_2026-11-30.csv"'
    )
    assert tuple(rows[0]) == EVENT_CSV_COLUMNS
    assert len(rows) == 4
    columns = {name: i for i, name in enumerate(EVENT_CSV_COLUMNS)}
    assert [row[columns["at"]] for row in rows[1:]] == [
        "2026-11-02T12:00:00Z",
        "2026-11-10T12:00:00Z",
        "2026-11-20T12:00:00Z",
    ]
    upload = rows[1]
    assert upload[columns["type"]] == "upload"
    assert upload[columns["farms"]] == "3"
    assert upload[columns["points"]] == "0"
    assert upload[columns["session"]] == ""
    assert upload[columns["format"]] == ""


def test_report_column(client, admin_headers, usage_dir):
    write_events(
        usage_dir,
        [
            event("2026-11-02", "upload", farms=3, report="organico"),
            event("2026-11-03", "upload", farms=1),
        ],
    )
    _, rows = get_csv(client, admin_headers, **NOVEMBER)
    assert rows[0][-1] == "report"
    assert [row[-1] for row in rows[1:]] == ["organico", ""]


def test_range_bounds(client, admin_headers, usage_dir):
    write_events(
        usage_dir,
        [
            event(day, "analysis")
            for day in ("2026-11-01", "2026-11-02", "2026-11-29", "2026-11-30")
        ],
    )
    _, rows = get_csv(
        client, admin_headers, **{"from": "2026-11-02", "to": "2026-11-29"}
    )
    assert [row[0][:10] for row in rows[1:]] == ["2026-11-02", "2026-11-29"]


def test_filtered_by_country(client, admin_headers, usage_dir):
    write_events(
        usage_dir,
        [
            event("2026-11-02", "analysis", country="CR"),
            event("2026-11-03", "analysis", country="PE"),
            event("2026-11-04", "analysis", country=None),
        ],
    )
    country = EVENT_CSV_COLUMNS.index("country")
    response, rows = get_csv(client, admin_headers, country="CR", **NOVEMBER)
    assert [row[country] for row in rows[1:]] == ["CR"]
    assert response.headers["content-disposition"].endswith('_CR.csv"')
    _, rows = get_csv(client, admin_headers, country="unknown", **NOVEMBER)
    assert [row[country] for row in rows[1:]] == [""]


def test_empty_range(client, admin_headers, usage_dir):
    _, rows = get_csv(client, admin_headers, **NOVEMBER)
    assert rows == [list(EVENT_CSV_COLUMNS)]


def test_torn_line(client, admin_headers, usage_dir):
    path = write_events(usage_dir, [event("2026-11-02", "analysis")])
    with open(path, "a", encoding="utf-8") as file:
        file.write('{"v":1,"at":"2026-11-0')
    _, rows = get_csv(client, admin_headers, **NOVEMBER)
    assert len(rows) == 2


def test_rollups_are_ignored(client, admin_headers, usage_dir):
    path = write_events(usage_dir, [event("2026-10-02", "analysis")])
    october = {"from": "2026-10-01", "to": "2026-10-31"}
    response = client.get("/admin/usage", params=october, headers=admin_headers)
    assert response.status_code == 200
    assert (usage_dir / "rollups" / "2026-10.json").exists()
    path.unlink()
    _, rows = get_csv(client, admin_headers, **october)
    assert len(rows) == 1


@pytest.mark.parametrize(
    "params",
    [
        pytest.param({"from": "2026-11-05", "to": "2026-11-01"}, id="from after to"),
        pytest.param({"from": "2025-01-01", "to": "2026-06-30"}, id="too long"),
        pytest.param({"country": "cr"}, id="bad country"),
    ],
)
def test_same_errors_as_the_aggregates(client, admin_headers, usage_dir, params):
    response = client.get("/admin/usage/events", params=params, headers=admin_headers)
    assert response.status_code == 422


def test_default_range(client, admin_headers, usage_dir):
    response, _ = get_csv(client, admin_headers)
    assert f"_2026-10-11_{TODAY}.csv" in response.headers["content-disposition"]


def test_not_configured(client, admin_headers, monkeypatch):
    monkeypatch.setattr(env, "USAGE_DIR", None)
    response = client.get("/admin/usage/events", headers=admin_headers)
    assert response.status_code == 503
    assert response.json() == {"detail": usage_route.NOT_CONFIGURED}


def test_without_a_token(client, usage_dir):
    assert client.get("/admin/usage/events").status_code == 401
