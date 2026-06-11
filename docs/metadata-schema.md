# BHS PDF Search — Metadata Schema (v2)

This is the **contract** between the off-site OCR processor and the reader app.
Both sides must conform to it. Do not change it without bumping `schemaVersion`
and updating both sides.

## A "yearbook" is a folder of page images
Each yearbook is a **self-contained folder** under `library/` containing:
- one **image per page** (e.g. `*.jpg`, `*.jpeg`, `*.png`, `*.tif`), and
- one **`metadata.json`** describing the pages (this file).

```
library/
└── Willoria 1949-50/          ← one yearbook = one folder
    ├── metadata.json          ← the sidecar (this schema)
    ├── 1949-50 000.jpg
    ├── 1949-50 001.jpg
    ├── 1949-50 013a.jpg       ← insert pages are fine
    └── …
```

**Drop-in rule:** to add a yearbook, drop its folder (images + `metadata.json`)
anywhere under `library/` and Resync. The app scans recursively, so nesting is
allowed. The folder name is the default display title.

## Shape

```json
{
  "schemaVersion": 2,
  "title": "Willoria 1949-50",
  "pageCount": 37,
  "ocrEngine": "aws-textract",
  "processedAt": "2026-06-10T00:00:00Z",
  "pages": [
    {
      "page": 1,
      "image": "1949-50 000.jpg",
      "label": "000",
      "text": "Full OCR text of this page, newline-joined ...",
      "avgConfidence": 98.2
    }
  ]
}
```

## Field reference

| Field            | Type    | Required | Notes |
|------------------|---------|----------|-------|
| `schemaVersion`  | integer | yes      | Must be `2`. Reader skips other versions with a warning. |
| `title`          | string  | yes      | Display title. Processor defaults it from the folder name; a curator may edit it. |
| `pageCount`      | integer | yes      | Number of pages = `pages.length`. |
| `ocrEngine`      | string  | yes      | e.g. `"aws-textract"`. Provenance only. |
| `processedAt`    | string  | yes      | ISO-8601 UTC timestamp. |
| `pages`          | array   | yes      | One entry per page, ordered by `page` (reading order). |
| `pages[].page`   | integer | yes      | 1-based reading-order index. Used for navigation and "open to page". |
| `pages[].image`  | string  | yes      | Image **filename only** (no path), located in the same folder as `metadata.json`. |
| `pages[].label`  | string  | no       | Human page label parsed from the filename (e.g. `"13a"`). Shown in the viewer; falls back to `page`. |
| `pages[].text`   | string  | yes      | Full OCR text for the page. May be empty for blank pages. |
| `pages[].avgConfidence` | number | no | 0–100 mean OCR confidence; diagnostics only. |

## Page ordering
The processor lists images in **lexical (sorted) order**, which yields correct
reading order for zero-padded names including inserts
(`…013.jpg`, `…013a.jpg`, `…014.jpg`, `…014a.jpg`, `…014b.jpg`, `…015.jpg`).
`page` is assigned sequentially over that order.

## Reader expectations
- Treat unknown extra fields as non-fatal (forward-compatible).
- If an image referenced by `pages[].image` is missing, skip that page with a
  warning; if `metadata.json` has `schemaVersion != 2`, skip the whole yearbook
  with a warning rather than crashing.

## History
- **v1** (deprecated): one PDF per yearbook with a same-basename `.json` sidecar.
  Replaced by v2 once yearbooks turned out to be folders of scanned page images.
