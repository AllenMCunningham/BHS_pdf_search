#!/usr/bin/env node

// Test script that starts server and opens web interface
const server = require('./src/server');
const { exec } = require('child_process');

console.log('🧪 Testing BHS PDF Search server and opening web interface...');
console.log('==========================================================');

async function testAndOpen() {
  try {
    console.log('Starting server...');
    const { server: serverInstance, port } = await server.start();
    
    console.log('✅ Server started successfully!');
    console.log(`🌐 Web interface available at: http://localhost:${port}`);
    console.log(`📡 API endpoints available at: http://localhost:${port}/api`);
    
    // Open web interface in browser
    console.log('\n🌐 Opening web interface in browser...');
    exec(`open http://localhost:${port}`, (error) => {
      if (error) {
        console.log('⚠️  Could not open browser automatically. Please open manually:');
        console.log(`   http://localhost:${port}`);
      } else {
        console.log('✅ Browser opened successfully!');
      }
    });
    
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

testAndOpen(); 