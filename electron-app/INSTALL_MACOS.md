# macOS Installation Guide

## Quick Installation

1. **Download** the `BHS PDF Search-1.0.0-arm64.dmg` file
2. **Double-click** the DMG file to mount it
3. **Drag** the app to your Applications folder
4. **First Launch**: Right-click the app and select "Open" (you may need to do this twice)

## If You Get a Security Error

### Option 1: System Preferences (Recommended)
1. Go to **System Preferences** → **Security & Privacy**
2. Click the **General** tab
3. Look for a message about "BHS PDF Search" being blocked
4. Click **"Open Anyway"** or **"Allow"**

### Option 2: Terminal Command
```bash
sudo xattr -rd com.apple.quarantine "/Applications/BHS PDF Search.app"
```

### Option 3: Right-Click Open
1. Right-click on the app in Applications
2. Select **"Open"** from the context menu
3. Click **"Open"** in the security dialog

## Why This Happens

The app is not code-signed with an Apple Developer certificate, which is normal for open-source applications. This is a security feature of macOS, not a problem with the app itself.

## Verification

After installation, you can verify the app works by:
1. Opening the app
2. Going to the **Admin** tab
3. Uploading a PDF file
4. Going to the **Search** tab
5. Searching for text in your PDF

## Troubleshooting

### App Won't Open
- Try right-clicking and selecting "Open"
- Check System Preferences → Security & Privacy
- Use the terminal command above

### App Crashes
- Make sure you have macOS 10.13 or later
- Try restarting your computer
- Check that you have sufficient disk space

### PDF Upload Issues
- Ensure the PDF is image-based (scanned documents)
- Try with a smaller PDF file first
- Check that the file is not corrupted

## Support

If you continue to have issues:
1. Check the troubleshooting section above
2. Try the app on a different computer
3. Contact support with specific error messages

---

**The app is safe to use and will work perfectly once installed!** 🚀 