// Configuration file for ÌròyìnCheck
require('dotenv').config();

const config = {
  // Server configuration
  port: process.env.PORT || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  
  // WhatsApp configuration
  whatsapp: {
    sessionDataPath: process.env.WHATSAPP_SESSION_DATA || './session'
  },
  
  // Telegram configuration
  telegram: {
    botToken: process.env.TELEGRAM_BOT_TOKEN
  },
  
  // Discord configuration
  discord: {
    botToken: process.env.DISCORD_BOT_TOKEN
  },
  
  // Fact-checking API configuration (for future integration)
  factCheck: {
    openRouterApiKey: process.env.OPENROUTER_API_KEY,
    factCheckEndpoint: process.env.FACT_CHECK_ENDPOINT,
    dubawaApiKey: process.env.DUBAWA_API_KEY,
    afpApiKey: process.env.AFP_API_KEY,
    icirApiKey: process.env.ICIR_API_KEY
  },
  
  // Analytics configuration
  analytics: {
    enabled: process.env.ANALYTICS_ENABLED === 'true' || false
  },
  
  // Language settings
  languages: ['pidgin', 'yoruba', 'hausa', 'igbo'],
  
  // Default language
  defaultLanguage: 'pidgin',
  
  // Suspicious claim patterns
  suspiciousPatterns: [
    'forward',
    'forwarded',
    'viral',
    'apparently',
    'did you know',
    'share',
    'please share',
    'breaking',
    'alert',
    'warning',
    'cure',
    'treatment',
    'prevention',
    'scam',
    'free',
    'offer',
    'winner',
    'won',
    'prize',
    'lottery',
    'investment',
    'returns',
    'profit',
    'earn',
    'money',
    'cash',
    'bitcoin',
    'crypto'
  ]
};

module.exports = config;