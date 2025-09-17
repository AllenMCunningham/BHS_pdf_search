#!/usr/bin/env node

// Debug script for Electron app
const { spawn } = require('child_process');
const path = require('path');

console.log('🔍 Debugging BHS PDF Search Electron app...');
console.log('==========================================');

// Set environment variables for debugging
process.env.ELECTRON_ENABLE_LOGGING = '1';
process.env.ELECTRON_ENABLE_STACK_DUMPING = '1';

// Spawn Electron with debugging
const electron = spawn('npx', ['electron', '.'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    NODE_ENV: 'development'
  }
});

electron.on('error', (error) => {
  console.error('❌ Electron failed to start:', error);
});

electron.on('exit', (code) => {
  console.log(`🔍 Electron process exited with code ${code}`);
});

// Handle process termination
process.on('SIGINT', () => {
  console.log('\n🛑 Stopping Electron...');
  electron.kill('SIGINT');
  process.exit(0);
}); 