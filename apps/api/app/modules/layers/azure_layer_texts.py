"""Clean the layer texts of every country's attributes on an Azure Files share.

Applies the rule of ``layer_texts`` (no years in the alias, no obsolete keys) to each
registered country's ``<CC>/metadata/attributes/<lang>/<file>.json`` and uploads only
the files that changed. Each upload holds a lease and checks that its ETag is still the
one downloaded, so an admin save in between is never overwritten: that file is reported
and skipped, and the command exits non-zero (it is idempotent, so running it again
finishes the job). This module is a CLI-only tool; its Azure SDK dependency lives in the
``azure`` dependency group, outside the API image.
"""

import argparse
import json
import os
import re
import sys
from typing import Callable

from app.modules.layers.azure_periods import (
    IndexChanged,
    IndexLeased,
    _download_index,
    _registered_codes,
    publish_file,
)
from app.modules.layers.categories import is_tombstone
from app.modules.layers.layer_texts import clean_attributes
from app.modules.layers.store import (
    SUPPORTED_LANGUAGES,
    is_country_folder_name,
    is_safe_filename,
)

ATTRIBUTES_PATH = re.compile(r"^[A-Z]{2}/metadata/attributes/(en|es)/[^/]+$")


def share_attributes_path(code: str, language: str, filename: str) -> str:
    if not (
        is_country_folder_name(code)
        and language in SUPPORTED_LANGUAGES
        and is_safe_filename(filename)
    ):
        raise ValueError(
            f"Invalid attributes path for '{code}' '{language}' '{filename}'"
        )
    return f"{code}/metadata/attributes/{language}/{filename}"


def _is_not_found(error: Exception) -> bool:
    # Duck-typed: the Azure SDK is only imported in main() (an optional group).
    return getattr(error, "status_code", None) == 404


def _attributes_bytes(attributes: dict) -> bytes:
    """The same format as `LayerStore.write_attributes`."""
    return (json.dumps(attributes, indent=2, ensure_ascii=False) + "\n").encode("utf-8")


def _clean_country(
    share, code: str, dry_run: bool, log: Callable[[str], None], seen: set[str]
) -> int:
    """Clean one country's attributes files. Returns how many failed."""
    failed = 0
    try:
        _, entries = _download_index(share, code)
    except Exception as error:  # the Azure SDK is only imported in main()
        log(f"{code}: cannot read {code}/index.json: {error}")
        return 1
    for entry in entries:
        filename = entry.get("attributes_filename")
        if is_tombstone(entry) or not isinstance(filename, str):
            continue
        for language in SUPPORTED_LANGUAGES:
            try:
                path = share_attributes_path(code, language, filename)
            except ValueError as error:
                log(f"{code}: {error}")
                failed += 1
                continue
            if path in seen:
                continue
            seen.add(path)
            client = share.get_file_client(path)
            try:
                etag = client.get_file_properties().etag
                attributes = json.loads(client.download_file().readall())
                if not isinstance(attributes, dict):
                    raise ValueError("it is not an object")
            except Exception as error:  # the Azure SDK is only imported in main()
                if _is_not_found(error):
                    log(f"Warning: {path} is missing")
                else:
                    log(f"{code}: cannot read {path}: {error}")
                    failed += 1
                continue
            cleaned, changes, warnings = clean_attributes(
                attributes, code, entry.get("id"), language
            )
            for change in changes:
                log(str(change))
            for warning in warnings:
                log(f"Warning: {warning}")
            changed = bool(changes)
            if changed and not dry_run:
                try:
                    publish_file(
                        share,
                        path,
                        etag,
                        _attributes_bytes(cleaned),
                        f"tools/layers-ops/layers-ops.sh <env> texts unlock {path}",
                    )
                except (IndexChanged, IndexLeased) as error:
                    log(f"{path}: not uploaded. {error}")
                    failed += 1
    return failed


def run(share, dry_run: bool, log: Callable[[str], None] = print) -> int:
    """Clean every registered country's attributes. Returns 1 when anything failed."""
    failed = 0
    for code in _registered_codes(share):
        failed += _clean_country(share, code, dry_run, log, set())
    return 1 if failed else 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("command", choices=("run", "break-stale-lease"))
    parser.add_argument("--account", required=True)
    parser.add_argument("--share", required=True)
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--path")
    args = parser.parse_args(argv)
    if args.command == "break-stale-lease" and not (
        args.path
        and ATTRIBUTES_PATH.match(args.path)
        and is_safe_filename(args.path.rsplit("/", 1)[-1])
    ):
        parser.error(
            "break-stale-lease needs --path like CC/metadata/attributes/es/file.json"
        )

    from azure.core.exceptions import AzureError
    from azure.storage.fileshare import ShareLeaseClient, ShareServiceClient

    key = os.environ.get("AZURE_STORAGE_KEY")
    if not key:
        parser.error("AZURE_STORAGE_KEY is required")
    service = ShareServiceClient(
        account_url=f"https://{args.account}.file.core.windows.net", credential=key
    )
    try:
        share = service.get_share_client(args.share)
        if args.command == "run":
            return run(share, args.dry_run)
        ShareLeaseClient(share.get_file_client(args.path)).break_lease()
    except (AzureError, ValueError) as error:
        print(f"Layer texts update failed: {error}", file=sys.stderr)
        return 1
    finally:
        service.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
