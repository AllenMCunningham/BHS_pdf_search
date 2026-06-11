'use strict';

// ---------------------------------------------------------------------------
// BHS PDF Search — renderer process JS
// Communicates with main process ONLY via window.bhsAPI (exposed by preload.js)
// NO Node.js / Electron APIs used here.
// ---------------------------------------------------------------------------

const api = window.bhsAPI;

// ---------- DOM refs ----------
const searchInput     = document.getElementById('search-input');
const resultsList     = document.getElementById('results-list');
const resultCount     = document.getElementById('result-count');
const libraryPath     = document.getElementById('library-path');
const indexStats      = document.getElementById('index-stats');
const warningsPanel   = document.getElementById('warnings-panel');
const warningsSummary = document.getElementById('warnings-summary');
const warningsList    = document.getElementById('warnings-list');
const btnRescan       = document.getElementById('btn-rescan');
const btnOpenFolder   = document.getElementById('btn-open-folder');
const btnClear        = document.getElementById('btn-clear');
const btnSearch       = document.getElementById('btn-search');
const listHeading     = document.getElementById('list-heading');

// Views
const searchView = document.getElementById('search-view');
const viewerView = document.getElementById('viewer-view');

// State panels
const stateLoading       = document.getElementById('state-loading');
const stateNoLibrary     = document.getElementById('state-no-library');
const stateNoLibraryPath = document.getElementById('state-no-library-path');
const stateEmptyLibrary  = document.getElementById('state-empty-library');
const stateNoResults     = document.getElementById('state-no-results');

// Viewer refs
const viewerTitle     = document.getElementById('viewer-title');
const viewerImage     = document.getElementById('viewer-image');
const viewerLoading   = document.getElementById('viewer-loading');
const viewerScroll    = document.getElementById('viewer-scroll');
const viewerPrev      = document.getElementById('viewer-prev');
const viewerNext      = document.getElementById('viewer-next');
const viewerPageInput = document.getElementById('viewer-page-input');
const viewerPageOf    = document.getElementById('viewer-page-of');
const viewerZoomIn    = document.getElementById('viewer-zoom-in');
const viewerZoomOut   = document.getElementById('viewer-zoom-out');
const viewerZoomLabel = document.getElementById('viewer-zoom-label');

const ZOOM_MIN = 50, ZOOM_MAX = 400, ZOOM_STEP = 10;

// ---------- State ----------
let allDocs = [];   // all indexed yearbooks (for the default browse view)

// ---------- Helpers ----------

function showOnlyState(el) {
  for (const s of [stateLoading, stateNoLibrary, stateEmptyLibrary, stateNoResults]) {
    s.classList.add('hidden');
  }
  if (el) el.classList.remove('hidden');
}

function clearResults() {
  resultsList.innerHTML = '';
  resultCount.textContent = '';
  listHeading.classList.add('hidden');
  listHeading.textContent = '';
}

function showWarnings(warnings) {
  if (!warnings || warnings.length === 0) {
    warningsPanel.classList.add('hidden');
    return;
  }
  warningsList.innerHTML = '';
  for (const w of warnings) {
    const li = document.createElement('li');
    li.textContent = w;
    warningsList.appendChild(li);
  }
  warningsSummary.textContent = `${warnings.length} warning${warnings.length > 1 ? 's' : ''} (click to expand)`;
  warningsPanel.classList.remove('hidden');
}

function highlightSnippet(text, query) {
  if (!query || !text) return escapeHtml(text || '');
  const terms = query.trim().split(/\s+/).filter(Boolean).map((t) => escapeRegex(t));
  if (terms.length === 0) return escapeHtml(text);
  const re = new RegExp(`(${terms.join('|')})`, 'gi');
  return escapeHtml(text).replace(re, '<span class="highlight">$1</span>');
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Lazily load thumbnails only when a card scrolls into view (handles long
// result lists without firing hundreds of IPC reads at once).
const mainContentEl = document.querySelector('.main-content');
const thumbObserver = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    const el = entry.target;
    thumbObserver.unobserve(el);
    const ybid = el.dataset.ybid;
    const page = el.dataset.page ? parseInt(el.dataset.page, 10) : undefined;
    api.getThumbnail(ybid, page).then((r) => {
      if (r && r.ok) {
        el.style.backgroundImage = `url("${r.dataUrl}")`;
        el.classList.remove('placeholder');
        el.textContent = '';
      }
    }).catch(() => { /* keep placeholder */ });
  }
}, { root: mainContentEl, rootMargin: '250px' });

function observeThumb(el, yearbookId, page) {
  el.dataset.ybid = yearbookId;
  if (page != null) el.dataset.page = String(page);
  thumbObserver.observe(el);
}

// ---------- Scan ----------

