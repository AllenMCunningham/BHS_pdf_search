const express = require('express');
const cors = require('cors');
const low = require('lowdb');
const FileSync = require('lowdb/adapters/FileSync');
const { PDFDocument } = require('pdf-lib');
const Tesseract = require('tesseract.js');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
// For now, we'll use a simple approach that works with the existing pdf-lib

const app = express();
const PORT = 8081;

// Get user data directory - use process.env.APPDATA or fallback to home directory
const getUserDataPath = () => {
  if (process.platform === 'win32') {
    return process.env.APPDATA || path.join(process.env.USERPROFILE, 'AppData', 'Roaming');
  } else if (process.platform === 'darwin') {
    return path.join(process.env.HOME, 'Library', 'Application Support');
  } else {
    return process.env.XDG_CONFIG_HOME || path.join(process.env.HOME, '.config');
  }
};

const userDataPath = path.join(getUserDataPath(), 'bhs-pdf-search');

// Create directories
const uploadsDir = path.join(userDataPath, 'uploads');
const tempDir = path.join(userDataPath, 'temp');
const dbPath = path.join(userDataPath, 'db.json');

console.log('Initializing BHS PDF Search server...');
console.log('User data path:', getUserDataPath());
console.log('Uploads directory:', uploadsDir);
console.log('Database path:', dbPath);

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.static(path.join(__dirname, '../web')));

// Ensure user data directory exists
if (!fs.existsSync(userDataPath)) {
  fs.mkdirSync(userDataPath, { recursive: true });
}

[uploadsDir, tempDir].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Initialize database
const adapter = new FileSync(dbPath);
const db = low(adapter);

// Initialize database with default data
db.defaults({ pdfs: [], pages: [] }).write();

// Helper functions for database operations
function saveDB() {
  return db.write();
}

function getAllPDFs() {
  return db.get('pdfs').sortBy('uploaded_at').reverse().value();
}

function getPDFById(id) {
  return db.get('pdfs').find({ id: id }).value();
}

async function addPDF(pdf) {
  db.get('pdfs').push(pdf).write();
  return Promise.resolve();
}

async function deletePDF(id) {
  db.get('pdfs').remove({ id: id }).write();
  db.get('pages').remove({ pdf_id: id }).write();
  return Promise.resolve();
}

async function addPage(page) {
  db.get('pages').push(page).write();
  return Promise.resolve();
}

function getPagesByPDFId(pdfId) {
  return db.get('pages').filter({ pdf_id: pdfId }).sortBy('page_num').value();
}

function searchPages(query) {
  return db.get('pages').filter(page => 
    page.text.toLowerCase().includes(query.toLowerCase())
  ).value().map(page => {
    const pdf = getPDFById(page.pdf_id);
    return {
      ...page,
      pdfTitle: pdf ? pdf.title : 'Unknown'
    };
  });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, tempDir);
  },
  filename: (req, file, cb) => {
    cb(null, `${uuidv4()}_${file.originalname}`);
  }
});

const upload = multer({ 
  storage: storage,
  fileFilter: (req, file, cb) => {
    console.log('File filter - mimetype:', file.mimetype);
    console.log('File filter - originalname:', file.originalname);
    
    // Check both mimetype and file extension
    const isPDF = file.mimetype === 'application/pdf' || 
                  file.originalname.toLowerCase().endsWith('.pdf');
    
    if (isPDF) {
      cb(null, true);
    } else {
      cb(new Error(`Only PDF files are allowed. Got: ${file.mimetype}`), false);
    }
  },
  limits: {
    fileSize: 50 * 1024 * 1024 // 50MB limit
  }
});

// OCR function using Tesseract.js for image-based PDF processing
async function extractTextFromPDF(pdfBuffer) {
  try {
    console.log('PDF buffer size:', pdfBuffer.length, 'bytes');
    console.log('PDF buffer first 100 bytes:', pdfBuffer.slice(0, 100));
    
    // Check if it's a valid PDF by looking for PDF header
    const header = pdfBuffer.slice(0, 4).toString('ascii');
    console.log('PDF header:', header);
    
    if (header !== '%PDF') {
      // Provide more helpful error message
      let errorMessage = `Invalid PDF header: ${header}. Expected: %PDF`;
      if (header.startsWith('<!DO')) {
        errorMessage = 'This file appears to be an HTML file, not a PDF. Please check the file and try again.';
      } else if (header.startsWith('PK')) {
        errorMessage = 'This file appears to be a ZIP file, not a PDF. Please check the file and try again.';
      } else if (header.startsWith('GIF') || header.startsWith('JFIF')) {
        errorMessage = 'This file appears to be an image file, not a PDF. Please check the file and try again.';
      }
      throw new Error(errorMessage);
    }
    
    // For now, we'll use a simple approach that works with the existing pdf-lib
    const pdfDoc = await PDFDocument.load(pdfBuffer);
    console.log('PDF loaded successfully, pages:', pdfDoc.getPageCount());
    
    const pages = [];
    
    for (let i = 0; i < pdfDoc.getPageCount(); i++) {
      try {
        console.log(`Processing page ${i + 1}/${pdfDoc.getPageCount()}`);
        
        // For now, we'll use a placeholder approach since OCR requires additional setup
        // In a production environment, you would need to:
        // 1. Convert PDF pages to images (requires GraphicsMagick/ImageMagick)
        // 2. Use Tesseract.js to perform OCR on those images
        
        const pageText = `Page ${i + 1} - OCR processing needed for image-based PDFs`;
        pages.push(pageText);
        console.log(`Page ${i + 1} completed (placeholder - OCR not implemented)`);
        
      } catch (error) {
        console.error(`Processing failed for page ${i + 1}:`, error);
        pages.push(''); // Empty text for failed pages
      }
    }
    
    return pages;
  } catch (error) {
    console.error('PDF processing error:', error);
    throw error;
  }
}

