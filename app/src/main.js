'use strict';

const { app, BrowserWindow, ipcMain, shell, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const MiniSearch = require('minisearch');

// ---------------------------------------------------------------------------
// Library path resolution
// Priority:
//   1. BHS_LIBRARY_DIR env var (dev override)
//   2. PORTABLE_EXECUTABLE_DIR (set by Windows portable .exe)
//   3. directory of the running executable
//   4. process.cwd() (dev fallback)
// Then append /library to the resolved base.
// ---------------------------------------------------------------------------
function resolveLibraryPath() {
  const candidates = [
    process.env.BHS_LIBRARY_DIR ? path.resolve(process.env.BHS_LIBRARY_DIR) : null,
    process.env.PORTABLE_EXECUTABLE_DIR
      ? path.join(process.env.PORTABLE_EXECUTABLE_DIR, 'library')
      : null,
    path.join(path.dirname(app.getPath('exe')), 'library'),
    path.join(process.cwd(), 'library'),
  ];

  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      if (fs.statSync(candidate).isDirectory()) {
        return { libraryPath: candidate, exists: true };
      }
    } catch (_) { /* not found — try next */ }
  }

  const base =
    process.env.PORTABLE_EXECUTABLE_DIR ||
    path.dirname(app.getPath('exe')) ||
    process.cwd();
  return { libraryPath: path.join(base, 'library'), exists: false };
}

// ---------------------------------------------------------------------------
// Scan + index — runs in main process (Node), never in renderer
// A "yearbook" is a folder containing a metadata.json (schema v2) + page images.
// ---------------------------------------------------------------------------
let searchIndex = null;
let yearbooks = new Map(); // id (abs dir) -> { id, title, dir, pageCount, pages:[{page,label,image(abs)}] }
let scanWarnings = [];
let scanStats = { totalBooks: 0, indexedPages: 0, skippedBooks: 0 };
let libraryRoot = null;

const IMAGE_RE = /\.(jpe?g|png|gif|webp|bmp|tiff?)$/i;

function mimeFor(file) {
  const ext = path.extname(file).toLowerCase();
  switch (ext) {
    case '.png': return 'image/png';
    case '.gif': return 'image/gif';
    case '.webp': return 'image/webp';
    case '.bmp': return 'image/bmp';
    case '.tif':
    case '.tiff': return 'image/tiff';
    default: return 'image/jpeg';
  }
}

/** Image files directly inside a folder, in lexical (reading) order. */
function listImages(dir) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (_) { return []; }
  return entries
    .filter((e) => e.isFile() && IMAGE_RE.test(e.name))
    .map((e) => e.name)
    .sort((a, b) => a.localeCompare(b));
}

/** Derive a human page label from an image filename (last whitespace token). */
function pageLabel(name) {
  const stem = name.replace(/\.[^.]+$/, '');
  const parts = stem.split(/\s+/);
  return parts[parts.length - 1] || stem;
}

/**
 * Recursively find candidate yearbook folders: any folder that either contains
 * a metadata.json (searchable) or directly contains page images (browsable).
 */
function findYearbookDirs(root) {
  const dirs = new Set();
  (function walk(current) {
    let entries;
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch (_) { return; }
    const hasMeta = entries.some((e) => e.isFile() && e.name === 'metadata.json');
    const hasImage = entries.some((e) => e.isFile() && IMAGE_RE.test(e.name));
    if (hasMeta || hasImage) dirs.add(current);
    for (const entry of entries) {
      if (entry.isDirectory()) walk(path.join(current, entry.name));
    }
  })(root);
  return [...dirs];
}

function buildSnippet(text, maxLen = 200) {
  if (!text) return '';
  const trimmed = text.replace(/\s+/g, ' ').trim();
  return trimmed.length > maxLen ? trimmed.slice(0, maxLen) + '…' : trimmed;
}

/** Load all yearbooks + build the MiniSearch index. */
function buildIndex(libraryPath) {
  const warnings = [];
  const stats = { totalBooks: 0, indexedPages: 0, skippedBooks: 0 };
  const books = new Map();

  const dirs = findYearbookDirs(libraryPath);

  const index = new MiniSearch({
    fields: ['text'],
    storeFields: ['title', 'yearbookId', 'page', 'label', 'snippet', 'pageCount'],
    searchOptions: { boost: { text: 1 }, fuzzy: 0.2, prefix: true },
  });

  for (const dir of dirs) {
    const id = dir; // absolute folder path is a stable id
    const metaPath = path.join(dir, 'metadata.json');
    const hasMeta = fs.existsSync(metaPath);

    let title = path.basename(dir);
    let searchable = false;
    const pages = [];       // { page, label, image(abs) }
    const pageDocs = [];     // search docs (only when searchable + has text)

    if (hasMeta) {
      let meta;
      try {
        meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      } catch (err) {
        stats.skippedBooks++;
        warnings.push(`Cannot parse ${metaPath}: ${err.message}`);
        continue;
      }
      if (meta.schemaVersion !== 2 || !Array.isArray(meta.pages)) {
        stats.skippedBooks++;
        warnings.push(`Skipping ${dir}: bad metadata.json (schemaVersion ${meta.schemaVersion})`);
        continue;
      }
      title = meta.title || title;
      searchable = true;
      for (const pg of meta.pages) {
        if (typeof pg.page !== 'number' || typeof pg.image !== 'string') continue;
        const imageAbs = path.join(dir, pg.image);
        if (!fs.existsSync(imageAbs)) {
          warnings.push(`Missing image in ${title}: ${pg.image} (page ${pg.page})`);
          continue;
        }
        const label = pg.label != null ? String(pg.label) : String(pg.page);
        pages.push({ page: pg.page, label, image: imageAbs });
        const text = typeof pg.text === 'string' ? pg.text : '';
        pageDocs.push({
          id: `${id}::${pg.page}`,
          text, title, yearbookId: id, page: pg.page, label,
          snippet: buildSnippet(text), pageCount: meta.pages.length,
        });
      }
      pages.sort((a, b) => a.page - b.page);
    } else {
      // Image-only folder: browsable but not searchable.
      const imgs = listImages(dir);
      imgs.forEach((name, i) => {
        pages.push({ page: i + 1, label: pageLabel(name), image: path.join(dir, name) });
      });
    }

    if (pages.length === 0) {
      stats.skippedBooks++;
      warnings.push(`Skipping ${dir}: no usable page images found`);
      continue;
    }

    if (pageDocs.length > 0) {
      index.addAll(pageDocs);
      stats.indexedPages += pageDocs.length;
    }
    stats.totalBooks++;
    books.set(id, { id, title, dir, pageCount: pages.length, searchable, pages });
  }

  return { index, stats, warnings, books };
}

