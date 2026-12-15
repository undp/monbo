"""Fill the missing coverage periods of every country's index on an Azure Files share.

Applies the rule of ``coverage_periods`` to each registered country's ``<CC>/index.json``
and uploads only the indexes that changed. Each upload holds a lease on the index and
checks that its ETag is still the one downloaded, so an admin save in between is never
overwritten: that country is reported and skipped, and the command exits non-zero (it is
idempotent, so running it again finishes the job). This module is a CLI-only tool; its
Azure SDK dependency lives in the ``azure`` dependency group, outside the API image.
"""

import argparse
import json
import os
import sys
from typing import Callable

from app.modules.layers.coverage_periods import fill_periods
from app.modules.layers.store import is_country_folder_name


class IndexChanged(Exception):
    """A country's index changed since the command downloaded it."""


class IndexLeased(Exception):
    """A country's index still holds a lease, most likely from an interrupted run."""


def _is_lease_conflict(error: Exception) -> bool:
    # Duck-typed: the Azure SDK is only imported in main() (an optional group).
    return getattr(error, "status_code", None) == 409 or (
        getattr(error, "error_code", None) == "LeaseAlreadyPresent"
    )


def _index_bytes(entries: list[dict]) -> bytes:
    """The same format as `LayerStore.write_index`."""
    return (json.dumps(entries, indent=2, ensure_ascii=False) + "\n").encode("utf-8")


def publish_file(
    share, path: str, expected_etag: str, data: bytes, unlock_command: str
) -> None:
    """Upload a share file only if it still has the downloaded ETag, under a lease."""
    client = share.get_file_client(path)
    try:
        lease = client.acquire_lease()
    except Exception as error:
        if _is_lease_conflict(error):
            raise IndexLeased(
                f"{path} is still leased, probably by an earlier command "
                "that was interrupted. If nothing else is writing it, run "
                f"{unlock_command} and try again"
            ) from error
        raise
    try:
        if client.get_file_properties().etag != expected_etag:
            raise IndexChanged(f"{path} changed on the share; run the command again")
        client.upload_file(data, lease=lease)
    finally:
        lease.release()


def publish_index(share, code: str, expected_etag: str, entries: list[dict]) -> None:
    """Upload a country's index only if it still has the downloaded ETag."""
    if not is_country_folder_name(code):
        raise ValueError(f"Invalid country code '{code}'")
    publish_file(
        share,
        f"{code}/index.json",
        expected_etag,
        _index_bytes(entries),
        f"tools/layers-ops/layers-ops.sh <env> periods unlock {code}",
    )


def _registered_codes(share) -> list[str]:
    registry = json.loads(
        share.get_file_client("countries.json").download_file().readall()
    )
    codes = [country["code"] for country in registry["countries"]]
    for code in codes:
        if not is_country_folder_name(code):
            raise ValueError(f"Invalid country code '{code}' in countries.json")
    return codes


def _download_index(share, code: str) -> tuple[str, list[dict]]:
    index = share.get_file_client(f"{code}/index.json")
    etag = index.get_file_properties().etag
    entries = json.loads(index.download_file().readall())
    if not (isinstance(entries, list) and all(isinstance(e, dict) for e in entries)):
        raise ValueError("it is not a list of objects")
    return etag, entries


def run(share, dry_run: bool, log: Callable[[str], None] = print) -> int:
    """Fill every registered country's index. Returns 1 when any country failed."""
    failed = 0
    for code in _registered_codes(share):
        try:
            etag, entries = _download_index(share, code)
        except Exception as error:  # the Azure SDK is only imported in main()
            log(f"{code}: cannot read {code}/index.json: {error}")
            failed += 1
            continue
        filled, changes, warnings = fill_periods(entries, code)
        for change in changes:
            log(str(change))
        for warning in warnings:
            log(f"Warning: {warning}")
        changed = bool(changes)
        if changed and not dry_run:
            try:
                publish_index(share, code, etag, filled)
            except (IndexChanged, IndexLeased) as error:
                log(f"{code}: not uploaded. {error}")
                failed += 1
    return 1 if failed else 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("command", choices=("run", "break-stale-lease"))
    parser.add_argument("--account", required=True)
    parser.add_argument("--share", required=True)
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--country")
    args = parser.parse_args(argv)
    if args.command == "break-stale-lease" and not (
        args.country and is_country_folder_name(args.country)
    ):
        parser.error("break-stale-lease needs --country with a two-letter code")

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
        ShareLeaseClient(
            share.get_file_client(f"{args.country}/index.json")
        ).break_lease()
    except (AzureError, ValueError) as error:
        print(f"Coverage periods update failed: {error}", file=sys.stderr)
        return 1
    finally:
        service.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
