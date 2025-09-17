#!/usr/bin/env node

// Test script to run the server locally without Electron
const server = require('./src/server');

console.log('🧪 Testing BHS PDF Search server locally...');
console.log('==========================================');

async function testServer() {
  try {
    console.log('Starting server...');
    const { server: serverInstance, port } = await server.start();
    
    console.log('✅ Server started successfully!');
    console.log(`🌐 Web interface available at: http://localhost:${port}`);
    console.log(`📡 API endpoints available at: http://localhost:${port}/api`);
    
    console.log('\n📋 Available endpoints:');
    console.log('  GET  /                    - Web interface');
    console.log('  POST /api/upload          - Upload PDF');
    console.log('  GET  /api/pdfs            - List PDFs');
    console.log('  GET  /api/search?q=query  - Search PDFs');
    console.log('  DELETE /api/pdfs/:id      - Delete PDF');
    
    console.log('\n🔄 Server is running. Press Ctrl+C to stop.');
    
    // Keep the server running
    process.on('SIGINT', () => {
      console.log('\n🛑 Stopping server...');
      serverInstance.close(() => {
        console.log('✅ Server stopped.');
        process.exit(0);
      });
    });
    
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

testServer(); 