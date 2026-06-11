# BHS PDF Search — Project Plan

Portable, offline PDF search for the Brooks Historical Society museum. Scanned
yearbook pages (image PDFs) are OCR'd **off-site** with AWS Textract, producing a
JSON sidecar per PDF. A portable **reader app** runs from a USB drive (or any
folder) on an **offline Windows** museum PC, indexes those sidecars, and lets
visitors search names/keywords and jump to the matching page in the original PDF.

## Architecture at a glance

```
Off-site (internet + AWS)                 On the USB / Desktop (offline)
┌─────────────────────────┐               ┌──────────────────────────────┐
│  process_pdf.py         │   produces    │  BHS PDF Search.exe (reader) │
│  scanned.pdf ──▶ Textract│ ───────────▶ │  scans ./library on launch   │
│            ──▶ metadata  │  PDF + .json  │  full-text search → open page│
└─────────────────────────┘               └──────────────────────────────┘
```

### Portable folder layout (same on Desktop or USB)

```
BHS PDF Search/                 ← portable root
├── BHS PDF Search.exe          ← the reader app (Windows portable build)
└── library/                    ← scanned on startup (configurable)
    ├── 1950-yearbook/
    │   ├── 1950-yearbook.pdf
    │   └── 1950-yearbook.json  ← OCR sidecar, same basename
    └── 1951-yearbook/
        ├── 1951-yearbook.pdf
        └── 1951-yearbook.json
```

**Adding content = drop a `*.pdf` + its `*.json` into `library/` and rescan.**
No upload UI, no in-app OCR.

### Key decisions (agreed)
- **OCR:** AWS Textract (async multipage), run off-site. Not bundled in the app.
- **Search:** full OCR page text (index every word per page).
- **Targets:** Windows **portable** (primary) + macOS local build. No Linux.
- **Paths:** content folder resolved **relative to the running app**, not the
  user's home dir, so it travels with the executable.
- **New build:** start the reader app fresh; keep `electron-app/` only as
  reference for the Electron shell.

---

## Phase 0 — Repo prep
- [ ] Move the old `electron-app/` to `reference/electron-app/` (or delete) so the
      fresh app isn't confused with it.
- [ ] Delete the `*_SUMMARY.md` debugging-history files at repo root and under
      `electron-app/` — they describe the abandoned upload/OCR approach.
- [ ] Rewrite the root `README.md` to describe the new two-part architecture.
- [ ] Create top-level folders: `processor/` (the script) and `app/` (the reader).

## Phase 1 — Define the metadata JSON contract (do this first)
This schema is the interface between the processor and the app; lock it before
building either side.

- [ ] Write `docs/metadata-schema.md` and a `processor/schema.json` (JSON Schema).
- [ ] Adopt this shape (v1):

```json
{
  "schemaVersion": 1,
  "title": "1950 Yearbook",
  "sourceFile": "1950-yearbook.pdf",
  "pageCount": 120,
  "ocrEngine": "aws-textract",
  "processedAt": "2026-06-10T00:00:00Z",
  "pages": [
    { "page": 1, "text": "full OCR text of page 1 ...", "avgConfidence": 98.2 }
  ]
}
```

- [ ] Decide sidecar pairing rule: **same basename, `.json` extension**, living
      next to the PDF.
- [ ] (Optional, deferred) Add per-word bounding boxes to enable in-page
      highlight later. Not needed for v1 page-jump.

## Phase 2 — Off-site OCR processor (`processor/`)
Python + AWS SDK. Runs only where AWS is reachable.

- [ ] `process_pdf.py` CLI: input a PDF (or a folder of PDFs), output `.json`
      sidecar(s) next to each PDF.
- [ ] Upload PDF to a working S3 bucket; call Textract
      `StartDocumentTextDetection`; poll `GetDocumentTextDetection` until done.
- [ ] Reassemble `LINE`/`WORD` blocks grouped by the `Page` attribute into
      per-page `text`; compute `avgConfidence` per page.
- [ ] Write the sidecar matching the Phase 1 schema; delete the S3 object after.
- [ ] Config via env/CLI: AWS region, bucket, credentials (never commit keys).
- [ ] Batch mode + resume: skip PDFs that already have an up-to-date `.json`.
- [ ] `requirements.txt` (`boto3`, etc.) and a short `processor/README.md` with
      AWS setup (IAM permissions: Textract + S3) and run examples.
