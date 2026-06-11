#!/usr/bin/env python3
"""
process_yearbook.py — Off-site OCR processor for BHS PDF Search.

A "yearbook" is a folder of scanned page images (one image per page). This tool
OCRs each image with AWS Textract (synchronous DetectDocumentText, image bytes —
no S3 needed) and writes a metadata.json (schema v2) INTO the yearbook folder.

Usage:
    python process_yearbook.py "library/Willoria 1949-50"     # one yearbook
    python process_yearbook.py library/                       # all yearbooks under a root
    python process_yearbook.py library/ --force               # reprocess everything

A "yearbook folder" is any folder that directly contains page images. When given
a root, every such folder beneath it is processed.

Environment variables (with CLI flag equivalents):
    AWS_REGION    AWS region (default: us-east-1)

Required IAM permission: textract:DetectDocumentText
"""

from __future__ import annotations

import argparse
import json
import logging
import os
import pathlib
import sys
from datetime import datetime, timezone
from typing import Any

import boto3
import jsonschema

logging.basicConfig(
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%Y-%m-%dT%H:%M:%S",
    level=logging.INFO,
)
log = logging.getLogger(__name__)

_SCHEMA_PATH = pathlib.Path(__file__).parent / "schema.json"

# Image formats Textract accepts for synchronous detection.
OCR_EXTS = {".jpg", ".jpeg", ".png", ".tif", ".tiff"}
# Other image formats we list but cannot OCR directly.
IMAGE_EXTS = OCR_EXTS | {".gif", ".bmp", ".webp"}


def load_schema() -> dict:
    with _SCHEMA_PATH.open() as f:
        return json.load(f)


# ---------------------------------------------------------------------------
# Textract
# ---------------------------------------------------------------------------

def ocr_image(textract_client: Any, image_bytes: bytes) -> tuple[str, float | None]:
    """OCR a single page image. Returns (text, avgConfidence|None)."""
    response = textract_client.detect_document_text(Document={"Bytes": image_bytes})
    return blocks_to_text(response.get("Blocks", []))


def blocks_to_text(blocks: list[dict]) -> tuple[str, float | None]:
    """Reassemble Textract LINE blocks (one image) into reading-order text."""
    lines = [b for b in blocks if b.get("BlockType") == "LINE"]
    lines.sort(
        key=lambda b: (
            b.get("Geometry", {}).get("BoundingBox", {}).get("Top", 0.0),
            b.get("Geometry", {}).get("BoundingBox", {}).get("Left", 0.0),
        )
    )
    text = "\n".join(b.get("Text", "") for b in lines)
    confidences = [b["Confidence"] for b in lines if "Confidence" in b]
    avg_conf = round(sum(confidences) / len(confidences), 2) if confidences else None
    return text, avg_conf


# ---------------------------------------------------------------------------
# Yearbook discovery & helpers
# ---------------------------------------------------------------------------

def list_page_images(folder: pathlib.Path) -> list[pathlib.Path]:
    """Image files directly in `folder`, in lexical (reading) order."""
    imgs = [
        p for p in folder.iterdir()
        if p.is_file() and p.suffix.lower() in IMAGE_EXTS
    ]
    return sorted(imgs, key=lambda p: p.name)


def find_yearbooks(root: pathlib.Path) -> list[pathlib.Path]:
    """Folders that directly contain page images. `root` itself counts if it does."""
    found: list[pathlib.Path] = []
    if list_page_images(root):
        found.append(root)
    for dirpath, _dirnames, _filenames in os.walk(root):
        d = pathlib.Path(dirpath)
        if d == root:
            continue
        if list_page_images(d):
            found.append(d)
    return sorted(set(found), key=lambda p: str(p))


def page_label(image_name: str) -> str:
    """Derive a human page label from a filename: the last whitespace-separated
    token of the stem.

    '1949-50 013a.jpg' -> '013a' ; '1949-50 000.jpg' -> '000' ; 'cover.jpg' -> 'cover'
    """
    stem = pathlib.Path(image_name).stem
    return stem.split()[-1] if stem.split() else stem


# ---------------------------------------------------------------------------
# metadata.json builder + validation
# ---------------------------------------------------------------------------

