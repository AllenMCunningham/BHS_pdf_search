"""
Fake Textract DetectDocumentText responses + a fake client for unit tests.

These replicate the real (synchronous, single-image) Textract response shape
without ever calling AWS.
"""

from __future__ import annotations

# LINE blocks deliberately out of reading order, to test top/left sorting.
DETECT_BLOCKS = [
    {"BlockType": "PAGE", "Id": "page-1"},
    {
        "BlockType": "LINE",
        "Id": "line-3",
        "Text": "Annual Yearbook",
        "Confidence": 95.0,
        "Geometry": {"BoundingBox": {"Left": 0.1, "Top": 0.15, "Width": 0.35, "Height": 0.03}},
    },
    {
        "BlockType": "LINE",
        "Id": "line-1",
        "Text": "Brooks High School",
        "Confidence": 99.0,
        "Geometry": {"BoundingBox": {"Left": 0.1, "Top": 0.05, "Width": 0.4, "Height": 0.03}},
    },
    {
        "BlockType": "LINE",
        "Id": "line-2",
        "Text": "Class of 1950",
        "Confidence": 97.0,
        "Geometry": {"BoundingBox": {"Left": 0.1, "Top": 0.10, "Width": 0.3, "Height": 0.03}},
    },
    # WORD blocks must be ignored by the assembler.
    {"BlockType": "WORD", "Id": "word-1", "Text": "Brooks", "Confidence": 99.0},
]

DETECT_RESPONSE = {"Blocks": DETECT_BLOCKS}

# A line with no Confidence — exercises the avgConfidence=None branch.
NO_CONFIDENCE_BLOCKS = [
    {
        "BlockType": "LINE",
        "Id": "line-x",
        "Text": "No confidence here",
        "Geometry": {"BoundingBox": {"Left": 0.0, "Top": 0.0, "Width": 0.5, "Height": 0.03}},
    },
]


class FakeTextractClient:
    """Stand-in for the boto3 textract client; records calls, returns canned blocks."""

    def __init__(self, response=None):
        self.response = response if response is not None else DETECT_RESPONSE
        self.calls = 0

    def detect_document_text(self, Document=None):  # noqa: N803 (match boto3 kwarg)
        self.calls += 1
        assert Document is not None and "Bytes" in Document
        return self.response
