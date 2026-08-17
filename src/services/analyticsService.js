// Analytics service - tracks fact-checks and trending claims
const logger = require('../utils/logger');

class AnalyticsService {
  constructor() {
    this.totalChecks = 0;
    this.byPlatform = { whatsapp: 0, telegram: 0, discord: 0 };
    this.byCategory = {};
    this.byVerdict = {};
    this.recentChecks = []; // [{ claim, category, verdict, platform, timestamp }]
  }

  recordCheck({ claim = '', verdict, category = 'unknown', platform = 'generic', language = 'pidgin' }) {
    this.totalChecks++;
    this.byPlatform[platform] = (this.byPlatform[platform] || 0) + 1;
    this.byVerdict[verdict] = (this.byVerdict[verdict] || 0) + 1;
    this.byCategory[category] = (this.byCategory[category] || 0) + 1;

    this.recentChecks.push({
      claim: String(claim).slice(0, 200),
      verdict,
      category,
      platform,
      language,
      timestamp: new Date().toISOString(),
    });
    if (this.recentChecks.length > 200) {
      this.recentChecks.shift();
    }
  }

  getStats() {
    return {
      totalChecks: this.totalChecks,
      byPlatform: this.byPlatform,
      byCategory: this.byCategory,
      byVerdict: this.byVerdict,
    };
  }

  getTrending(limit = 3) {
    // Group recent checks by category, count frequency
    const counts = {};
    for (const check of this.recentChecks) {
      counts[check.category] = (counts[check.category] || 0) + 1;
    }
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([category, count]) => ({ category, count }));
  }

  log() {
    if (process.env.ANALYTICS_ENABLED !== 'true') return;
    logger.info('Analytics snapshot:', this.getStats());
  }
}

module.exports = AnalyticsService;
