#!/bin/bash

# BHS PDF Search - Electron Build Script

echo "Building BHS PDF Search Electron App..."

# Install dependencies if needed
if [ ! -d "node_modules" ]; then
    echo "Installing dependencies..."
    npm install
fi

# Build for current platform
echo "Building for current platform..."
npm run build

if [ $? -eq 0 ]; then
    echo "✅ Build successful!"
    echo "Check the 'build' directory for your executable"
else
    echo "❌ Build failed!"
    exit 1
fi

# Build for specific platforms
echo "Building for Windows..."
npm run build-win

echo "Building for macOS..."
npm run build-mac

echo "Building for Linux..."
npm run build-linux

echo ""
echo "🎉 All builds complete!"
echo "Check the 'build' directory for your executables:"
echo "- Windows: .exe installer"
echo "- macOS: .dmg file"
echo "- Linux: .AppImage file"
