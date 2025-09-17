#!/usr/bin/env node

// Test to simulate Electron upload process
const fs = require('fs');
const path = require('path');

console.log('🧪 Testing Electron Upload Process...');
console.log('====================================');

async function testElectronUpload() {
  try {
    // Start the server exactly like Electron does
    console.log('Starting server...');
    const server = require('./src/server');
    const { server: serverInstance, port } = await server.start();
    
    console.log(`Server running on port ${port}`);
    
    // Test file path
    const testPDFPath = process.argv[2] || 'test_pdfs/Cunningham Resume - 2025.pdf';
    
    if (!fs.existsSync(testPDFPath)) {
      console.log(`❌ Test PDF not found: ${testPDFPath}`);
      serverInstance.close();
      return;
    }
    
    console.log(`📄 Testing with PDF: ${testPDFPath}`);
    
    // Read the file
    const fileBuffer = fs.readFileSync(testPDFPath);
    console.log('File size:', fileBuffer.length, 'bytes');
    console.log('File header:', fileBuffer.slice(0, 10).toString('ascii'));
    
    // Simulate the exact upload process that Electron uses
    const FormData = require('form-data');
    const form = new FormData();
    form.append('pdf', fileBuffer, {
      filename: path.basename(testPDFPath),
      contentType: 'application/pdf'
    });
    
    console.log('Making upload request...');
    
    // Make the request
    const response = await fetch(`http://localhost:${port}/api/upload`, {
      method: 'POST',
      body: form
    });
    
    const result = await response.json();
    console.log('Response status:', response.status);
    console.log('Response:', result);
    
    if (response.status === 200) {
      console.log('✅ Upload successful!');
    } else {
      console.log('❌ Upload failed!');
    }
    
    serverInstance.close();
    console.log('✅ Test completed!');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
    console.error('Error stack:', error.stack);
  }
}

testElectronUpload(); 