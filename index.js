// Main entry point for ÌròyìnCheck
require('dotenv').config();
const WhatsAppBot = require('./src/bots/whatsappBot');
const TelegramBotWrapper = require('./src/bots/telegramBot');
const DiscordBot = require('./src/bots/discordBot');
const logger = require('./src/utils/logger');

// Global guards so a transient network failure (e.g. Telegram polling
// ETIMEDOUT) never crashes the whole process.
process.on('unhandledRejection', (reason) => {
  console.error('[unhandledRejection]', reason && reason.message ? reason.message : reason);
});
process.on('uncaughtException', (error) => {
  console.error('[uncaughtException]', error && error.message ? error.message : error);
});

// Initialize WhatsApp client
const initializeWhatsApp = async () => {
  const whatsAppBot = new WhatsAppBot();
  await whatsAppBot.initialize();
  return whatsAppBot;
};

// Initialize Telegram bot
const initializeTelegram = () => {
  if (!process.env.TELEGRAM_BOT_TOKEN) {
    console.warn('TELEGRAM_BOT_TOKEN not set. Skipping Telegram bot initialization.');
    return null;
  }
  
  const telegramBot = new TelegramBotWrapper(process.env.TELEGRAM_BOT_TOKEN);
  console.log('Telegram bot initialized!');
  return telegramBot;
};

// Initialize Discord bot
const initializeDiscord = () => {
  if (!process.env.DISCORD_BOT_TOKEN) {
    console.warn('DISCORD_BOT_TOKEN not set. Skipping Discord bot initialization.');
    return null;
  }
  
  const discordBot = new DiscordBot(process.env.DISCORD_BOT_TOKEN);
  discordBot.start().catch(console.error);
  logger.info('Discord bot initialized!');
  return discordBot;
};

// Start all bots
const startBots = async () => {
  logger.info('Starting ÌròyìnCheck...');
  
  // Start WhatsApp bot
  const whatsAppBot = await initializeWhatsApp();
  
  // Start Telegram bot
  const telegramBot = initializeTelegram();
  
  // Start Discord bot
  const discordBot = initializeDiscord();
  
  logger.info('All bots started! Press Ctrl+C to stop.');
  
  // Handle graceful shutdown
  process.on('SIGINT', async () => {
    logger.info('\nShutting down bots...');
    if (whatsAppBot) {
      await whatsAppBot.stop();
    }
    if (telegramBot) {
      await telegramBot.stop();
    }
    if (discordBot) {
      await discordBot.stop();
    }
    process.exit(0);
  });
};

// Start the application
startBots().catch(console.error);