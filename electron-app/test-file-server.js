#!/usr/bin/env node

const express = require('express');
const multer = require('multer');
const path = require('path');

const app = express();
const PORT = 8083;

// Serve static files
app.use(express.static('.'));

// Configure multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, './temp');
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '_' + file.originalname);
  }
});

const upload = multer({ 
  storage: storage,
  fileFilter: (req, file, cb) => {
    console.log('File filter - mimetype:', file.mimetype);
    console.log('File filter - originalname:', file.originalname);
    
    const isPDF = file.mimetype === 'application/pdf' || 
                  file.originalname.toLowerCase().endsWith('.pdf');
    
    if (isPDF) {
      cb(null, true);
    } else {
      cb(new Error(`Only PDF files are allowed. Got: ${file.mimetype}`), false);
    }
  }
});

// Upload endpoint
app.post('/upload', upload.single('pdf'), (req, res) => {
  console.log('=== UPLOAD REQUEST RECEIVED ===');
  console.log('Request file:', req.file);
  
  if (!req.file) {
    return res.status(400).json({ error: 'No file provided' });
  }

  const fs = require('fs');
  const fileBuffer = fs.readFileSync(req.file.path);
  
  console.log('File size:', fileBuffer.length, 'bytes');
  console.log('First 20 bytes (hex):', fileBuffer.slice(0, 20).toString('hex'));
  console.log('First 20 bytes (ascii):', fileBuffer.slice(0, 20).toString('ascii'));
  
  res.json({ 
    message: 'File uploaded successfully',
    filename: req.file.originalname,
    size: fileBuffer.length,
    firstBytes: fileBuffer.slice(0, 20).toString('ascii')
  });
});

app.listen(PORT, () => {
  console.log(`Test server running on http://localhost:${PORT}`);
  console.log(`Open http://localhost:${PORT}/test-file-input.html to test file uploads`);
}); 