// Image OCR service - extracts text from WhatsApp forwarded images
const fs = require('fs');
const path = require('path');
const os = require('os');
const { downloadMediaMessage } = require('@whiskeysockets/baileys');
const logger = require('../utils/logger');

let tesseract = null;

async function loadTesseract() {
  if (tesseract) return tesseract;
  try {
    tesseract = require('tesseract.js');
  } catch (error) {
    logger.warn('tesseract.js not installed. Image OCR disabled.');
    return null;
  }
  return tesseract;
}

async function extractTextFromImage(socket, message) {
  const { imageMessage } = message.message || {};
  if (!imageMessage) return '';

  const T = await loadTesseract();
  if (!T) return '';

  const tmpFile = path.join(os.tmpdir(), `iroyin_${Date.now()}.${imageMessage.mimetype?.includes('png') ? 'png' : 'jpg'}`);
  try {
    const buffer = await downloadMediaMessage(message, 'buffer', {}, { logger });
    if (!buffer) return '';

    fs.writeFileSync(tmpFile, buffer);

    const { data } = await T.recognize(tmpFile, 'eng', {
      logger: (m) => { if (m.status === 'recognizing text') logger.debug(`OCR ${m.progress * 100}%`); },
    });

    return (data?.text || '').trim();
  } catch (error) {
    logger.error('OCR extraction failed:', error.message);
    return '';
  } finally {
    try { fs.unlinkSync(tmpFile); } catch (_) { /* ignore */ }
  }
}

module.exports = extractTextFromImage;
