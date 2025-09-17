#!/usr/bin/env node

// Script to view extracted text from PDFs
const path = require('path');
const low = require('lowdb');
const FileSync = require('lowdb/adapters/FileSync');

console.log('🔍 Viewing Extracted PDF Text...');
console.log('==================================');

// Get user data path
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
const dbPath = path.join(userDataPath, 'db.json');

console.log('Database path:', dbPath);

if (!require('fs').existsSync(dbPath)) {
  console.log('❌ No database found. Upload some PDFs first!');
  process.exit(1);
}

// Load database
const adapter = new FileSync(dbPath);
const db = low(adapter);

// Get all PDFs
const pdfs = db.get('pdfs').value();
const pages = db.get('pages').value();

console.log(`\n📚 Found ${pdfs.length} PDF(s) in database:`);

pdfs.forEach((pdf, index) => {
  console.log(`\n${index + 1}. ${pdf.filename}`);
  console.log(`   ID: ${pdf.id}`);
  console.log(`   Pages: ${pdf.page_count}`);
  console.log(`   Uploaded: ${pdf.uploaded_at}`);
  console.log(`   Processed: ${pdf.processed ? '✅ Yes' : '❌ No'}`);
  
  // Get pages for this PDF
  const pdfPages = pages.filter(page => page.pdf_id === pdf.id);
  
  if (pdfPages.length > 0) {
    console.log(`   📄 Extracted text from ${pdfPages.length} page(s):`);
    
    pdfPages.forEach((page, pageIndex) => {
      console.log(`\n   --- Page ${page.page_num} ---`);
      if (page.text && page.text.trim()) {
        // Show first 500 characters, then truncate
        const preview = page.text.length > 500 
          ? page.text.substring(0, 500) + '...'
          : page.text;
        console.log(preview);
        console.log(`   (${page.text.length} characters total)`);
      } else {
        console.log('   [No text extracted]');
      }
    });
  } else {
    console.log('   [No pages found]');
  }
  
  console.log('\n' + '='.repeat(50));
});

console.log('\n✅ Database inspection complete!'); 