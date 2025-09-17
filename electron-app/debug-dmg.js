#!/usr/bin/env node

// Debug script to test the built DMG contents
const fs = require('fs');
const path = require('path');

console.log('🔍 Debugging DMG contents...');
console.log('================================');

const appPath = 'build/mac-arm64/BHS PDF Search.app';
const asarPath = path.join(appPath, 'Contents/Resources/app.asar');

console.log('Checking app structure...');
console.log('App path:', appPath);
console.log('ASAR path:', asarPath);

// Check if files exist
console.log('\nFile existence:');
console.log('App exists:', fs.existsSync(appPath));
console.log('ASAR exists:', fs.existsSync(asarPath));

// Check executable
const executablePath = path.join(appPath, 'Contents/MacOS/BHS PDF Search');
console.log('Executable exists:', fs.existsSync(executablePath));

// Check Info.plist
const infoPlistPath = path.join(appPath, 'Contents/Info.plist');
console.log('Info.plist exists:', fs.existsSync(infoPlistPath));

// Try to read Info.plist
try {
  const infoPlist = fs.readFileSync(infoPlistPath, 'utf8');
  console.log('\nInfo.plist contents (first 500 chars):');
  console.log(infoPlist.substring(0, 500));
} catch (error) {
  console.error('Error reading Info.plist:', error.message);
}

// Check if we can run the executable
console.log('\nTrying to run executable...');
const { spawn } = require('child_process');

try {
  const child = spawn(executablePath, [], {
    stdio: ['pipe', 'pipe', 'pipe']
  });

  let output = '';
  let errorOutput = '';

  child.stdout.on('data', (data) => {
    output += data.toString();
  });

  child.stderr.on('data', (data) => {
    errorOutput += data.toString();
  });

  child.on('close', (code) => {
    console.log(`Executable exited with code ${code}`);
    if (output) {
      console.log('STDOUT:', output);
    }
    if (errorOutput) {
      console.log('STDERR:', errorOutput);
    }
  });

  // Kill after 5 seconds
  setTimeout(() => {
    child.kill();
  }, 5000);

} catch (error) {
  console.error('Error running executable:', error.message);
} 