- [ ] Test on `electron-app/test_pdfs/*.pdf` and eyeball OCR quality on a real
      scanned page; tune (e.g. Textract `AnalyzeDocument` vs `DetectText`) if needed.

## Phase 3 — Reader app skeleton (`app/`)
Fresh Electron app. No Express server needed — read files in the main process and
talk to the renderer over IPC.

- [ ] `npm init` + Electron + `electron-builder`; `main.js`, `preload.js`,
      `renderer/` (HTML/JS/CSS).
- [ ] **Library path resolution** with fallbacks, in this order:
      1. `BHS_LIBRARY_DIR` env var (manual override / dev),
      2. `process.env.PORTABLE_EXECUTABLE_DIR` (set by Windows portable build),
      3. directory of the executable (`path.dirname(app.getPath('exe'))`),
      4. `process.cwd()` (dev).
      Then look for `./library` under that base. Show the resolved path in the UI.
- [ ] Harden the shell: `contextIsolation: true`, `nodeIntegration: false`,
      expose only a typed IPC surface in `preload.js`.

## Phase 4 — Library scan + full-text index
- [ ] On launch, recursively scan `library/` for `*.json` sidecars; for each,
      verify the sibling PDF exists and the schema version matches.
- [ ] Build an in-memory full-text index from page `text` using a bundled,
      offline JS engine (**MiniSearch** or FlexSearch). Documents = pages, keyed by
      `{file, page}`, storing a text snippet for previews.
- [ ] Report load stats + any skipped/broken sidecars to the UI.
- [ ] "Rescan library" button; optionally watch the folder (chokidar) to pick up
      newly dropped files without restarting.

## Phase 5 — Search UI
- [ ] Search box (debounced) → IPC → query index → ranked hits.
- [ ] Result rows: document title, page number, highlighted snippet, match count.
- [ ] Support multi-word queries; consider fuzzy/prefix matching for OCR noise and
      partial names.
- [ ] Empty/no-results and "library not found / empty" states.

## Phase 6 — PDF viewer with page jump
- [ ] Embed the original PDF and open to the hit page via Chromium's built-in
      viewer: load `file://<abs path>/file.pdf#page=N` in a `<webview>`/BrowserView.
- [ ] Clicking a result opens the right PDF at the right page.
- [ ] Fallback plan if the built-in viewer is unreliable when packaged: bundle
      `pdf.js` and render to a target page (heavier, fully controllable).
- [ ] Basic viewer controls (zoom, next/prev page).

## Phase 7 — "Add content" workflow
- [ ] Document the drop-in flow: copy `name.pdf` + `name.json` into `library/`,
      then Rescan. (This replaces the old admin/upload panel entirely.)
- [ ] In-app validation: flag PDFs with no sidecar and sidecars with no PDF.
- [ ] (Optional) A tiny "Open library folder" button for convenience.

## Phase 8 — Packaging & portability
- [ ] `electron-builder` config: Windows **`portable`** target (single self-running
      `.exe`, no install — ideal for USB) and macOS `dmg`/`zip` for local builds.
- [ ] Confirm the packaged app resolves `library/` next to the `.exe` (Phase 3)
      on a clean Windows machine, run from a USB stick, **offline**.
- [ ] Verify the same build runs from a Desktop folder (no USB) unchanged.
- [ ] Sort out macOS Gatekeeper for local use (unsigned: right-click→Open, or
      ad-hoc sign) — note it's for your own machines, not distribution.

## Phase 9 — Testing, docs, handoff
- [ ] End-to-end: scan a real yearbook PDF off-site → drop PDF+JSON into
      `library/` → search a known name → land on the correct page.
- [ ] Performance check with a realistic library size (many PDFs / thousands of
      pages): index build time, search latency, memory.
- [ ] Curator guide (non-technical): how to OCR new PDFs and add them to the drive.
- [ ] Final `README.md` covering both the processor and the reader app.

---

## Open questions / things to confirm later
- Display title source: derive from filename, or add a human-friendly `title`
  field the curator can edit in the JSON? (Schema already supports `title`.)
- Do scans ever bundle multiple yearbooks per PDF, or is it one PDF per book?
- Roughly how many PDFs / total pages, to size the index strategy?
- Is page-jump enough, or will you eventually want highlighted matches on the
  page image (drives the optional bounding-box work in Phase 1)?