async function doScan() {
  clearResults();
  showOnlyState(stateLoading);
  searchInput.disabled = true;
  btnSearch.disabled = true;
  btnRescan.disabled = true;
  warningsPanel.classList.add('hidden');
  indexStats.textContent = '';

  try {
    const data = await api.scanLibrary();
    allDocs = data.docs || [];
    libraryPath.textContent = data.libraryPath;

    if (!data.exists) {
      stateNoLibraryPath.textContent = data.libraryPath;
      showOnlyState(stateNoLibrary);
      showWarnings(data.warnings);
      return;
    }

    const { stats } = data;
    if (stats.indexedPages === 0) {
      showOnlyState(stateEmptyLibrary);
      showWarnings(data.warnings);
      indexStats.textContent = 'No yearbooks found';
      return;
    }

    indexStats.textContent =
      `${stats.indexedPages.toLocaleString()} pages across ${stats.totalBooks} yearbook${stats.totalBooks !== 1 ? 's' : ''}` +
      (stats.skippedBooks > 0 ? ` · ${stats.skippedBooks} skipped` : '');

    searchInput.disabled = false;
    btnSearch.disabled = false;
    showWarnings(data.warnings);
    showAllDocs(); // default view: browse all yearbooks

  } catch (err) {
    indexStats.textContent = 'Scan failed: ' + err.message;
    showOnlyState(null);
  } finally {
    btnRescan.disabled = false;
  }
}

// ---------- Default view: all yearbooks ----------

function showAllDocs() {
  clearResults();
  showOnlyState(null);

  if (allDocs.length === 0) {
    showOnlyState(stateEmptyLibrary);
    return;
  }

  listHeading.textContent = `All yearbooks (${allDocs.length})`;
  listHeading.classList.remove('hidden');
  resultCount.textContent = `${allDocs.length} yearbook${allDocs.length !== 1 ? 's' : ''}`;

  const frag = document.createDocumentFragment();
  for (const doc of allDocs) {
    const li = document.createElement('li');
    li.className = 'result-item doc-item';
    li.setAttribute('tabindex', '0');
    li.setAttribute('role', 'button');
    li.setAttribute('aria-label', `Open ${doc.title}`);

    const pages = doc.pageCount ? `${doc.pageCount} page${doc.pageCount !== 1 ? 's' : ''}` : '';
    const badge = doc.searchable
      ? '<span class="badge badge-searchable">Searchable</span>'
      : '<span class="badge badge-unsearchable">Not searchable</span>';

    li.innerHTML = `
      <div class="doc-thumb placeholder">&#x1F4D6;</div>
      <div class="doc-body">
        <div class="result-header">
          <span class="result-title">${escapeHtml(doc.title)}</span>
          ${badge}
        </div>
        <div class="doc-meta">${escapeHtml(pages)}</div>
      </div>
      <span class="doc-open-hint">Open &#x2192;</span>
    `;

    const open = () => openYearbook(doc.id, 1, doc.title);
    li.addEventListener('click', open);
    li.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
    });
    frag.appendChild(li);
    observeThumb(li.querySelector('.doc-thumb'), doc.id); // front-page preview
  }
  resultsList.appendChild(frag);
}

// ---------- Search ----------

let debounceTimer = null;

function onSearchInput() {
  btnClear.classList.toggle('hidden', !searchInput.value);
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(doSearch, 260);
}

function runSearchNow() {
  clearTimeout(debounceTimer);
  doSearch();
}

function clearSearch() {
  searchInput.value = '';
  btnClear.classList.add('hidden');
  clearTimeout(debounceTimer);
  showAllDocs();
  searchInput.focus();
}

async function doSearch() {
  const query = searchInput.value.trim();
  if (!query) { showAllDocs(); return; }

  try {
    const results = await api.search(query);
    renderResults(results, query);
  } catch (err) {
    clearResults();
    resultCount.textContent = 'Search error: ' + err.message;
  }
}

function renderResults(results, query) {
  clearResults();

  if (results.length === 0) {
    showOnlyState(stateNoResults);
    resultCount.textContent = '0 results';
    return;
  }

  showOnlyState(null);
  resultCount.textContent = `${results.length.toLocaleString()} result${results.length !== 1 ? 's' : ''}`;

  const frag = document.createDocumentFragment();
  for (const hit of results) {
    const li = document.createElement('li');
    li.className = 'result-item with-thumb';
    li.setAttribute('tabindex', '0');
    li.setAttribute('role', 'button');
    li.setAttribute('aria-label', `${hit.title}, page ${hit.label}`);

    const snippetHtml = highlightSnippet(hit.snippet, query);
    li.innerHTML = `
      <div class="result-thumb placeholder">&#x1F4C4;</div>
      <div class="result-body">
        <div class="result-header">
          <span class="result-title">${escapeHtml(hit.title)}</span>
          <span class="result-page">p. ${escapeHtml(hit.label)}</span>
        </div>
        <div class="result-snippet">${snippetHtml}</div>
      </div>
    `;

    const open = () => openYearbook(hit.yearbookId, hit.page, hit.title);
    li.addEventListener('click', open);
    li.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
    });
    frag.appendChild(li);
    observeThumb(li.querySelector('.result-thumb'), hit.yearbookId, hit.page); // matched-page preview
  }
  resultsList.appendChild(frag);
}