def build_metadata(title: str, pages: list[dict]) -> dict:
    processed_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    return {
        "schemaVersion": 2,
        "title": title,
        "pageCount": len(pages),
        "ocrEngine": "aws-textract",
        "processedAt": processed_at,
        "pages": pages,
    }


def validate_metadata(metadata: dict, schema: dict) -> None:
    jsonschema.validate(instance=metadata, schema=schema)


def metadata_is_current(folder: pathlib.Path, images: list[pathlib.Path]) -> bool:
    """True if metadata.json exists and is newer than every page image."""
    meta_path = folder / "metadata.json"
    if not meta_path.exists():
        return False
    meta_mtime = meta_path.stat().st_mtime
    return all(meta_mtime >= img.stat().st_mtime for img in images)


# ---------------------------------------------------------------------------
# Process one yearbook
# ---------------------------------------------------------------------------

def process_one(
    folder: pathlib.Path,
    *,
    textract_client: Any,
    schema: dict,
    title: str | None = None,
    force: bool = False,
) -> bool:
    """OCR one yearbook folder. Returns True if written, False if skipped."""
    images = list_page_images(folder)
    if not images:
        log.warning("SKIP %s (no page images)", folder)
        return False

    if not force and metadata_is_current(folder, images):
        log.info("SKIP %s (metadata.json up-to-date; use --force to reprocess)", folder.name)
        return False

    book_title = title or folder.name
    log.info("OCR '%s' — %d page image(s)", book_title, len(images))

    pages: list[dict] = []
    for idx, img in enumerate(images, start=1):
        if img.suffix.lower() not in OCR_EXTS:
            log.warning("  page %d (%s): format not OCR-able by Textract; empty text", idx, img.name)
            text, avg_conf = "", None
        else:
            text, avg_conf = ocr_image(textract_client, img.read_bytes())
        entry: dict[str, Any] = {
            "page": idx,
            "image": img.name,
            "label": page_label(img.name),
            "text": text,
        }
        if avg_conf is not None:
            entry["avgConfidence"] = avg_conf
        pages.append(entry)
        log.debug("  page %d/%d %s (%d chars)", idx, len(images), img.name, len(text))

    metadata = build_metadata(book_title, pages)
    validate_metadata(metadata, schema)

    meta_path = folder / "metadata.json"
    tmp_path = folder / "metadata.json.tmp"
    tmp_path.write_text(json.dumps(metadata, ensure_ascii=False, indent=2))
    tmp_path.replace(meta_path)
    log.info("Wrote %s (%d pages)", meta_path, len(pages))
    return True


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="OCR yearbook folders (page images) with AWS Textract → metadata.json (schema v2).",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    parser.add_argument("path", help="A yearbook folder, or a root containing yearbook folders.")
    parser.add_argument("--force", action="store_true", help="Reprocess even if metadata.json is up-to-date.")
    parser.add_argument("--title", default=None, help="Override title (single-yearbook runs only).")
    parser.add_argument(
        "--region",
        default=os.environ.get("AWS_REGION", "us-east-1"),
        help="AWS region (default: env AWS_REGION or us-east-1).",
    )
    parser.add_argument("--verbose", "-v", action="store_true", help="Enable DEBUG logging.")
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    if args.verbose:
        logging.getLogger().setLevel(logging.DEBUG)

    schema = load_schema()
    root = pathlib.Path(args.path).resolve()
    if not root.exists():
        log.error("Path not found: %s", root)
        return 1

    yearbooks = find_yearbooks(root)
    if not yearbooks:
        log.warning("No yearbook folders (with page images) found at %s", root)
        return 0
    log.info("Found %d yearbook folder(s) under %s", len(yearbooks), root)

    if args.title and len(yearbooks) > 1:
        log.error("--title can only be used when processing a single yearbook (found %d).", len(yearbooks))
        return 1

    textract_client = boto3.Session(region_name=args.region).client("textract")

    written = skipped = failed = 0
    for folder in yearbooks:
        log.info("--- %s", folder)
        try:
            if process_one(
                folder,
                textract_client=textract_client,
                schema=schema,
                title=args.title,
                force=args.force,
            ):
                written += 1
            else:
                skipped += 1
        except Exception as exc:  # noqa: BLE001
            log.error("FAILED %s: %s", folder.name, exc, exc_info=args.verbose)
            failed += 1

    log.info("Done. written=%d skipped=%d failed=%d", written, skipped, failed)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
