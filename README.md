# BHS PDF Search

Portable, offline full-text search over scanned historical yearbooks for the
**Brooks Historical Society** museum. The museum PC is **not connected to the
internet**, and the whole thing runs from a **USB drive** (or any folder).

Each yearbook is a **folder of scanned page images** (one image per page). The
pages are OCR'd **off-site** with AWS Textract, producing a `metadata.json`
inside the folder. A portable reader app then runs **offline**, indexes that
text, and lets visitors search names/keywords and jump straight to the matching
page image.

> The name "PDF Search" is historical — the source material turned out to be
> folders of page images, not PDFs.

## Architecture

```
Off-site (internet + AWS)                    On the USB / Desktop (offline)
┌──────────────────────────────┐            ┌──────────────────────────────┐
│ processor/process_yearbook.py│  produces  │  app/  (Electron reader)     │
│  page images ─▶ Textract     │ ─────────▶ │  scans ./library on launch   │
│              ─▶ metadata.json │  folder of │  search text → open page img │
└──────────────────────────────┘  images+json└─────────────────────────────┘
```

## Repository layout

| Path | What it is |
|------|------------|
| [`processor/`](processor/) | Off-site OCR script (Python + AWS Textract). OCRs a yearbook folder of images into a `metadata.json`. Runs where AWS is reachable. |
| [`app/`](app/) | Portable offline reader (Electron). Scans a `library/` folder next to itself, indexes the page text, searches, and shows page images. No OCR, no upload, no server. |
| [`docs/metadata-schema.md`](docs/metadata-schema.md) | **The contract** between the two halves — the v2 `metadata.json` schema. |
| [`PROJECT_PLAN.md`](PROJECT_PLAN.md) | Phased build plan and design decisions. |

## Portable folder layout (same on Desktop or USB)

```
BHS PDF Search/                 ← portable root
├── BHS PDF Search.exe          ← the reader app (Windows portable build)
└── library/                    ← scanned on startup
    └── Willoria 1949-50/       ← one yearbook = one folder
        ├── metadata.json       ← OCR text (lives inside the folder)
        ├── 1949-50 000.jpg
        ├── 1949-50 001.jpg
        └── …
```

**Adding content = drop a yearbook folder (images + `metadata.json`) into
`library/` and Resync.**

## Quick start

### OCR a yearbook (off-site, needs AWS)
```bash
cd processor
pip install -r requirements.txt
python process_yearbook.py "/path/to/Willoria 1949-50"   # writes metadata.json inside it
```
See [`processor/README.md`](processor/README.md) for AWS/IAM setup (just
`textract:DetectDocumentText` — no S3 needed).

### Run the reader (offline)
```bash
cd app
npm install
npm start                                        # scans ./library, ships with a sample
```
See [`app/README.md`](app/README.md) for the library convention and build commands
(Windows portable + macOS).

## Key decisions
- **OCR:** AWS Textract (`DetectDocumentText` per image), off-site only — never
  bundled in the app.
- **Search:** full OCR page text (no manual tagging).
- **Targets:** Windows portable (museum) + local macOS builds. No Linux.
- **Paths:** the `library/` folder is resolved **relative to the running app**, so
  it travels with the executable on a USB stick or in a Desktop folder.
