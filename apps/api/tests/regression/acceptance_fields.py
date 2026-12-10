"""The upload configuration the ten EUDR farms are also accepted under: Colombia with
a required «Certificación RFA» field and the base `region` field disabled. It is
stored as `fixtures/acceptance_fields.json` (the content of `CO/fields.json`) and the
web reads it as `GET /fields` answers it, from
`apps/web/src/test/fixtures/acceptanceUploadFields.json`. Regenerate that copy with
`uv run python -m tests.regression.acceptance_fields`."""

import json
from pathlib import Path
from typing import Any

from app.modules.layers.fields import parse_fields
from app.modules.maps.helpers import to_public_field

ACCEPTANCE_FIELDS_PATH = Path(__file__).parent / "fixtures" / "acceptance_fields.json"

# Found from the repository root. It is missing when only apps/api is available
# (e.g. the API container).
_WEB_FIXTURE = Path("apps/web/src/test/fixtures/acceptanceUploadFields.json")
WEB_ACCEPTANCE_FIELDS_PATH: Path | None = next(
    (
        root / _WEB_FIXTURE
        for root in Path(__file__).parents
        if (root / "apps" / "web").is_dir()
    ),
    None,
)


def acceptance_fields() -> list[dict[str, Any]]:
    return json.loads(ACCEPTANCE_FIELDS_PATH.read_text(encoding="utf-8"))


def render() -> str:
    parsed = parse_fields(acceptance_fields())
    if parsed.is_default or parsed.errors:
        raise SystemExit(
            f"{ACCEPTANCE_FIELDS_PATH.name} is not a valid non-default "
            f"configuration: {parsed.errors}"
        )
    body = [to_public_field(field).model_dump(mode="json") for field in parsed.fields]
    return json.dumps(body, indent=2, ensure_ascii=False) + "\n"


def main() -> None:
    if WEB_ACCEPTANCE_FIELDS_PATH is None:
        raise SystemExit("apps/web not found: run this from the repository")
    WEB_ACCEPTANCE_FIELDS_PATH.write_text(render(), encoding="utf-8")


if __name__ == "__main__":
    main()
