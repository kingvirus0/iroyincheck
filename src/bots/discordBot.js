// Discord Bot using discord.js
const { Client, GatewayIntentBits, EmbedBuilder } = require('discord.js');
const FactCheckEngine = require('../core/factCheckEngine');
const HoaxDatabase = require('../core/hoaxDatabase');
const LanguageDetector = require('../core/languageDetector');
const ResponseFormatter = require('../core/responseFormatter');

class DiscordBot {
  constructor(token) {
    this.client = new Client({ 
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
      ] 
    });
    this.factCheckEngine = new FactCheckEngine();
    this.hoaxDatabase = new HoaxDatabase();
    this.languageDetector = new LanguageDetector();
    this.responseFormatter = new ResponseFormatter();
    
    // Store language preferences per guild (server) or user
    // In production, you'd use a database
    this.guildLanguages = new Map(); // guildId -> language
    this.userLanguages = new Map();  // userId -> language
    
    this.setupHandlers();
  }

  setupHandlers() {
    this.client.once('ready', () => {
      console.log(`Logged in as ${this.client.user.tag}!`);
      if (!this.client.user.bot) return;
      this.client.user.setActivity('!factcheck [claim]', { type: 3 });
    });

    this.client.on('messageCreate', async (message) => {
      // Ignore messages from bots
      if (message.author.bot) return;

      // Commands work anywhere (server or DM)
      if (message.content.startsWith('!')) {
        await this.handleCommand(message, message.content);
        return;
      }

      // Only respond to mentions (tagging) otherwise
      const isMentioned = message.mentions.has(this.client.user);
      if (!isMentioned) return;

      // Remove the mention from the content to get the actual claim
      const content = message.content.replace(/<@!?\d+>/g, '').trim();

      // Tagged/mentioned with no claim -> show help hint
      if (!content) {
        await message.reply(
          'Hey! I\'m ÌròyìnCheck, a worldwide fact-check bot.\n\n' +
          '**How to use me:**\n' +
          '• `!factcheck [claim]` — check a specific claim\n' +
          '• Tag me on any message and I\'ll fact-check it\n' +
          '• Paste a link to a blog/article and I\'ll verify it\n' +
          '• `!language [en|pidgin|yoruba|hausa|igbo]` — set language\n' +
          '• `!trending` — trending misinformation\n' +
          '• `!stats` — statistics\n' +
          '• `!help` — all commands'
        );
        return;
      }

      // Tagged with a claim -> always fact-check it
      const language = this.getLanguagePreference(message.guildId, message.author.id, message.content);

      try {
        const result = await this.factCheckEngine.checkClaim(content, language, 'discord');
        const embed = this.formatDiscordEmbed(result);

        // Send reply (quote the original)
        await message.reply({ embeds: [embed] });
      } catch (error) {
        console.error('Error processing Discord message:', error);
        await message.reply('Sorry, I encountered an error while checking that claim. Please try again.');
      }
    });
  }

  async handleCommand(message, content) {
    const args = content.slice(1).trim().split(/\s+/);
    const command = args[0].toLowerCase();
    
    // Determine language preference for this guild/user
    const language = this.getLanguagePreference(message.guildId, message.author.id, content);
    
    switch (command) {
      case 'factcheck':
        if (args.length < 2) {
          await message.reply('Please provide a claim to fact-check. Usage: !factcheck [claim]');
          return;
        }
        const claim = args.slice(1).join(' ');
        try {
          const result = await this.factCheckEngine.checkClaim(claim, language, 'discord');
          const embed = this.formatDiscordEmbed(result);
          await message.reply({ embeds: [embed] });
        } catch (error) {
          console.error('Error processing factcheck command:', error);
          await message.reply('Sorry, I encountered an error while checking that claim. Please try again.');
        }
        break;
        
      case 'language':
        if (args.length < 2) {
          await message.reply('Please specify a language. Usage: !language [en|pidgin|yoruba|hausa|igbo]');
          return;
        }
        const lang = args[1].toLowerCase();
        const supportedLanguages = ['en', 'pidgin', 'yoruba', 'hausa', 'igbo'];
        if (!supportedLanguages.includes(lang)) {
          await message.reply('Unsupported language. Please choose from: en, pidgin, yoruba, hausa, igbo');
          return;
        }
        
        // Set language preference for the guild (or user if preferred)
        this.guildLanguages.set(message.guildId, lang);
        await message.reply(`Language set to ${lang}. I'll respond in this language for fact-checks in this server.`);
        break;
        
      case 'trending':
        try {
          const trending = this.factCheckEngine.getAnalytics().getTrending(3);
          
          let description = '';
          if (trending.length === 0) {
            description = 'No checks recorded yet. Send a suspicious claim to get started!';
          } else {
            trending.forEach((entry, index) => {
              description += `${index + 1}. **${entry.category.toUpperCase()}** — ${entry.count} checks\n`;
            });
          }
          
          const embed = new EmbedBuilder()
            .setColor('#FFA500') // Orange for trending
            .setTitle('🔥 Trending Misinformation Categories')
            .setDescription(description)
            .setFooter({ text: 'Stay vigilant!' })
            .setTimestamp();
          
          await message.reply({ embeds: [embed] });
        } catch (error) {
          console.error('Error processing trending command:', error);
          await message.reply('Sorry, I encountered an error while getting trending information. Please try again.');
        }
        break;
        
      case 'source':
        if (args.length < 2) {
          await message.reply('Please provide a hoax ID. Usage: !source [hoax_id]');
          return;
        }
        const hoaxId = parseInt(args[1]);
        if (isNaN(hoaxId)) {
          await message.reply('Please provide a valid hoax ID.');
          return;
        }
        const hoax = this.hoaxDatabase.getHoaxById(hoaxId);
        if (!hoax) {
          await message.reply(`Hoax with ID ${hoaxId} not found.`);
          return;
        }
        
        const sourceEmbed = new EmbedBuilder()
          .setColor('#0099FF')
          .setTitle(`Hoax #${hoax.id}: ${hoax.category.toUpperCase()}`)
          .addFields(
            { name: 'Verdict', value: hoax.verdict, inline: true },
            { name: 'Confidence', value: `${(hoax.confidence * 100).toFixed(0)}%`, inline: true },
            { name: 'Source', value: hoax.sourceUrl ? `[${hoax.source}](${hoax.sourceUrl})` : hoax.source, inline: true },
            { name: 'Explanation (Pidgin)', value: hoax.explanations.pidgin || 'Not available', inline: false }
          )
          .setTimestamp();
          
        await message.reply({ embeds: [sourceEmbed] });
        break;
        
      case 'stats':
        try {
          const dbStats = this.hoaxDatabase.getStats();
          const analytics = this.factCheckEngine.getAnalytics().getStats();
          
          let verdicts = '';
          const verdictData = Object.keys(analytics.byVerdict).length ? analytics.byVerdict : dbStats.byVerdict;
          for (const [verdict, count] of Object.entries(verdictData)) {
            verdicts += `• ${verdict}: ${count}\n`;
          }
          
          const embed = new EmbedBuilder()
            .setColor('#00FF00')
            .setTitle('📊 ÌròyìnCheck Statistics')
            .addFields(
              { name: 'Hoaxes in DB', value: dbStats.total.toString(), inline: true },
              { name: 'Fact-checks Performed', value: analytics.totalChecks.toString(), inline: true },
              { name: 'By Verdict', value: verdicts || 'None', inline: false }
            )
            .setTimestamp();
          
          await message.reply({ embeds: [embed] });
        } catch (error) {
          console.error('Error processing stats command:', error);
          await message.reply('Sorry, I encountered an error while getting statistics. Please try again.');
        }
        break;
        
      case 'invite':
        await message.reply(
          'Invite me to another server with this link:\n' +
          this.getInviteLink(message)
        );
        break;

      case 'help':
        const helpEmbed = new EmbedBuilder()
          .setColor('#0099FF')
          .setTitle('ÌròyìnCheck Help')
          .setDescription('I help you fact-check suspicious claims in Nigerian languages.')
          .addFields(
            { name: '!factcheck [claim]', value: 'Check a specific claim', inline: false },
            { name: '!language [en|pidgin|yoruba|hausa|igbo]', value: 'Set your preferred language for this server', inline: false },
            { name: '!trending', value: 'See trending misinformation', inline: false },
            { name: '!source [hoax_id]', value: 'View source + more info for a specific hoax', inline: false },
            { name: '!stats', value: 'See fact-check statistics', inline: false },
            { name: '!invite', value: 'Get a link to invite the bot to other servers', inline: false },
            { name: '!help', value: 'Show this help message', inline: false }
          )
          .setTimestamp();
        
        await message.reply({ embeds: [helpEmbed] });
        break;
        
      default:
        await message.reply('Unknown command. Type !help for a list of available commands.');
        break;
    }
  }

  getInviteLink(message) {
    const clientId = this.client.user.id;
    // View Channels (1024) + Send Messages (2048) + Embed Links (16384) + Attach Files (32768) + Read Message History (65536)
    const permissions = (1024 + 2048 + 16384 + 32768 + 65536).toString();
    return `https://discord.com/api/oauth2/authorize?client_id=${clientId}&permissions=${permissions}&scope=bot%20applications.commands`;
  }

  getLanguagePreference(guildId, userId, defaultContent = '') {
    // 1. Check if user has a personal language preference
    if (this.userLanguages.has(userId)) {
      return this.userLanguages.get(userId);
    }
    
    // 2. Check if guild has a language preference
    if (guildId && this.guildLanguages.has(guildId)) {
      return this.guildLanguages.get(guildId);
    }
    
    // 3. Detect from message content (yoruba/hausa/igbo indicators), else default English
    const detected = this.languageDetector.detectLanguage(defaultContent);
    if (detected !== 'en') { // If we detected a Nigerian language, use it
      return detected;
    }

    // 4. Default to English (worldwide)
    return 'en';
  }

  formatDiscordEmbed(result) {
    // Determine color based on verdict
    let color;
    switch (result.verdict) {
      case 'TRUE':
        color = '#00FF00'; // Green
        break;
      case 'FALSE':
        color = '#FF0000'; // Red
        break;
      case 'UNVERIFIED':
        color = '#FFFF00'; // Yellow
        break;
      case 'MISLEADING':
        color = '#FFA500'; // Orange
        break;
      default:
        color = '#808080'; // Gray
    }
    
    const embed = new EmbedBuilder()
      .setColor(color)
      .setTitle('ÌròyìnCheck Verdict')
      .addFields(
        { name: 'Verdict', value: result.verdict, inline: true },
        { name: 'Explanation', value: result.explanation, inline: false },
        { name: 'Source', value: result.sourceUrl ? `[${result.source}](${result.sourceUrl})` : result.source, inline: true },
        { name: 'Confidence', value: `${(result.confidence * 100).toFixed(0)}%`, inline: true }
      )
      .setFooter({ text: 'React with ✅ if this was helpful!' })
      .setTimestamp();
    
    return embed;
  }

  async start() {
    try {
      await this.client.login(process.env.DISCORD_BOT_TOKEN);
      console.log('Discord bot started!');
    } catch (error) {
      console.error('Failed to start Discord bot:', error);
      throw error;
    }
  }

  async stop() {
    await this.client.destroy();
  }
}

module.exports = DiscordBot;