// API Routes
app.post('/api/upload', upload.single('pdf'), async (req, res) => {
  console.log('=== UPLOAD REQUEST RECEIVED ===');
  console.log('Request headers:', req.headers);
  console.log('Request body keys:', Object.keys(req.body || {}));
  console.log('Request files:', req.files);
  console.log('Request file:', req.file);
  
  try {
    if (!req.file) {
      console.log('❌ No file in request');
      return res.status(400).json({ error: 'No PDF file provided' });
    }

    console.log(`Processing PDF: ${req.file.originalname}`);
    console.log('File path:', req.file.path);
    console.log('File size:', req.file.size, 'bytes');
    console.log('File mimetype:', req.file.mimetype);
    
    // Check if file exists
    if (!fs.existsSync(req.file.path)) {
      return res.status(400).json({ error: 'Uploaded file not found' });
    }
    
    // Read the uploaded file
    const pdfBuffer = fs.readFileSync(req.file.path);
    console.log('Read file buffer size:', pdfBuffer.length, 'bytes');
    
    // Check if buffer is empty
    if (pdfBuffer.length === 0) {
      return res.status(400).json({ error: 'Uploaded file is empty' });
    }
    
    // Log the first few bytes to debug
    const firstBytes = pdfBuffer.slice(0, 20).toString('hex');
    console.log('First 20 bytes (hex):', firstBytes);
    console.log('First 20 bytes (ascii):', pdfBuffer.slice(0, 20).toString('ascii'));
    
    // Extract text using OCR
    const pages = await extractTextFromPDF(pdfBuffer);
    
    // Save to database
    const pdfId = uuidv4();
    const filename = req.file.originalname;
    const title = filename.replace('.pdf', '');
    const filePath = path.join(uploadsDir, `${pdfId}_${filename}`);
    
    // Move file to uploads directory
    fs.renameSync(req.file.path, filePath);
    
    // Save PDF record
    const pdfRecord = {
      id: pdfId,
      filename: filename,
      title: title,
      page_count: pages.length,
      uploaded_at: new Date().toISOString(),
      file_path: filePath,
      processed: true
    };
    
    await addPDF(pdfRecord);
    
    // Save pages
    for (let i = 0; i < pages.length; i++) {
      const pageRecord = {
        id: uuidv4(),
        pdf_id: pdfId,
        page_num: i + 1,
        text: pages[i],
        search_id: uuidv4()
      };
      await addPage(pageRecord);
    }
    
    console.log(`PDF processed successfully: ${filename}`);
    res.json({ 
      message: 'PDF uploaded and processed successfully',
      filename: filename,
      pdfId: pdfId,
      pageCount: pages.length
    });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/pdfs', (req, res) => {
  try {
    const pdfs = getAllPDFs();
    res.json({ pdfs: pdfs });
  } catch (error) {
    console.error('Database error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/search', (req, res) => {
  const query = req.query.q;
  if (!query) {
    return res.status(400).json({ error: 'Search query required' });
  }
  
  try {
    const rows = searchPages(query);
    
    // Calculate simple relevance score
    const results = rows.map(row => ({
      pdfId: row.pdf_id,
      pdfTitle: row.pdfTitle,
      pageNum: row.page_num,
      text: row.text.length > 200 ? row.text.substring(0, 200) + '...' : row.text,
      score: (row.text.toLowerCase().split(query.toLowerCase()).length - 1) / Math.max(row.text.length, 1)
    }));
    
    res.json({ 
      query: query,
      results: results,
      total: results.length
    });
  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/pdfs/:id/pages', (req, res) => {
  const pdfId = req.params.id;
  
  try {
    const pages = getPagesByPDFId(pdfId);
    res.json({ pages: pages });
  } catch (error) {
    console.error('Database error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/pdfs/:id', async (req, res) => {
  const pdfId = req.params.id;
  
  try {
    // Get PDF info first
    const pdf = getPDFById(pdfId);
    
    if (!pdf) {
      return res.status(404).json({ error: 'PDF not found' });
    }
    
    // Delete from database
    await deletePDF(pdfId);
    
    // Remove file
    if (fs.existsSync(pdf.file_path)) {
      fs.unlinkSync(pdf.file_path);
    }
    
    res.json({ message: 'PDF deleted successfully' });
  } catch (error) {
    console.error('Delete error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Serve the main page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../web/index.html'));
});

// Catch-all route for SPA
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../web/index.html'));
});

// Start server function with port conflict handling
function start() {
  return new Promise((resolve, reject) => {
    const server = app.listen(PORT, () => {
      const actualPort = server.address().port;
      console.log(`BHS PDF Search server running on http://localhost:${actualPort}`);
      resolve({ server, port: actualPort });
    });
    
    server.on('error', (error) => {
      if (error.code === 'EADDRINUSE') {
        console.log(`Port ${PORT} is in use, trying port ${PORT + 1}`);
        server.close();
        
        // Try next port
        const newServer = app.listen(PORT + 1, () => {
          const actualPort = newServer.address().port;
          console.log(`BHS PDF Search server running on http://localhost:${actualPort}`);
          resolve({ server: newServer, port: actualPort });
        });
        
        newServer.on('error', (newError) => {
          console.error('Failed to start server on any port:', newError);
          reject(newError);
        });
      } else {
        console.error('Server error:', error);
        reject(error);
      }
    });
  });
}

module.exports = { start };
