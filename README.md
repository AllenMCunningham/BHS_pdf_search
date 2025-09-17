# BHS PDF Search

Brooks Historical Society has scanned pages of historic school year books, saved as pdf, and would like the ability to search for people within them. The computer that will server this in their museum will not be connected to the internet, The application and its content should be able to be run off of a flash drive. 

The projects idea is to be a portable electron app with the original pdf page images served up in app with the user able to search for names or phrases within.
The PDF will be processed with OCR and a metadata file will be created for each pdf to power the application. This processing will happen off site, on a computer that does have internet access, and pdfs+metadata files will be added to the flashdrive that runs the application. 

## Current Status
- Electron app framework created

### For Users

1. **Download** the appropriate executable for your platform
2. **Double-click** to run (no installation needed)
3. **Upload PDFs** using the Admin panel
4. **Search content** using the Search panel

### For Developers

1. **Clone and install:**
```bash
git clone <repository-url>
cd electron-app
npm install
```

2. **Run in development:**
```bash
npm start
```

3. **Build for distribution:**
```bash
./build.sh
```

## Building

### Prerequisites
- Node.js 16+ 
- npm or yarn

### Build Commands

```bash
# Build for current platform
npm run build

# Build for specific platforms
npm run build-win    # Windows (.exe)
npm run build-mac    # macOS (.dmg)
npm run build-linux  # Linux (.AppImage)

# Build all platforms
./build.sh
```

## Architecture

### Components
- **Electron Main Process** (`src/main.js`) - Desktop app wrapper
- **Express Server** (`src/server.js`) - API and OCR processing
- **Web Interface** (`web/`) - Frontend UI
- **Tesseract.js** - Pure JavaScript OCR engine

### File Structure
```
BHS_PDF_SEARCH/
├── electron-app/           # Main application
│   ├── src/
│   │   ├── main.js        # Electron main process
│   │   ├── server.js       # Express server with OCR
│   │   └── preload.js      # Secure IPC bridge
│   ├── web/
│   │   ├── index.html      # Main interface
│   │   └── js/
│   │       └── app.js      # Frontend logic
│   ├── assets/
│   │   └── icon.png        # App icon
│   ├── uploads/            # PDF storage
│   ├── temp/               # Temporary files
│   ├── db.json            # JavaScript database
│   ├── package.json        # Dependencies
│   └── build/             # Built executables
├── README.md              # This file
└── .gitignore            # Git ignore rules
```

## OCR Technology

This app uses **Tesseract.js**, a pure JavaScript implementation of Tesseract OCR that:

- ✅ **No native dependencies** - Works out of the box
- ✅ **Cross-platform** - Same code on all platforms
- ✅ **High accuracy** - Excellent for image-based PDFs
- ✅ **Fast processing** - Optimized for desktop use

## API Endpoints

- `POST /api/upload` - Upload and process PDF
- `GET /api/pdfs` - List all PDFs
- `GET /api/search?q=query` - Search PDF content
- `DELETE /api/pdfs/:id` - Delete PDF
- `GET /api/pdfs/:id/pages` - Get PDF pages

## Deployment

### Distribution Files

After building, you'll find executables in the `electron-app/build/` directory:

- **Windows**: `BHS PDF Search Setup.exe`
- **macOS**: `BHS PDF Search.dmg`
- **Linux**: `BHS PDF Search.AppImage`

### Installation

**For End Users:**
1. Download the appropriate file for your platform
2. Double-click to install (Windows/macOS) or run (Linux)
3. Launch the application
4. Start uploading and searching PDFs

## Development

### Adding Features

1. **Backend**: Modify `electron-app/src/server.js`
2. **Frontend**: Edit `electron-app/web/js/app.js`
3. **UI**: Update `electron-app/web/index.html`

### Testing

```bash
# Run in development mode
cd electron-app
npm start

# Test API endpoints
curl http://localhost:8081/api/pdfs
```

## Troubleshooting

### Common Issues

1. **App won't start**: Check Node.js version (16+ required)
2. **OCR not working**: Ensure PDFs are image-based
3. **Build fails**: Clear node_modules and reinstall
4. **Port conflicts**: Change port in `src/server.js`

### Performance Tips

- **Large PDFs**: Process in background, UI remains responsive
- **Memory usage**: Monitor for very large files
- **Storage**: PDFs stored locally, check disk space

## Security

- **Local only**: No external network access
- **File validation**: Only PDF files accepted
- **Sandboxed**: Electron security features enabled
- **No telemetry**: Completely offline operation

## License

MIT License - See LICENSE file for details.

## Support

For issues and questions:
1. Check the troubleshooting section
2. Review application logs
3. Open an issue on GitHub

---

**Ready for deployment!** 🚀

Your users can now simply double-click to run the application with full OCR support for image-based PDFs.
