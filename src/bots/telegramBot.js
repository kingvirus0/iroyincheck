// Telegram Bot using node-telegram-bot-api
const TelegramBot = require('node-telegram-bot-api').default || require('node-telegram-bot-api');
const FactCheckEngine = require('../core/factCheckEngine');
const HoaxDatabase = require('../core/hoaxDatabase');
const LanguageDetector = require('../core/languageDetector');
const ResponseFormatter = require('../core/responseFormatter');

class TelegramBotWrapper {
  constructor(token) {
    this.bot = new TelegramBot(token, { polling: true, autoStart: true });
    this.factCheckEngine = new FactCheckEngine();
    this.hoaxDatabase = new HoaxDatabase();
    this.languageDetector = new LanguageDetector();
    this.responseFormatter = new ResponseFormatter();

    // Swallow polling/API network errors so the process never crashes.
    this.bot.on('polling_error', (err) => {
      console.error('[telegram polling_error]', err && err.message ? err.message : err);
    });
    this.bot.on('error', (err) => {
      console.error('[telegram error]', err && err.message ? err.message : err);
    });

    // Set default language for chats (in production, store in database)
    this.chatLanguages = new Map();
    this.username = null;

    // Fetch our own username so mention detection works (@Iroyin_bot).
    this.bot.getMe().then((me) => {
      this.username = me.username;
    }).catch((err) => {
      console.error('[telegram getMe]', err && err.message ? err.message : err);
    });

    this.setupHandlers();
  }

