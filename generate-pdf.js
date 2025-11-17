// PDF Generation Script for SFNS Executive Summary
// Run: node generate-pdf.js

const fs = require('fs');
const path = require('path');

console.log('📄 SFNS PDF Generation Guide\n');
console.log('HTML file created at: EXECUTIVE_SUMMARY.html\n');
console.log('To convert to PDF, use one of these methods:\n');

console.log('Method 1: Browser (Recommended)');
console.log('  1. Open EXECUTIVE_SUMMARY.html in Chrome/Edge');
console.log('  2. Press Ctrl+P');
console.log('  3. Select "Save as PDF"');
console.log('  4. Enable "Background graphics"');
console.log('  5. Save as SFNS_Executive_Summary.pdf\n');

console.log('Method 2: Install puppeteer for automatic conversion');
console.log('  Run: npm install puppeteer');
console.log('  Then run this script again\n');

// Check if puppeteer is available
try {
    const puppeteer = require('puppeteer');

    (async () => {
        console.log('✅ Puppeteer found! Generating PDF...\n');

        const browser = await puppeteer.launch();
        const page = await browser.newPage();

        const htmlPath = path.join(__dirname, 'EXECUTIVE_SUMMARY.html');
        await page.goto(`file://${htmlPath}`, { waitUntil: 'networkidle0' });

        const pdfPath = path.join(__dirname, 'SFNS_Executive_Summary.pdf');
        await page.pdf({
            path: pdfPath,
            format: 'A4',
            printBackground: true,
            margin: {
                top: '1.5cm',
                right: '1.5cm',
                bottom: '1.5cm',
                left: '1.5cm'
            }
        });

        await browser.close();

        console.log('✅ PDF created successfully!');
        console.log(`📁 Location: ${pdfPath}`);
        console.log(`📊 File size: ${(fs.statSync(pdfPath).size / 1024).toFixed(2)} KB`);
    })();

} catch (err) {
    console.log('ℹ️  Puppeteer not installed.');
    console.log('   Use browser method or install: npm install puppeteer\n');

    // Open HTML file in default browser
    const htmlPath = path.join(__dirname, 'EXECUTIVE_SUMMARY.html');
    console.log(`Opening file: ${htmlPath}`);

    const { exec } = require('child_process');
    const platform = process.platform;

    if (platform === 'win32') {
        exec(`start "" "${htmlPath}"`);
    } else if (platform === 'darwin') {
        exec(`open "${htmlPath}"`);
    } else {
        exec(`xdg-open "${htmlPath}"`);
    }
}
