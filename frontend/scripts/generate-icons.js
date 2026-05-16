#!/usr/bin/env node

/**
 * PWA Icon Generator Script
 * 
 * Generates PNG icons of various sizes from the SVG source.
 * Requires: npm install --save-dev sharp
 * 
 * Usage: node scripts/generate-icons.js
 */

const fs = require('fs');
const path = require('path');

const SIZES = [72, 96, 128, 144, 152, 192, 384, 512];
const SVG_PATH = path.resolve(__dirname, '../public/icons/icon.svg');
const OUTPUT_DIR = path.resolve(__dirname, '../public/icons');
const FAVICON_PATH = path.resolve(__dirname, '../public/favicon.ico');

async function generateIcons() {
  try {
    const sharp = require('sharp');
    const svgBuffer = fs.readFileSync(SVG_PATH);

    for (const size of SIZES) {
      const outputPath = path.join(OUTPUT_DIR, `icon-${size}.png`);
      await sharp(svgBuffer)
        .resize(size, size)
        .png()
        .toFile(outputPath);
      console.log(`✅ Generated icon-${size}.png`);
    }

    // Generate favicon (32x32 PNG saved as .ico)
    await sharp(svgBuffer)
      .resize(32, 32)
      .png()
      .toFile(FAVICON_PATH);
    console.log('✅ Generated favicon.ico');

    console.log('\n🎉 All icons generated successfully!');
  } catch (error) {
    if (error.code === 'MODULE_NOT_FOUND') {
      console.log('⚠️  "sharp" module not found.');
      console.log('   Install it with: npm install --save-dev sharp');
      console.log('   Then re-run: node scripts/generate-icons.js');
      console.log('');
      console.log('   Or use an online tool like https://realfavicongenerator.net/');
      process.exit(1);
    } else {
      console.error('Error generating icons:', error);
      process.exit(1);
    }
  }
}

generateIcons();
