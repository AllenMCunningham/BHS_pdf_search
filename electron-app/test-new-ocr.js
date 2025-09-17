#!/usr/bin/env node

// Test new OCR functionality
const fs = require('fs');
const path = require('path');
const pdfjsLib = require('pdfjs-dist/legacy/build/pdf.js');
const Tesseract = require('tesseract.js');

console.log('🧪 Testing New OCR Functionality...');
console.log('====================================');

async function testNewOCR() {
  try {
    // Test with one of your test PDFs
    const testPDFPath = process.argv[2] || 'test_pdfs/Cunningham Resume - 2025.pdf';
    
    if (!fs.existsSync(testPDFPath)) {
      console.log(`❌ Test PDF not found: ${testPDFPath}`);
      console.log('Usage: node test-new-ocr.js <path-to-pdf>');
      return;
    }
    
    console.log(`📄 Testing OCR with: ${testPDFPath}`);
    
    // Read the PDF
    const pdfBuffer = fs.readFileSync(testPDFPath);
    console.log('PDF size:', pdfBuffer.length, 'bytes');
    
    // Check PDF header
    const header = pdfBuffer.slice(0, 4).toString('ascii');
    console.log('PDF header:', header);
    
    if (header !== '%PDF') {
      console.log('❌ Invalid PDF header');
      return;
    }
    
    // Create temp directory
    const tempDir = path.join(__dirname, 'temp');
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }
    
    // Load PDF using pdf.js
    console.log('🔄 Loading PDF with pdf.js...');
    const loadingTask = pdfjsLib.getDocument({ data: pdfBuffer });
    const pdfDoc = await loadingTask.promise;
    console.log('✅ PDF loaded successfully, pages:', pdfDoc.numPages);
    
    // Process first page
    console.log('🔄 Processing page 1...');
    const page = await pdfDoc.getPage(1);
    const viewport = page.getViewport({ scale: 2.0 });
    
    console.log('Page dimensions:', viewport.width, 'x', viewport.height);
    
    // Create canvas for rendering
    const canvas = require('canvas').createCanvas(viewport.width, viewport.height);
    const context = canvas.getContext('2d');
    
    // Render PDF page to canvas
    const renderContext = {
      canvasContext: context,
      viewport: viewport
    };
    
    await page.render(renderContext).promise;
    console.log('✅ Page rendered to canvas');
    
    // Convert canvas to image buffer
    const imageBuffer = canvas.toBuffer('image/png');
    console.log('Image buffer size:', imageBuffer.length, 'bytes');
    
    // Save image to temp file for OCR
    const imagePath = path.join(tempDir, 'test_page.png');
    fs.writeFileSync(imagePath, imageBuffer);
    console.log('✅ Image saved to:', imagePath);
    
    // Perform OCR
    console.log('🔄 Performing OCR...');
    const result = await Tesseract.recognize(
      imagePath,
      'eng',
      { 
        logger: m => {
          if (m.status === 'recognizing text') {
            console.log(`OCR Progress: ${Math.round(m.progress * 100)}%`);
          }
        }
      }
    );
    
    console.log('✅ OCR completed!');
    console.log('📝 Extracted text:');
    console.log('='.repeat(50));
    console.log(result.data.text);
    console.log('='.repeat(50));
    console.log(`Text length: ${result.data.text.length} characters`);
    
    // Clean up
    if (fs.existsSync(imagePath)) {
      fs.unlinkSync(imagePath);
    }
    
    console.log('✅ Test completed!');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
    console.error('Error stack:', error.stack);
  }
}

testNewOCR(); 