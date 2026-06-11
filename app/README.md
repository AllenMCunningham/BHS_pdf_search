# BHS PDF Search — Reader App

Portable, offline Electron desktop app for searching scanned yearbooks.
Runs from a USB drive or any folder — no internet required.

## Quick start (development)

```bash
cd app/
npm install
npm start
```

The app opens, scans `app/library/`, and lists every document by default.
Type a name (e.g. "Johnson" or "Thompson") to see ranked results; click any
document or result to open the PDF — to page 1, or to the matching page for a
search hit. The PDF opens **in the app**; use **← Back** (or Esc) to return.

Pass `--dev` to open DevTools:

```bash
npm start -- --dev
```

## Library folder convention

A **yearbook is a folder** of scanned page images plus a `metadata.json`:

```
BHS PDF Search/               ← portable root (USB or Desktop folder)
├── "BHS PDF Search.exe"      ← Windows portable build
└── library/
    ├── Willoria 1949-50/
    │   ├── metadata.json      ← OCR text (lives inside the folder)
    │   ├── 1949-50 000.jpg
    │   ├── 1949-50 001.jpg
    │   └── …
    └── Willoria 1950-51/
        ├── metadata.json
        └── …
```

**Rule:** each yearbook folder contains one `metadata.json` (schema v2)
describing its page images. The app recursively scans `library/` for any
`metadata.json`, so folders may be nested however you like.

## Library path resolution (priority order)

1. `BHS_LIBRARY_DIR` environment variable — set this for dev overrides.
2. `PORTABLE_EXECUTABLE_DIR` — set automatically by the Windows portable
   build; points to the folder containing the `.exe`.
3. Directory of the running executable (`app.getPath('exe')`).
4. `process.cwd()` — used during `npm start` in development.

The resolved path is shown in the status bar.

## Adding content ("drop-in" workflow)

1. OCR the yearbook folder with the off-site processor
   (`processor/process_yearbook.py`), which writes `metadata.json` into it.
2. Copy the whole folder (images + `metadata.json`) into `library/`
   (nesting is fine).
3. Click **Resync Library** in the app.

The new content is searchable immediately — no restart required. A folder of
images with **no** `metadata.json` still appears as browsable (you can page
through the scans) but is marked "not searchable" until it's OCR'd.

## metadata.json schema

See `/docs/metadata-schema.md` for the full contract.  Key fields:

| Field            | Type    | Notes                                          |
|------------------|---------|------------------------------------------------|
| `schemaVersion`  | integer | Must be `2`                                    |
| `title`          | string  | Display name (defaults to folder name)         |
| `pages[].page`   | integer | 1-based reading-order index                    |
| `pages[].image`  | string  | Image filename (no path), beside metadata.json |
| `pages[].label`  | string  | Page label parsed from the filename (e.g. `13a`)|
| `pages[].text`  | string  | Full OCR text for that page                   |

## Build commands

### Windows portable (primary target)

```bash
npm run build:win
# Output: dist/"BHS PDF Search.exe"
```

The portable `.exe` bundles everything; copy it + `library/` to a USB
stick and it runs offline on any Windows 10/11 machine — no installation.

### macOS

```bash
npm run build:mac
# Output: dist/"BHS PDF Search-1.0.0.dmg" + .zip
```

For local/unsigned macOS use, right-click → Open the first time to bypass
Gatekeeper (since the build is unsigned for personal use).

### Both platforms

```bash
npm run build
```

## Architecture notes

- **Main process** (`src/main.js`): all file I/O, library scanning, and
  MiniSearch indexing happen here.  The renderer has zero Node access.
- **Preload** (`src/preload.js`): exposes a typed, minimal `window.bhsAPI`
  surface — `scanLibrary`, `search`, `openPdf`, `openLibraryFolder`.
- **Renderer** (`renderer/`): plain HTML/CSS/JS — no framework, no bundler.
- **Search**: [MiniSearch](https://lucaong.github.io/minisearch/) — fully
  offline, bundled, supports prefix + fuzzy matching for OCR noise.
- **PDF viewer**: in-app — Chromium's built-in PDF plugin loaded in a
  `<webview>` embedded in the main window via `file:///path/to.pdf#page=N`
  (no separate window). If the built-in viewer misbehaves in the packaged
  build, the fallback is to bundle `pdf.js` (see PLAN-B note in
  `src/main.js`).

## Keyboard shortcuts

| Shortcut      | Action                  |
|---------------|-------------------------|
| Ctrl/Cmd + F  | Focus the search box    |
| Enter / Space | Open selected result    |
| Tab           | Navigate results        |
