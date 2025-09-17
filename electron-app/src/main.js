const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const server = require('./server');

let mainWindow;
let serverInstance;

function createWindow(port = 8081) {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
      preload: path.join(__dirname, 'preload.js')
    },
    icon: path.join(__dirname, '../assets/icon.png'),
    title: 'BHS PDF Search',
    show: false
  });

  // Load the web interface with correct port
  mainWindow.loadURL(`http://localhost:${port}`);
  
  // Show window when ready
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Handle load errors
  mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription) => {
    console.error('Failed to load web interface:', errorCode, errorDescription);
    // Try to reload after a delay
    setTimeout(() => {
      mainWindow.loadURL(`http://localhost:${port}`);
    }, 2000);
  });

  // Handle window closed
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Open DevTools in development
  if (process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools();
  }
}

// Start the server when app is ready
app.whenReady().then(async () => {
  try {
    console.log('Starting BHS PDF Search app...');
    const result = await server.start();
    serverInstance = result.server;
    const port = result.port;
    console.log(`Server started on port ${port}`);
    
    // Update the window to use the correct port
    createWindow(port);
  } catch (error) {
    console.error('Failed to start server:', error);
    app.quit();
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    // Use default port for reactivation
    createWindow(8081);
  }
});

// Handle file selection dialog
ipcMain.handle('select-pdf', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [
      { name: 'PDF Files', extensions: ['pdf'] }
    ]
  });
  
  if (!result.canceled && result.filePaths.length > 0) {
    return result.filePaths[0];
  }
  return null;
});

// Handle app quit
app.on('before-quit', () => {
  if (serverInstance) {
    serverInstance.close();
  }
});
