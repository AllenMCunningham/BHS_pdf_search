'use strict';

const { contextBridge, ipcRenderer } = require('electron');

/**
 * Typed, minimal IPC surface exposed to the renderer.
 * The renderer has NO access to Node.js, Electron internals, or the filesystem.
 * All file I/O happens in the main process.
 */
contextBridge.exposeInMainWorld('bhsAPI', {
  /** Returns { libraryPath: string, exists: boolean } */
  getLibraryInfo: () => ipcRenderer.invoke('get-library-info'),

  /**
   * Scans / re-scans the library and builds the search index.
   * Returns { libraryPath, exists, stats, warnings, docs:[{id,title,pageCount}] }
   */
  scanLibrary: () => ipcRenderer.invoke('scan-library'),

  /**
   * Search the index.
   * @returns {Promise<Array<{id,yearbookId,title,page,label,pageCount,snippet,score}>>}
   */
  search: (query) => ipcRenderer.invoke('search', { query }),

  /**
   * Get a yearbook's page list (for viewer navigation).
   * @returns {Promise<{ok,title,pageCount,pages:[{page,label}]}>}
   */
  getYearbook: (yearbookId) => ipcRenderer.invoke('get-yearbook', { yearbookId }),

  /**
   * Get a single page image as a data URL.
   * @returns {Promise<{ok,page,label,dataUrl}|{ok:false,error}>}
   */
  getPageImage: (yearbookId, page) =>
    ipcRenderer.invoke('get-page-image', { yearbookId, page }),

  /**
   * Get a small thumbnail (data URL). Omit `page` for the front page, or pass a
   * page number to preview that specific page.
   * @returns {Promise<{ok:true,dataUrl}|{ok:false}>}
   */
  getThumbnail: (yearbookId, page) => ipcRenderer.invoke('get-thumbnail', { yearbookId, page }),

  /** Open the library folder in the OS file manager. */
  openLibraryFolder: () => ipcRenderer.invoke('open-library-folder'),
});
