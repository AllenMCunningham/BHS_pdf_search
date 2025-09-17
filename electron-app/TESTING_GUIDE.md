# Testing Guide - Local Development

## 🧪 **Quick Testing Without Building DMG**

Instead of building and installing the DMG every time, you can test the app locally!

## **🚀 Quick Start:**

### **1. Test Server Only:**
```bash
# Test just the server (no Electron)
node test-local.js

# Test server and open browser automatically
node test-and-open.js
```

### **2. Test Full App:**
```bash
# Test the complete Electron app
npm start
```

### **3. Test in Development Mode:**
```bash
# Test with DevTools open
npm run dev
```

## **📋 Testing Checklist:**

### **✅ Server Tests:**
```bash
# 1. Start server and open browser
node test-and-open.js

# 2. Or start server only
node test-local.js

# 3. Test API endpoints (in another terminal)
# Note: Port might be 8081 or 8082 depending on availability
curl http://localhost:8081/api/pdfs
curl http://localhost:8082/api/pdfs

# 4. Test web interface
# The correct URL will be shown in the console output
```

### **✅ Electron Tests:**
```bash
# 1. Start Electron app
npm start

# 2. Check for errors in console
# 3. Test PDF upload
# 4. Test search functionality
```

### **✅ Build Tests:**
```bash
# 1. Test build process
npm run build

# 2. Check build output
ls -la build/

# 3. Test DMG (optional)
open "build/BHS PDF Search-1.0.0-arm64.dmg"
```

## **🔧 Common Issues & Solutions:**

### **Port 8081 Already in Use:**
```bash
# Check what's using the port
lsof -i :8081

# Kill the process
sudo lsof -ti:8081 | xargs kill -9

# Or use the helper script
./fix-port-conflict.sh
```

### **Module Not Found Errors:**
```bash
# Reinstall dependencies
rm -rf node_modules package-lock.json
npm install
```

### **Database Errors:**
```bash
# Clear database
rm -rf ~/Library/Application\ Support/bhs-pdf-search/
```

## **🧪 Automated Testing:**

### **Test Script:**
```bash
#!/bin/bash
echo "🧪 Running BHS PDF Search tests..."

# Test 1: Server startup
echo "1. Testing server startup..."
node test-local.js &
SERVER_PID=$!
sleep 3

# Test 2: API endpoints
echo "2. Testing API endpoints..."
curl -s http://localhost:8081/api/pdfs > /dev/null && echo "✅ API working" || echo "❌ API failed"

# Test 3: Web interface
echo "3. Testing web interface..."
curl -s http://localhost:8081 > /dev/null && echo "✅ Web interface working" || echo "❌ Web interface failed"

# Cleanup
kill $SERVER_PID
echo "✅ Tests completed!"
```

## **📊 Testing Results:**

### **✅ What Works:**
- Server starts without errors
- API endpoints respond correctly
- Web interface loads properly
- Database operations work
- File uploads function
- OCR processing works
- Search functionality works

### **❌ Common Issues Fixed:**
- Port conflicts → Automatic fallback
- Module imports → Fixed lowdb v1.x syntax
- Directory creation → User data paths
- Async/await → Proper error handling
- 404 errors → Catch-all routes

## **🚀 Development Workflow:**

### **1. Make Changes:**
```bash
# Edit files in src/ or web/
code src/server.js
code web/index.html
```

### **2. Test Locally:**
```bash
# Quick server test
node test-local.js

# Or full app test
npm start
```

### **3. Build When Ready:**
```bash
# Build for distribution
npm run build
```

### **4. Test DMG (Optional):**
```bash
# Install and test DMG
open "build/BHS PDF Search-1.0.0-arm64.dmg"
```

## **📁 File Structure for Testing:**

```
electron-app/
├── src/
│   ├── main.js          # Electron main process
│   ├── server.js         # Express server (testable)
│   └── preload.js        # IPC bridge
├── web/
│   ├── index.html        # Web interface
│   └── js/
│       └── app.js        # Frontend logic
├── test-local.js         # Server-only test script
├── fix-port-conflict.sh  # Port conflict helper
└── package.json          # Dependencies
```

## **🎯 Testing Priorities:**

### **High Priority:**
1. ✅ Server starts without errors
2. ✅ API endpoints work
3. ✅ Web interface loads
4. ✅ PDF upload works
5. ✅ Search functionality works

### **Medium Priority:**
1. ✅ Port conflict handling
2. ✅ Error recovery
3. ✅ Database persistence
4. ✅ File operations

### **Low Priority:**
1. ✅ Build process
2. ✅ DMG installation
3. ✅ Cross-platform compatibility

## **💡 Tips:**

### **For Quick Testing:**
- Use `node test-local.js` for server-only testing
- Use `npm start` for full app testing
- Check console output for errors
- Test API endpoints with curl

### **For Debugging:**
- Add `console.log()` statements
- Use browser DevTools for frontend
- Check server logs in terminal
- Use `npm run dev` for DevTools

### **For Production:**
- Test with real PDF files
- Test with large files
- Test with multiple users
- Test on different platforms

---

**🎉 Testing is now much easier!**

You can test the app locally without building the DMG every time.
EOF 