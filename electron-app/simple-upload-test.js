#!/usr/bin/env node

// Simple upload test
const fs = require('fs');
const path = require('path');

console.log('🧪 Simple Upload Test...');
console.log('========================');

async function simpleUploadTest() {
  try {
    // Start the server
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
    
    // Create a simple multipart request manually
    const boundary = '----WebKitFormBoundary' + Math.random().toString(16).substr(2);
    const body = Buffer.concat([
      Buffer.from(`--${boundary}\r\n`),
      Buffer.from('Content-Disposition: form-data; name="pdf"; filename="test.pdf"\r\n'),
      Buffer.from('Content-Type: application/pdf\r\n\r\n'),
      fileBuffer,
      Buffer.from(`\r\n--${boundary}--\r\n`)
    ]);
    
    console.log('Created multipart body size:', body.length, 'bytes');
    
    // Make the request
    const response = await fetch(`http://localhost:${port}/api/upload`, {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        'Content-Length': body.length.toString()
      },
      body: body
    });
    
    const result = await response.json();
    console.log('Response status:', response.status);
    console.log('Response:', result);
    
    serverInstance.close();
    console.log('✅ Test completed!');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

simpleUploadTest(); 