// Link/URL verification service
// Fetches a blog/article/news URL and extracts readable text so the claim can be fact-checked.
const cheerio = require('cheerio');
const logger = require('../utils/logger');

const URL_REGEX = /(https?:\/\/[^\s<>"']+)/gi;

function extractUrls(text) {
  if (!text) return [];
  return [...new Set(text.match(URL_REGEX) || [])];
}

async function fetchPageText(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (IroyinCheck fact-check bot; +worldwide)',
        Accept: 'text/html,application/xhtml+xml',
      },
      redirect: 'follow',
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const html = await response.text();
    const $ = cheerio.load(html);

    const title = $('title').first().text().trim()
      || $('meta[property="og:title"]').attr('content')?.trim() || '';

    const description = $('meta[name="description"]').attr('content')?.trim()
      || $('meta[property="og:description"]').attr('content')?.trim() || '';

    // Grab main content paragraphs, article text
    const paragraphs = [];
    $('article p, main p, p').each((_, el) => {
      const t = $(el).text().trim();
      if (t.length > 40) paragraphs.push(t);
    });

    // Fallback to whole-body text if no paragraphs
    let bodyText = paragraphs.join('\n');
    if (!bodyText) {
      bodyText = $('body').text().replace(/\s+/g, ' ').trim().slice(0, 3000);
    } else {
      bodyText = bodyText.slice(0, 3000);
    }

    return { title, description, text: bodyText };
  } catch (error) {
    logger.error(`Failed to fetch page ${url}:`, error.message);
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = { extractUrls, fetchPageText };
