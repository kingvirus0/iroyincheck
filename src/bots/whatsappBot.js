// WhatsApp Bot using Baileys
const { makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const fs = require('fs');
const path = require('path');
const FactCheckEngine = require('../core/factCheckEngine');
const HoaxDatabase = require('../core/hoaxDatabase');
const LanguageDetector = require('../core/languageDetector');
const ResponseFormatter = require('../core/responseFormatter');
const logger = require('../utils/logger');

class WhatsAppBot {
  constructor() {
    this.factCheckEngine = new FactCheckEngine();
    this.hoaxDatabase = new HoaxDatabase();
    this.languageDetector = new LanguageDetector();
    this.responseFormatter = new ResponseFormatter();
    this.sessionFolder = process.env.WHATSAPP_SESSION_DATA || './session';
    this.socket = null;
    this.reconnectTimer = null;
  }

  async initialize() {
    const { state, saveCreds } = await useMultiFileAuthState(this.sessionFolder);

    this.socket = makeWASocket({
      auth: state,
      printQRInTerminal: true,
      browser: ['IroyinCheck', 'Chrome', '24.0.0'],
    });

    this.socket.ev.on('creds.update', saveCreds);
    this.socket.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;
      if (qr) {
        logger.info('📱 Scan this WhatsApp QR code with your phone:');
        const QRCode = require('qrcode');
        try {
          console.log(await QRCode.toString(qr, { type: 'terminal', small: true }));
        } catch (error) {
          console.log(qr);
        }
      }
      if (connection === 'close') {
        const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
        logger.warn(`WhatsApp connection closed. Reconnecting: ${shouldReconnect}`);
        if (shouldReconnect) {
          clearTimeout(this.reconnectTimer);
          this.reconnectTimer = setTimeout(() => this.initialize(), 3000);
        }
      } else if (connection === 'open') {
        logger.info('WhatsApp bot connected!');
      }
    });

    this.socket.ev.on('messages.upsert', async (m) => {
      try {
        await this.handleMessage(m);
      } catch (error) {
        console.error('Error handling WhatsApp message:', error);
      }
    });
  }

  async handleMessage(m) {
    const message = m.messages[0];
    if (!message.message) return; // Ignore non-message updates

    // Extract message text
    let text = '';
    if (message.message.conversation) {
      text = message.message.conversation;
    } else if (message.message.extendedTextMessage) {
      text = message.message.extendedTextMessage.text;
    }

    if (!text.trim()) return;

    const remoteJid = message.key.remoteJid;
    const fromMe = message.key.fromMe;
    if (fromMe) return; // Ignore our own replies

    // Handle explicit commands
    if (text.startsWith('!') || text.toLowerCase().startsWith('check ')) {
      await this.handleCommand(remoteJid, text, message);
      return;
    }

    // Support "reply to a message to fact-check it"
    const quoted = message.message?.extendedTextMessage?.contextInfo?.quotedMessage;

    if (quoted && (text.toLowerCase().includes('check') || text.toLowerCase().includes('fact'))) {
      // User replied to a message saying "check" -> fact-check the quoted message
      const claimToCheck = this.extractQuotedText(quoted) || text;
      await this.runCheck(remoteJid, claimToCheck, message);
      return;
    }

    // Otherwise we only reply when a command is used or a message is replied to with "check"
  }

  async handleCommand(remoteJid, text, message) {
    const parts = text.trim().split(/\s+/);
    const cmd = parts[0].toLowerCase().replace(/^!/, '');

    switch (cmd) {
      case 'check':
      case 'factcheck': {
        const claim = parts.slice(1).join(' ');
        if (!claim) {
          await this.socket.sendMessage(remoteJid, {
            text: 'Usage: !check [claim]\nOr reply to a message with "check" to fact-check it.\n\nExamples:\n!check garlic cures corona\n!check drinking bleach prevents covid',
          }, { quoted: message });
          return;
        }
        await this.runCheck(remoteJid, claim, message);
        break;
      }

      case 'language': {
        const lang = (parts[1] || '').toLowerCase();
        const supported = ['en', 'pidgin', 'yoruba', 'hausa', 'igbo'];
        if (!supported.includes(lang)) {
          await this.socket.sendMessage(remoteJid, {
            text: 'Supported languages: en, pidgin, yoruba, hausa, igbo\nUsage: !language yoruba',
          }, { quoted: message });
          return;
        }
        this.chatLanguages = this.chatLanguages || new Map();
        this.chatLanguages.set(remoteJid, lang);
        await this.socket.sendMessage(remoteJid, {
          text: `Language set to ${lang}. I will respond in this language for fact-checks.`,
        }, { quoted: message });
        break;
      }

      case 'trending': {
        const trending = this.factCheckEngine.getAnalytics().getTrending(3);
        let resp = '🔥 *Trending Misinformation Categories*\n\n';
        if (trending.length === 0) {
          resp += '_No checks recorded yet._';
        } else {
          trending.forEach((entry, index) => {
            resp += `${index + 1}. *${entry.category.toUpperCase()}* — ${entry.count} checks\n`;
          });
        }
        await this.socket.sendMessage(remoteJid, { text: resp }, { quoted: message });
        break;
      }

      case 'stats': {
        const stats = this.factCheckEngine.getAnalytics().getStats();
        const dbStats = this.hoaxDatabase.getStats();
        let resp = `📊 *ÌròyìnCheck Statistics*\n\nHoaxes in DB: ${dbStats.total}\nFact-checks performed: ${stats.totalChecks}\n\n*By Verdict:*\n`;
        const verdicts = Object.keys(stats.byVerdict).length ? stats.byVerdict : dbStats.byVerdict;
        for (const [verdict, count] of Object.entries(verdicts)) {
          resp += `  • ${verdict}: ${count}\n`;
        }
        await this.socket.sendMessage(remoteJid, { text: resp }, { quoted: message });
        break;
      }

      case 'help':
      default: {
        await this.socket.sendMessage(remoteJid, {
          text: 'ÌròyìnCheck — worldwide fact-check bot\n\nCommands:\n!check [claim] — fact-check a claim\n!language [en|pidgin|yoruba|hausa|igbo]\n!trending — trending misinformation\n!stats — statistics\n!help — this message\n\nTip: reply to any message with "check" to fact-check it.',
        }, { quoted: message });
        break;
      }
    }
  }

  extractQuotedText(quoted) {
    if (quoted.conversation) return quoted.conversation;
    if (quoted.extendedTextMessage?.text) return quoted.extendedTextMessage.text;
    if (quoted.imageMessage?.caption) return quoted.imageMessage.caption;
    return '';
  }

  async runCheck(remoteJid, claim, message) {
    const language = this.languageDetector.detectLanguage(claim);
    try {
      const result = await this.factCheckEngine.checkClaim(claim, language, 'whatsapp');
      const response = this.formatWhatsAppResponse(result, language);
      await this.socket.sendMessage(remoteJid, { text: response }, { quoted: message });
    } catch (error) {
      logger.error('Error checking claim:', error);
      await this.socket.sendMessage(remoteJid, {
        text: 'Sorry, I hit an error while checking that. Please try again.',
      }, { quoted: message });
    }
  }

  async stop() {
    clearTimeout(this.reconnectTimer);
    if (this.socket) {
      await this.socket.ws.close();
    }
  }

  formatWhatsAppResponse(result, language) {
    // Map verdict to emoji
    const verdictEmoji = {
      TRUE: '✅',
      FALSE: '❌',
      UNVERIFIED: '⚠️',
      MISLEADING: '⚠️'
    }[result.verdict] || '❓';

    const sourceLine = result.sourceUrl
      ? `📰 Source: ${result.source} — ${result.sourceUrl}`
      : `📰 Source: ${result.source}`;

    return `${verdictEmoji} VERDICT: ${result.verdict}

📌 Why: ${result.explanation}

${sourceLine}

💡 Confidence: ${(result.confidence * 100).toFixed(0)}%`;
  }

  // Admin commands handling would go here
  // For simplicity, we'll focus on core functionality for MVP
}

module.exports = WhatsAppBot;