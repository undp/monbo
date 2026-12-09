"""The default upload fields as `GET /fields` returns them, shared with the web as
`apps/web/src/test/fixtures/defaultUploadFields.json`. Regenerate it with
`uv run python -m tests.modules.layers.fields_fixture`."""

import json
from pathlib import Path

from app.modules.layers.fields import default_fields_file
from app.modules.maps.helpers import to_public_field

# Found from the repository root. It is missing when only apps/api is available
# (e.g. the API container).
_WEB_FIXTURE = Path("apps/web/src/test/fixtures/defaultUploadFields.json")
WEB_FIELDS_FIXTURE_PATH: Path | None = next(
    (
        root / _WEB_FIXTURE
        for root in Path(__file__).parents
        if (root / "apps" / "web").is_dir()
    ),
    None,
)


def render() -> str:
    body = [
        to_public_field(field).model_dump(mode="json")
        for field in default_fields_file().fields
    ]
    return json.dumps(body, indent=2, ensure_ascii=False) + "\n"


def main() -> None:
    if WEB_FIELDS_FIXTURE_PATH is None:
        raise SystemExit("apps/web not found: run this from the repository")
    WEB_FIELDS_FIXTURE_PATH.write_text(render(), encoding="utf-8")


if __name__ == "__main__":
    main()