  setupHandlers() {
    // /start command
    this.bot.onText(/\/start/, (msg) => {
      const chatId = msg.chat.id;
      this.bot.sendMessage(chatId, 
        'Welcome to ÌròyìnCheck!\n\n' +
        'I fact-check suspicious claims worldwide — in English, Pidgin, Yoruba, Hausa, and Igbo.\n\n' +
        'Commands:\n' +
        '/factcheck [claim] - Check a specific claim\n' +
        '/language [en|pidgin|yoruba|hausa|igbo] - Set your preferred language\n' +
        '/trending - See trending misinformation\n' +
        '/report [claim] - Submit a new hoax for verification\n\n' +
        'Tag me on any message and I\'ll fact-check it!\n' +
        'Paste a link with /factcheck and I\'ll verify the article.'
      );
    });

    // /help command
    this.bot.onText(/\/help/, (msg) => {
      const chatId = msg.chat.id;
      this.bot.sendMessage(chatId, 
        'ÌròyìnCheck Help:\n\n' +
        '/factcheck [claim] - Check a specific claim\n' +
        '/language [en|pidgin|yoruba|hausa|igbo] - Set your preferred language\n' +
        '/trending - See trending misinformation\n' +
        '/report [claim] - Submit a new hoax for verification\n' +
        '/stats - See your fact-check statistics\n\n' +
        'Paste any link with /factcheck and I\'ll verify the article.\n' +
        'Tag me on any message and I\'ll fact-check it.\n' +
        'I work in groups, channels, and private chats!\n' +
        'Use /factcheck or tag me to get started.'
      );
    });

    // /factcheck command
    this.bot.onText(/\/factcheck (.+)/, async (msg, match) => {
      const chatId = msg.chat.id;
      const claim = match[1];
      
      // Get user's preferred language or detect from message
      const language = this.chatLanguages.get(chatId) || 
                      this.languageDetector.detectLanguage(claim);
      
      try {
        const result = await this.factCheckEngine.checkClaim(claim, language, 'telegram');
        const response = this.formatTelegramResponse(result);
        
        this.bot.sendMessage(chatId, response, {
          parse_mode: 'Markdown',
          disable_web_page_preview: true
        });
      } catch (error) {
        console.error('Error processing factcheck command:', error);
        this.bot.sendMessage(chatId, 'Sorry, I encountered an error while checking that claim. Please try again.');
      }
    });

    // /language command
    this.bot.onText(/\/language (\w+)/, async (msg, match) => {
      const chatId = msg.chat.id;
      const lang = match[1].toLowerCase();
      
      const supportedLanguages = ['en', 'pidgin', 'yoruba', 'hausa', 'igbo'];
      if (!supportedLanguages.includes(lang)) {
        this.bot.sendMessage(chatId, 
          'Unsupported language. Please choose from: en, pidgin, yoruba, hausa, igbo'
        );
        return;
      }
      
      this.chatLanguages.set(chatId, lang);
      this.bot.sendMessage(chatId, 
        'Language set to ' + lang + '. I will respond in this language for fact-checks.'
      );
    });

    // /trending command - uses live analytics from the fact-check engine
    this.bot.onText(/\/trending/, async (msg) => {
      const chatId = msg.chat.id;
      const language = this.chatLanguages.get(chatId) || 'en';
      
      const trending = this.factCheckEngine.getAnalytics().getTrending(3);
      
      let response = '🔥 *Trending Misinformation Categories* (' + language + ')\n\n';
      
      if (trending.length === 0) {
        response += '_No checks recorded yet. Send a suspicious claim to get started!_';
      } else {
        trending.forEach((entry, index) => {
          response += (index + 1) + '. *' + entry.category.toUpperCase() + '* — ' + entry.count + ' checks\n';
        });
        response += '\n_Stay vigilant!_';
      }
      
      this.bot.sendMessage(chatId, response, { parse_mode: 'Markdown' });
    });

    // /report command (simplified - in production would have verification flow)
    this.bot.onText(/\/report (.+)/, async (msg, match) => {
      const chatId = msg.chat.id;
      const claim = match[1];
      
      this.bot.sendMessage(chatId, 
        'Thanks for submitting this claim for review: "' + claim + '"\n\n' +
        'Our team will verify this and add it to our database if confirmed as misinformation.\n' +
        'You will be notified if we need more information.'
      );
      
      // In production, we'd save this to a review queue
      console.log('Reported claim from chat ' + chatId + ': ' + claim);
    });

    // /stats command
    this.bot.onText(/\/stats/, async (msg) => {
      const chatId = msg.chat.id;
      const dbStats = this.hoaxDatabase.getStats();
      const analytics = this.factCheckEngine.getAnalytics().getStats();
      
      let response = '📊 *ÌròyìnCheck Statistics*\n\n';
      response += 'Hoaxes in database: ' + dbStats.total + '\n';
      response += 'Fact-checks performed: ' + analytics.totalChecks + '\n\n';
      
      response += '*By Verdict:*\n';
      const verdicts = Object.keys(analytics.byVerdict).length ? analytics.byVerdict : dbStats.byVerdict;
      for (const [verdict, count] of Object.entries(verdicts)) {
        response += '  • ' + verdict + ': ' + count + '\n';
      }
      
      this.bot.sendMessage(chatId, response, { parse_mode: 'Markdown' });
    });

    // Handle regular messages (for auto-checking forwarded/suspicious messages)
    this.bot.on('message', async (msg) => {
      // Ignore commands (they're handled above)
      if (msg.text && msg.text.startsWith('/')) return;

      if (!msg.text) return; // Ignore non-text messages for now

      const chatId = msg.chat.id;
      const text = msg.text;

      // Check if the bot was mentioned (works in groups)
      const botMentioned = this.isBotMentioned(msg);

      // Only check when the bot is mentioned
      if (!botMentioned) return;

      // If mentioned, strip the mention from the text before checking
      let claimText = text;
      if (botMentioned) {
        claimText = text.replace(/@\S+/g, '').trim();
      }

      // Get user's preferred language or detect from message
      const language = this.chatLanguages.get(chatId) ||
                      this.languageDetector.detectLanguage(claimText);

      try {
        // Add a small delay to avoid interfering with commands
        setTimeout(async () => {
          const result = await this.factCheckEngine.checkClaim(claimText, language, 'telegram');
          const response = this.formatTelegramResponse(result);

          this.bot.sendMessage(chatId, response, {
            parse_mode: 'Markdown',
            disable_web_page_preview: true
          });
        }, 500);
      } catch (error) {
        console.error('Error processing message:', error);
      }
    });
  }

  isBotMentioned(msg) {
    const entities = msg.entities || [];
    return entities.some((e) => {
      if (e.type !== 'mention') return false;
      const mentionText = msg.text.slice(e.offset, e.offset + e.length);
      return this.username && mentionText === `@${this.username}`;
    });
  }

  formatTelegramResponse(result) {
    // Map verdict to emoji
    const verdictEmoji = {
      TRUE: '✅',
      FALSE: '❌',
      UNVERIFIED: '⚠️',
      MISLEADING: '⚠️'
    }[result.verdict] || '❓';

    const sourceLine = result.sourceUrl
      ? `📰 *Source:* [${result.source}](${result.sourceUrl})`
      : `📰 *Source:* ${result.source}`;

    return verdictEmoji + ' *VERDICT: ' + result.verdict + '*\n\n' +
           '📌 *Explanation:* ' + result.explanation + '\n\n' +
           sourceLine + '\n\n' +
           '💡 *Confidence:* ' + (result.confidence * 100).toFixed(0) + '%\n\n' +
           '_React with ✅ if this was helpful!_';
  }

  stop() {
    if (this.bot) {
      this.bot.stopPolling();
    }
  }
}

module.exports = TelegramBotWrapper;