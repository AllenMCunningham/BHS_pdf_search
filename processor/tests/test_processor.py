"""
Unit tests for the BHS yearbook OCR processor (schema v2).

All AWS interactions are mocked — no real calls are made.
"""

from __future__ import annotations

import json
import pathlib
import sys

import jsonschema
import pytest

# Make the processor package importable from any working directory.
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent))

from process_yearbook import (  # noqa: E402
    blocks_to_text,
    build_metadata,
    find_yearbooks,
    list_page_images,
    load_schema,
    metadata_is_current,
    ocr_image,
    page_label,
    process_one,
    validate_metadata,
)
from tests.fixtures import (  # noqa: E402
    DETECT_BLOCKS,
    DETECT_RESPONSE,
    NO_CONFIDENCE_BLOCKS,
    FakeTextractClient,
)


@pytest.fixture(scope="module")
def schema():
    return load_schema()


def make_images(folder: pathlib.Path, names: list[str]) -> None:
    for n in names:
        (folder / n).write_bytes(b"\xff\xd8\xff\xe0fake-jpeg-bytes")


# ---------------------------------------------------------------------------
# blocks_to_text
# ---------------------------------------------------------------------------

class TestBlocksToText:
    def test_lines_join_in_reading_order(self):
        text, _ = blocks_to_text(DETECT_BLOCKS)
        # Sorted by Top: Brooks(0.05), Class(0.10), Annual(0.15)
        assert text == "Brooks High School\nClass of 1950\nAnnual Yearbook"

    def test_words_are_ignored(self):
        text, _ = blocks_to_text(DETECT_BLOCKS)
        assert text.count("Brooks High School") == 1
        assert "\nBrooks\n" not in text

    def test_avg_confidence_is_mean_of_lines(self):
        _, conf = blocks_to_text(DETECT_BLOCKS)
        assert conf == pytest.approx(round((95.0 + 99.0 + 97.0) / 3, 2))

    def test_empty_blocks(self):
        text, conf = blocks_to_text([])
        assert text == ""
        assert conf is None

    def test_no_confidence_yields_none(self):
        text, conf = blocks_to_text(NO_CONFIDENCE_BLOCKS)
        assert text == "No confidence here"
        assert conf is None


# ---------------------------------------------------------------------------
# page_label
# ---------------------------------------------------------------------------

class TestPageLabel:
    @pytest.mark.parametrize("name,expected", [
        ("1949-50 000.jpg", "000"),
        ("1949-50 013a.jpg", "013a"),
        ("1949-50 014b.jpg", "014b"),
        ("cover.jpg", "cover"),
        ("Willoria 1949-50 023.png", "023"),
    ])
    def test_labels(self, name, expected):
        assert page_label(name) == expected


# ---------------------------------------------------------------------------
# image discovery + ordering
# ---------------------------------------------------------------------------

class TestDiscovery:
    def test_list_images_sorted_with_inserts(self, tmp_path):
        make_images(tmp_path, [
            "1949-50 015.jpg", "1949-50 013.jpg", "1949-50 013a.jpg",
            "1949-50 014.jpg", "1949-50 014a.jpg", "notes.txt",
        ])
        imgs = [p.name for p in list_page_images(tmp_path)]
        assert imgs == [
            "1949-50 013.jpg", "1949-50 013a.jpg",
            "1949-50 014.jpg", "1949-50 014a.jpg", "1949-50 015.jpg",
        ]

    def test_find_yearbooks_root_is_a_book(self, tmp_path):
        make_images(tmp_path, ["000.jpg", "001.jpg"])
        assert find_yearbooks(tmp_path) == [tmp_path]

    def test_find_yearbooks_nested(self, tmp_path):
        a = tmp_path / "Willoria 1949-50"
        b = tmp_path / "deep" / "Willoria 1950-51"
        a.mkdir()
        b.mkdir(parents=True)
        make_images(a, ["000.jpg"])
        make_images(b, ["000.jpg"])
        found = set(find_yearbooks(tmp_path))
        assert found == {a, b}


# ---------------------------------------------------------------------------
# ocr_image (mocked client)
# ---------------------------------------------------------------------------