/** Look up a page's absolute image path, guarding it stays inside the library. */
function resolvePageImage(yearbookId, page) {
  const book = yearbooks.get(yearbookId);
  if (!book) return null;
  const entry = book.pages.find((p) => p.page === page);
  if (!entry) return null;
  // Safety: the image must live under the library root.
  const rel = path.relative(libraryRoot || '', entry.image);
  if (rel.startsWith('..') || path.isAbsolute(rel)) return null;
  return entry;
}

// ---------------------------------------------------------------------------
// BrowserWindow
// ---------------------------------------------------------------------------
let mainWindow = null;

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    title: 'Brooks Historical Society - Willoria Explorer',
    backgroundColor: '#f5f5f5',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      preload: path.join(__dirname, 'preload.js'),
    },
    show: false,
  });

  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.on('closed', () => { mainWindow = null; });

  if (process.argv.includes('--dev')) mainWindow.webContents.openDevTools();
}

app.whenReady().then(createMainWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
});

// ---------------------------------------------------------------------------
// IPC handlers
// ---------------------------------------------------------------------------

ipcMain.handle('get-library-info', () => {
  const { libraryPath, exists } = resolveLibraryPath();
  return { libraryPath, exists };
});

ipcMain.handle('scan-library', async () => {
  const { libraryPath, exists } = resolveLibraryPath();
  libraryRoot = libraryPath;

  if (!exists) {
    searchIndex = null;
    yearbooks = new Map();
    return {
      libraryPath,
      exists: false,
      stats: { totalBooks: 0, indexedPages: 0, skippedBooks: 0 },
      warnings: [`Library folder not found: ${libraryPath}`],
      docs: [],
    };
  }

  const result = buildIndex(libraryPath);
  searchIndex = result.index;
  yearbooks = result.books;
  scanWarnings = result.warnings;
  scanStats = result.stats;

  const docs = [...yearbooks.values()]
    .map((b) => ({ id: b.id, title: b.title, pageCount: b.pageCount, searchable: b.searchable }))
    .sort((a, b) => a.title.localeCompare(b.title));

  return { libraryPath, exists: true, stats: scanStats, warnings: scanWarnings, docs };
});

ipcMain.handle('search', (_event, { query }) => {
  if (!searchIndex || !query || !query.trim()) return [];
  const raw = searchIndex.search(query, { fuzzy: 0.2, prefix: true, boost: { text: 1 } });
  return raw.slice(0, 200).map((hit) => ({
    id: hit.id,
    yearbookId: hit.yearbookId,
    title: hit.title,
    page: hit.page,
    label: hit.label,
    pageCount: hit.pageCount,
    snippet: hit.snippet,
    score: hit.score,
  }));
});

// Returns the page list (page + label) for a yearbook so the viewer can navigate.
ipcMain.handle('get-yearbook', (_event, { yearbookId }) => {
  const book = yearbooks.get(yearbookId);
  if (!book) return { ok: false, error: 'Yearbook not found' };
  return {
    ok: true,
    title: book.title,
    pageCount: book.pageCount,
    pages: book.pages.map((p) => ({ page: p.page, label: p.label })),
  };
});

// Reads a single page image and returns it as a data URL for the renderer.
ipcMain.handle('get-page-image', (_event, { yearbookId, page }) => {
  const entry = resolvePageImage(yearbookId, page);
  if (!entry) return { ok: false, error: `Image not found for page ${page}` };
  try {
    const buf = fs.readFileSync(entry.image);
    const dataUrl = `data:${mimeFor(entry.image)};base64,${buf.toString('base64')}`;
    return { ok: true, page: entry.page, label: entry.label, dataUrl };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// Returns a small downscaled thumbnail (data URL). Defaults to the front page;
// pass `page` to preview a specific page (used by search results).
ipcMain.handle('get-thumbnail', (_event, { yearbookId, page }) => {
  const book = yearbooks.get(yearbookId);
  if (!book || book.pages.length === 0) return { ok: false };
  let entry = book.pages[0];
  if (page != null) {
    const found = book.pages.find((p) => p.page === page);
    if (found) entry = found;
  }
  try {
    const img = nativeImage.createFromPath(entry.image);
    if (img.isEmpty()) return { ok: false };
    const thumb = img.resize({ width: 200 }); // height auto, preserves aspect
    return { ok: true, dataUrl: thumb.toDataURL() };
  } catch (_) {
    return { ok: false };
  }
});

ipcMain.handle('open-library-folder', async () => {
  const { libraryPath } = resolveLibraryPath();
  await shell.openPath(libraryPath);
  return { ok: true };
});
