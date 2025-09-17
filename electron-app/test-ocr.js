#!/usr/bin/env node

// Test OCR functionality
const fs = require('fs');
const path = require('path');
const { fromPath } = require('pdf2pic');
const Tesseract = require('tesseract.js');

console.log('🧪 Testing OCR Functionality...');
console.log('================================');

async function testOCR() {
  try {
    // Test with one of your test PDFs
    const testPDFPath = process.argv[2] || 'test_pdfs/Cunningham Resume - 2025.pdf';
    
    if (!fs.existsSync(testPDFPath)) {
      console.log(`❌ Test PDF not found: ${testPDFPath}`);
      console.log('Usage: node test-ocr.js <path-to-pdf>');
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
    
    // Save PDF to temp file
    const tempPdfPath = path.join(tempDir, 'test.pdf');
    fs.writeFileSync(tempPdfPath, pdfBuffer);
    
    console.log('✅ PDF saved to temp file');
    
    // Configure pdf2pic
    const options = {
      density: 300,
      saveFilename: "page",
      savePath: tempDir,
      format: "png",
      width: 2048,
      height: 2048
    };
    
    console.log('🔄 Converting PDF to images...');
    const convert = fromPath(tempPdfPath, options);
    
    // Convert first page
    console.log('🔄 Converting page 1...');
    const pageImage = await convert(1);
    console.log('✅ Page converted to image:', pageImage.path);
    
    // Check if image file exists
    if (!fs.existsSync(pageImage.path)) {
      console.log('❌ Image file not created');
      return;
    }
    
    const imageStats = fs.statSync(pageImage.path);
    console.log('Image size:', imageStats.size, 'bytes');
    
    // Perform OCR
    console.log('🔄 Performing OCR...');
    const result = await Tesseract.recognize(
      pageImage.path,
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
    if (fs.existsSync(pageImage.path)) {
      fs.unlinkSync(pageImage.path);
    }
    if (fs.existsSync(tempPdfPath)) {
      fs.unlinkSync(tempPdfPath);
    }
    
    console.log('✅ Test completed!');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
    console.error('Error stack:', error.stack);
  }
}

testOCR(); 