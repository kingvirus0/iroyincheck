// Core fact-check engine - platform agnostic
const fs = require('fs');
const path = require('path');
const { checkExternally } = require('../services/externalAPIService');
const { extractUrls, fetchPageText } = require('../services/linkService');
const CacheService = require('../services/cacheService');
const AnalyticsService = require('../services/analyticsService');
const logger = require('../utils/logger');

class FactCheckEngine {
  constructor() {
    this.hoaxes = this.loadHoaxes();
    this.cache = new CacheService();
    this.analytics = new AnalyticsService();
  }

  loadHoaxes() {
    try {
      const data = fs.readFileSync(path.join(__dirname, '../../data/hoaxes.json'), 'utf8');
      const parsed = JSON.parse(data);
      return parsed.hoaxes || [];
    } catch (error) {
      console.error('Error loading hoaxes database:', error);
      return [];
    }
  }

  extractKeywords(message) {
    // Convert to lowercase and extract words
    const words = message.toLowerCase()
      .replace(/[^\w\s]/g, ' ')  // Remove punctuation
      .split(/\s+/)              // Split by whitespace
      .filter(word => word.length > 2); // Filter out very short words
    
    return [...new Set(words)]; // Remove duplicates
  }

  searchDatabase(keywords) {
    // Score each hoax based on keyword matches
    const scoredHoaxes = this.hoaxes.map(hoax => {
      let matchScore = 0;
      hoax.keywords.forEach(hoaxKeyword => {
        if (keywords.includes(hoaxKeyword.toLowerCase())) {
          matchScore++;
        }
      });
      return { ...hoax, matchScore };
    });

    // Filter hoaxes with at least one match and sort by score
    const matches = scoredHoaxes
      .filter(hoax => hoax.matchScore > 0)
      .sort((a, b) => b.matchScore - a.matchScore);

    return matches.length > 0 ? matches[0] : null;
  }

  async checkClaim(userMessage, language = 'en', platform = 'generic') {
    // 0. If the message contains URLs, fetch and fact-check the linked article
    const urls = extractUrls(userMessage);
    if (urls.length > 0) {
      const url = urls[0];
      logger.info(`Verifying link: ${url}`);
      const page = await fetchPageText(url);
      if (page && (page.title || page.text)) {
        const linkContext = [
          'TASK: Evaluate the factual accuracy of the claims made in the linked article/webpage below.',
          'URL: ' + url,
          page.title ? 'ARTICLE TITLE: ' + page.title : '',
          page.description ? 'ARTICLE DESCRIPTION: ' + page.description : '',
          page.text ? 'ARTICLE CONTENT: ' + page.text.slice(0, 2500) : '',
        ].filter(Boolean).join('\n');

        // Send the article content to the external fact-checker
        // (skip local DB here: keyword matches on "verify this <url>" text are unreliable)
        try {
          const apiResult = await this.callExternalAPI(linkContext);
          const result = this.formatResponse(apiResult, language);
          this.cache.set(`url:${url}`, result);
          this.analytics.recordCheck({ claim: userMessage, ...result, platform, language });
          return result;
        } catch (error) {
          console.warn('External API failed for link, using fallback:', error.message);
          const result = this.fallbackResponse(language);
          this.cache.set(`url:${url}`, result);
          this.analytics.recordCheck({ claim: userMessage, ...result, platform, language });
          return result;
        }
      }
    }

    // 1. Extract keywords from message
    const keywords = this.extractKeywords(userMessage);

    // 2. Check cache first
    const cacheKey = userMessage.trim().toLowerCase();
    const cached = this.cache.get(cacheKey);
    if (cached) {
      this.analytics.recordCheck({ claim: userMessage, ...cached, platform, language });
      return cached;
    }

    // 3. Search local database
    const localMatch = this.searchDatabase(keywords);

    let result;
    if (localMatch) {
      result = this.formatResponse(localMatch, language);
    } else {
      // 4. If no local match, call external API (OpenRouter / configured endpoint)
      try {
        const apiResult = await this.callExternalAPI(userMessage);
        result = this.formatResponse(apiResult, language);
      } catch (error) {
        console.warn('External API failed, using fallback:', error.message);
        result = this.fallbackResponse(language);
      }
    }

    // Cache for 1 hour
    this.cache.set(cacheKey, result);

    // Record analytics
    this.analytics.recordCheck({ claim: userMessage, ...result, platform, language });

    return result;
  }

  formatResponse(hoax, language) {
    const exps = hoax.explanations || {};
    // Prefer the requested language, then English, then pidgin, then any value
    let lang = language;
    if (!exps[lang]) {
      lang = exps.en ? 'en' : exps.pidgin ? 'pidgin' : Object.keys(exps)[0];
    }

    return {
      verdict: hoax.verdict,
      explanation: exps[lang],
      source: hoax.source,
      sourceUrl: hoax.sourceUrl || '',
      confidence: hoax.confidence,
      id: hoax.id,
      category: hoax.category
    };
  }

  async callExternalAPI(message) {
    // Try the configured external fact-check source (OpenRouter AI or FACT_CHECK_ENDPOINT)
    const result = await checkExternally(message);
    if (result) {
      return result;
    }

    // Graceful fallback if no API keys are configured yet
    return {
      verdict: 'UNVERIFIED',
      explanations: {
        en: 'We are checking this claim. Check back later for an update.',
        pidgin: 'We dey check this one now. Come back later for update.',
        yoruba: 'Awo ti o je ka san. O dun lati wo lori.',
        hausa: 'Mu na samun bayanin. Sai an juya.',
        igbo: 'Anyị na-achọpasị aka. Biko gbaa azụzụ.'
      },
      source: 'Fact Check Pending',
      sourceUrl: 'https://www.reuters.com/',
      confidence: 0.5
    };
  }

  getAnalytics() {
    return this.analytics;
  }

  fallbackResponse(language) {
    return {
      verdict: 'UNVERIFIED',
      explanations: {
        en: 'We do not have enough information to verify this claim right now. Be careful before sharing it.',
        pidgin: 'We no get enough information to check this right now. Make person dey careful.',
        yoruba: 'Ako ti o je pe awọn ọrọ le se lẹhin. O si pe baba.',
        hausa: 'Babu da fatan wanda za a iya amfani da shi. Sai an tsaya.',
        igbo: 'Anyị enweghị ozi zuru oke ugbu a. Biko kpachara anya.'
      },
      source: 'Local Database Only',
      sourceUrl: 'https://www.reuters.com/',
      confidence: 0.3
    };
  }
}

module.exports = FactCheckEngine;