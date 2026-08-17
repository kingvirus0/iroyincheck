// ÌròyìnCheck - WhatsApp fact-check bot (standalone entry point)
require('dotenv').config();
const WhatsAppBot = require('./src/bots/whatsappBot');
const logger = require('./src/utils/logger');

const start = async () => {
  logger.info('Starting ÌròyìnCheck WhatsApp bot...');
  const bot = new WhatsAppBot();
  await bot.initialize();
  logger.info('WhatsApp bot running. Press Ctrl+C to stop.');

  process.on('SIGINT', async () => {
    logger.info('Shutting down WhatsApp bot...');
    await bot.stop();
    process.exit(0);
  });
};

start().catch((err) => {
  console.error('Failed to start WhatsApp bot:', err);
  process.exit(1);
});