class TestOcrImage:
    def test_passes_bytes_and_returns_text(self):
        client = FakeTextractClient()
        text, conf = ocr_image(client, b"image-bytes")
        assert client.calls == 1
        assert "Brooks High School" in text
        assert conf is not None


# ---------------------------------------------------------------------------
# build_metadata + schema validation
# ---------------------------------------------------------------------------

class TestBuildMetadata:
    def _pages(self):
        return [
            {"page": 1, "image": "000.jpg", "label": "000", "text": "hello", "avgConfidence": 98.0},
            {"page": 2, "image": "001.jpg", "label": "001", "text": ""},
        ]

    def test_shape(self):
        m = build_metadata("Willoria 1949-50", self._pages())
        assert m["schemaVersion"] == 2
        assert m["title"] == "Willoria 1949-50"
        assert m["pageCount"] == 2
        assert m["ocrEngine"] == "aws-textract"
        assert m["processedAt"].endswith("Z")

    def test_validates_against_schema(self, schema):
        validate_metadata(build_metadata("Book", self._pages()), schema)


class TestSchemaValidation:
    def _valid(self):
        return build_metadata("Book", [
            {"page": 1, "image": "000.jpg", "label": "000", "text": "x"},
        ])

    def test_valid_passes(self, schema):
        validate_metadata(self._valid(), schema)

    def test_wrong_version_fails(self, schema):
        bad = self._valid()
        bad["schemaVersion"] = 1
        with pytest.raises(jsonschema.ValidationError):
            validate_metadata(bad, schema)

    def test_missing_image_fails(self, schema):
        bad = self._valid()
        del bad["pages"][0]["image"]
        with pytest.raises(jsonschema.ValidationError):
            validate_metadata(bad, schema)

    def test_empty_pages_fails(self, schema):
        bad = self._valid()
        bad["pages"] = []
        with pytest.raises(jsonschema.ValidationError):
            validate_metadata(bad, schema)


# ---------------------------------------------------------------------------
# process_one end-to-end (mocked client, real temp files)
# ---------------------------------------------------------------------------

class TestProcessOne:
    def test_writes_valid_metadata(self, tmp_path, schema):
        book = tmp_path / "Willoria 1949-50"
        book.mkdir()
        make_images(book, ["1949-50 000.jpg", "1949-50 001.jpg", "1949-50 001a.jpg"])

        client = FakeTextractClient()
        written = process_one(book, textract_client=client, schema=schema)
        assert written is True
        assert client.calls == 3  # one Textract call per image

        meta = json.loads((book / "metadata.json").read_text())
        validate_metadata(meta, schema)
        assert meta["title"] == "Willoria 1949-50"
        assert meta["pageCount"] == 3
        assert [p["label"] for p in meta["pages"]] == ["000", "001", "001a"]
        assert [p["page"] for p in meta["pages"]] == [1, 2, 3]
        assert "Brooks High School" in meta["pages"][0]["text"]

    def test_resume_skips_when_current(self, tmp_path, schema):
        book = tmp_path / "Book"
        book.mkdir()
        make_images(book, ["000.jpg"])
        client = FakeTextractClient()

        assert process_one(book, textract_client=client, schema=schema) is True
        # Second run: metadata.json is newer than the image → skip, no OCR call.
        calls_before = client.calls
        assert process_one(book, textract_client=client, schema=schema) is False
        assert client.calls == calls_before

    def test_force_reprocesses(self, tmp_path, schema):
        book = tmp_path / "Book"
        book.mkdir()
        make_images(book, ["000.jpg"])
        client = FakeTextractClient()
        process_one(book, textract_client=client, schema=schema)
        calls_before = client.calls
        assert process_one(book, textract_client=client, schema=schema, force=True) is True
        assert client.calls == calls_before + 1

    def test_metadata_is_current_helper(self, tmp_path):
        book = tmp_path / "Book"
        book.mkdir()
        make_images(book, ["000.jpg"])
        imgs = list_page_images(book)
        assert metadata_is_current(book, imgs) is False
        (book / "metadata.json").write_text("{}")
        assert metadata_is_current(book, imgs) is True
