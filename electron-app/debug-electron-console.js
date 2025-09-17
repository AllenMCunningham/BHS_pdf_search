#!/usr/bin/env node

// Debug Electron with console output
const { app, BrowserWindow } = require('electron');
const path = require('path');

console.log('🔍 Starting Electron with debug output...');

let mainWindow;

function createWindow() {
  console.log('Creating main window...');
  
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'src/preload.js')
    }
  });

  // Enable DevTools for debugging
  mainWindow.webContents.openDevTools();
  
  console.log('Loading server...');
  
  // Start the server
  const server = require('./src/server');
  server.start().then(({ server: serverInstance, port }) => {
    console.log(`Server started on port ${port}`);
    
    // Load the web interface
    mainWindow.loadURL(`http://localhost:${port}`);
    
    // Log any load failures
    mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription) => {
      console.error('Failed to load web interface:', errorCode, errorDescription);
    });
    
    // Log console messages from renderer
    mainWindow.webContents.on('console-message', (event, level, message, line, sourceId) => {
      console.log(`Renderer Console [${level}]:`, message);
    });
    
  }).catch(error => {
    console.error('Failed to start server:', error);
    app.quit();
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
}); 