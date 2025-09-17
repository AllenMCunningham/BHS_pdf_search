# Troubleshooting Guide

## Common macOS Installation Issues

### Issue: "App can't be opened because it is from an unidentified developer"

**Solution 1: System Preferences**
1. Go to **System Preferences** → **Security & Privacy**
2. Click the **General** tab
3. Look for "BHS PDF Search" in the list
4. Click **"Open Anyway"** or **"Allow"**

**Solution 2: Right-Click Method**
1. Right-click on the app in Applications folder
2. Select **"Open"** from the context menu
3. Click **"Open"** in the security dialog

**Solution 3: Terminal Command**
```bash
sudo xattr -rd com.apple.quarantine "/Applications/BHS PDF Search.app"
```

### Issue: "App is damaged and can't be opened"

**Solution:**
```bash
sudo xattr -rd com.apple.quarantine "/Applications/BHS PDF Search.app"
```

### Issue: App crashes on startup

**Possible Causes:**
- macOS version too old (needs 10.13+)
- Insufficient disk space
- Corrupted installation

**Solutions:**
1. **Check macOS version**: Go to Apple menu → About This Mac
2. **Free up disk space**: Need at least 500MB free
3. **Reinstall**: Delete app and reinstall from DMG
4. **Restart computer**: Sometimes helps with system issues

### Issue: Can't upload PDFs

**Possible Causes:**
- PDF is not image-based
- File is corrupted
- File is too large
- App doesn't have file access

**Solutions:**
1. **Check PDF type**: Ensure it's a scanned/image-based PDF
2. **Try smaller file**: Start with a 1-2 page PDF
3. **Check file integrity**: Try opening in Preview first
4. **Grant file access**: Go to System Preferences → Security & Privacy → Privacy → Files and Folders

### Issue: Search not working

**Possible Causes:**
- PDF not properly processed
- OCR failed
- No text found in PDF

**Solutions:**
1. **Check PDF type**: Must be image-based (scanned documents)
2. **Try different search terms**: Use simple words first
3. **Re-upload PDF**: Delete and upload again
4. **Check file quality**: Ensure scanned pages are clear

### Issue: App is slow

**Possible Causes:**
- Large PDF files
- Insufficient RAM
- First-time OCR processing

**Solutions:**
1. **Close other apps**: Free up system resources
2. **Use smaller PDFs**: Break large documents into smaller files
3. **Wait for processing**: First upload takes longer due to OCR
4. **Restart app**: Sometimes helps with memory issues

## System Requirements

### Minimum Requirements:
- **macOS**: 10.13 (High Sierra) or later
- **RAM**: 4GB minimum, 8GB recommended
- **Storage**: 500MB free space
- **Architecture**: Apple Silicon (M1/M2) or Intel

### Recommended:
- **macOS**: 12.0 (Monterey) or later
- **RAM**: 8GB or more
- **Storage**: 2GB free space
- **Processor**: Apple Silicon for best performance

## Performance Tips

### For Large PDFs:
1. **Break into smaller files**: Upload 10-20 pages at a time
2. **Use clear scans**: Ensure good image quality
3. **Close other apps**: Free up system resources
4. **Be patient**: OCR takes time for large documents

### For Better Search Results:
1. **Use specific terms**: Instead of "the", try "contract" or "invoice"
2. **Try variations**: "invoice" vs "invoices" vs "billing"
3. **Check spelling**: Ensure search terms are spelled correctly
4. **Use quotes**: For exact phrases like "invoice number"

## Getting Help

### Before Contacting Support:
1. **Check this guide**: Most issues are covered here
2. **Try the solutions**: Work through the troubleshooting steps
3. **Note error messages**: Exact error text helps diagnose issues
4. **Test with different PDFs**: Try with a simple 1-page document

### When Contacting Support:
- **Include error messages**: Copy the exact text
- **Describe your system**: macOS version, RAM, etc.
- **Explain what you tried**: List the troubleshooting steps you attempted
- **Provide sample files**: If possible, share a problematic PDF

## Advanced Users

### Manual Installation:
```bash
# Mount DMG
hdiutil attach "BHS PDF Search-1.0.0-arm64.dmg"

# Copy to Applications
cp -R "/Volumes/BHS PDF Search/BHS PDF Search.app" /Applications/

# Unmount DMG
hdiutil detach "/Volumes/BHS PDF Search"

# Remove quarantine
sudo xattr -rd com.apple.quarantine "/Applications/BHS PDF Search.app"
```

### Check App Logs:
```bash
# View app logs
log show --predicate 'process == "BHS PDF Search"' --last 1h
```

### Reset App Data:
```bash
# Remove app data (will delete uploaded PDFs)
rm -rf ~/Library/Application\ Support/bhs-pdf-search/
```

---

**Most issues can be resolved with the solutions above!** 🚀 