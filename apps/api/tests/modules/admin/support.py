"""Shared admin test credentials and request helpers."""

import json
import os
from pathlib import Path

# Passkeys of the countries registered by the `country_root` fixture's `register`.
COUNTRY_PASSKEYS = {
    "CO": "colombia passkey " * 4,
    "EC": "ecuador passkey " * 4,
    "CR": "costa rica passkey " * 4,
}
# The country the `client`/`admin_headers` fixtures log in as.
PASSKEY = COUNTRY_PASSKEYS["CO"]
SECRET = "s" * 48


def login(client, passkey=PASSKEY, ip=None, origin=None):
    headers = {}
    if ip:
        headers["X-Forwarded-For"] = ip
    if origin:
        headers["Origin"] = origin
    return client.post("/admin/session", json={"passkey": passkey}, headers=headers)


def bearer(token):
    return {"Authorization": f"Bearer {token}"}


def write_categories(country, content):
    """Write a country folder's `categories.json` (a list, or raw text), as a hand
    edit of the share would."""
    path = country.root / "categories.json"
    path.write_text(content if isinstance(content, str) else json.dumps(content))
    # A rewrite in the same mtime tick as a cached read must still be seen.
    stat = path.stat()
    os.utime(path, ns=(stat.st_atime_ns, stat.st_mtime_ns + 1_000_000))


TODAY = "2026-11-09"
S1 = "11111111-1111-4111-8111-111111111111"
S2 = "22222222-2222-4222-8222-222222222222"


def event(day, type, outcome="ok", session=None, country="CR", **fields) -> dict:
    source = "browser" if type.startswith("report") else "server"
    return {
        "v": 1,
        "at": f"{day}T12:00:00Z",
        "type": type,
        "outcome": outcome,
        "source": source,
        "session": session,
        "country": country,
        **fields,
    }


def write_events(usage_dir: Path, events: list[dict], name="r1-1.jsonl") -> Path:
    by_month: dict[str, list[dict]] = {}
    for item in events:
        by_month.setdefault(item["at"][:7], []).append(item)
    path = usage_dir
    for month, items in by_month.items():
        path = usage_dir / month / name
        path.parent.mkdir(parents=True, exist_ok=True)
        with open(path, "a", encoding="utf-8") as file:
            for item in items:
                file.write(json.dumps(item) + "\n")
    return path
