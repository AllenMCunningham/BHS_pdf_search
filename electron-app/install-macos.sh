#!/bin/bash

# BHS PDF Search - macOS Installation Helper
echo "🚀 BHS PDF Search - macOS Installation Helper"
echo "=============================================="

# Check if app is in Applications
APP_PATH="/Applications/BHS PDF Search.app"

if [ ! -d "$APP_PATH" ]; then
    echo "❌ App not found in Applications folder."
    echo "Please install the app first:"
    echo "1. Double-click the DMG file"
    echo "2. Drag the app to Applications folder"
    echo "3. Run this script again"
    exit 1
fi

echo "✅ Found app in Applications folder"

# Remove quarantine attributes
echo "🔓 Removing security restrictions..."
sudo xattr -rd com.apple.quarantine "$APP_PATH"

if [ $? -eq 0 ]; then
    echo "✅ Security restrictions removed successfully!"
    echo ""
    echo "🎉 Installation complete!"
    echo ""
    echo "You can now:"
    echo "1. Open the app normally from Applications"
    echo "2. Upload PDFs using the Admin tab"
    echo "3. Search content using the Search tab"
    echo ""
    echo "If you still get security warnings:"
    echo "- Right-click the app and select 'Open'"
    echo "- Go to System Preferences → Security & Privacy → General"
    echo "- Click 'Open Anyway'"
else
    echo "❌ Failed to remove security restrictions"
    echo "Try running this script with administrator privileges"
    exit 1
fi 