// ---------------------------------------------------------------------------
// In-app image viewer
// ---------------------------------------------------------------------------

let viewYearbookId = null;
let viewTitle = '';
let viewPages = [];   // [{page,label}] in reading order
let viewPos = 0;      // 0-based index into viewPages
let viewZoom = 100;

async function openYearbook(yearbookId, page, title) {
  const yb = await api.getYearbook(yearbookId);
  if (!yb || !yb.ok || !yb.pages.length) {
    alert((yb && yb.error) || 'Could not open yearbook.');
    return;
  }

  viewYearbookId = yearbookId;
  viewTitle = title || yb.title;
  viewPages = yb.pages;
  viewZoom = 100; // 100% = fit to screen

  let pos = viewPages.findIndex((p) => p.page === page);
  if (pos < 0) pos = 0;

  // Swap to viewer view, then load the page image.
  searchView.classList.add('hidden');
  viewerView.classList.remove('hidden');
  await showPage(pos);
}

async function showPage(pos) {
  if (pos < 0) pos = 0;
  if (pos > viewPages.length - 1) pos = viewPages.length - 1;
  viewPos = pos;
  const p = viewPages[pos];

  viewerTitle.textContent = `${viewTitle} — p. ${p.label}`;
  viewerPageInput.value = pos + 1;
  viewerPageOf.textContent = `/ ${viewPages.length}`;
  viewZoom = 100; // reset to fit on each page change
  updateNavButtons();

  viewerLoading.classList.remove('hidden');
  const res = await api.getPageImage(viewYearbookId, p.page);
  // Ignore if the user navigated away while loading.
  if (viewPos !== pos) return;
  viewerLoading.classList.add('hidden');

  if (res && res.ok) {
    // applyZoom runs on the image 'load' event (need natural dimensions).
    viewerImage.src = res.dataUrl;
  } else {
    viewerImage.removeAttribute('src');
    viewerImage.alt = (res && res.error) || 'Image failed to load';
  }
}

function closeViewer() {
  viewerView.classList.add('hidden');
  searchView.classList.remove('hidden');
  viewerImage.removeAttribute('src');
  viewYearbookId = null;
  viewPages = [];
}

function updateNavButtons() {
  viewerPrev.disabled = viewPos <= 0;
  viewerNext.disabled = viewPos >= viewPages.length - 1;
}

function setZoom(z) {
  viewZoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z));
  applyZoom();
}

function applyZoom() {
  const natW = viewerImage.naturalWidth;
  const natH = viewerImage.naturalHeight;
  viewerZoomLabel.textContent = viewZoom + '%';
  viewerZoomOut.disabled = viewZoom <= ZOOM_MIN;
  viewerZoomIn.disabled = viewZoom >= ZOOM_MAX;
  if (!natW || !natH) return;

  // 100% = fit the whole page within the scroll area; zoom scales from there.
  const availW = viewerScroll.clientWidth - 48;  // 24px padding each side
  const availH = viewerScroll.clientHeight - 48;
  const fitScale = Math.min(availW / natW, availH / natH);
  const width = Math.max(1, natW * fitScale * (viewZoom / 100));
  viewerImage.style.maxWidth = 'none';
  viewerImage.style.maxHeight = 'none';
  viewerImage.style.width = width + 'px';
}

// ---------- Event listeners ----------

searchInput.addEventListener('input', onSearchInput);
searchInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); runSearchNow(); }
});
btnSearch.addEventListener('click', runSearchNow);
btnClear.addEventListener('click', clearSearch);
btnRescan.addEventListener('click', () => doScan());
btnOpenFolder.addEventListener('click', async () => { await api.openLibraryFolder(); });

document.getElementById('btn-back').addEventListener('click', closeViewer);
viewerPrev.addEventListener('click', () => showPage(viewPos - 1));
viewerNext.addEventListener('click', () => showPage(viewPos + 1));
viewerPageInput.addEventListener('change', () => {
  const v = parseInt(viewerPageInput.value, 10);
  if (!isNaN(v)) showPage(v - 1);
});
viewerZoomIn.addEventListener('click', () => setZoom(viewZoom + ZOOM_STEP));
viewerZoomOut.addEventListener('click', () => setZoom(viewZoom - ZOOM_STEP));

// Recompute fit/zoom once the image has its natural dimensions, and on resize.
viewerImage.addEventListener('load', applyZoom);
window.addEventListener('resize', () => {
  if (!viewerView.classList.contains('hidden')) applyZoom();
});

document.addEventListener('keydown', (e) => {
  const inViewer = !viewerView.classList.contains('hidden');
  if (inViewer) {
    if (e.key === 'Escape') { closeViewer(); return; }
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { showPage(viewPos + 1); return; }
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') { showPage(viewPos - 1); return; }
  } else if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
    e.preventDefault();
    searchInput.focus();
    searchInput.select();
  }
});

// ---------- Init ----------

(async function init() {
  try {
    const info = await api.getLibraryInfo();
    libraryPath.textContent = info.libraryPath;
  } catch (_) { /* ignore */ }
  await doScan();
})();
