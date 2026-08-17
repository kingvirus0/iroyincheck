// Civic Sense fact-check webhook client.
// POSTs a claim to a Twilio-style webhook (friend's fact-check server) and
// parses the <Message> text out of the returned XML.
const logger = require('../utils/logger');

const DEFAULT_WHATSAPP_ENDPOINT = 'https://civic-sense-bot-server.onrender.com/webhook';

function hasRealEndpoint(url) {
  return !!url && /^https?:\/\//i.test(url) && !url.includes('your_');
}

function parseXmlMessage(xml) {
  // <Response><Message>text</Message></Response>  (with optional CDATA)
  const match = xml.match(/<Message[^>]*>\s*(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?\s*<\/Message>/);
  return match ? match[1].trim() : null;
}

function parseResponseText(text) {
  const verdictMatch = text.match(/\*VERDICT:\s*(\w+)\*/i);
  const confidenceMatch = text.match(/\*Confidence:\s*(\d+(?:\.\d+)?)%/i);
  const foundMatch = text.match(/\*What we found:\*\s*([\s\S]*?)(?=\*Source:\*|$)/i);
  const sourceMatch = text.match(/\*Source:\*\s*([\s\S]*)$/i);

  const verdict = verdictMatch ? verdictMatch[1].toUpperCase() : 'UNVERIFIED';
  if (!['TRUE', 'FALSE', 'UNVERIFIED', 'MISLEADING'].includes(verdict)) {
    return null;
  }

  const confidence = confidenceMatch
    ? Math.min(1, Math.max(0, Number(confidenceMatch[1]) / 100))
    : 0.5;

  const explanation = (foundMatch ? foundMatch[1].trim() : text.trim()) || 'No explanation provided.';

  const sources = sourceMatch
    ? (sourceMatch[1].match(/https?:\/\/\S+/g) || [])
    : [];

  return {
    verdict,
    explanations: { en: explanation },
    source: sources[0] || 'Civic Sense Fact-Check',
    sourceUrl: sources[0] || '',
    confidence,
  };
}

async function checkViaWebhook(claim, endpoint) {
  if (!hasRealEndpoint(endpoint)) return null;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    let response;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          From: 'whatsapp:+10000000000',
          Body: claim,
          MessageSid: `SM${Date.now()}`,
        }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      throw new Error(`Civic Sense webhook HTTP ${response.status}`);
    }

    const xml = await response.text();
    const msgText = parseXmlMessage(xml);
    if (!msgText) throw new Error('No <Message> found in civic-sense response');

    const parsed = parseResponseText(msgText);
    if (!parsed) throw new Error('Unparseable verdict text from civic-sense');

    logger.info('Civic Sense webhook fact-check succeeded.');
    return parsed;
  } catch (error) {
    logger.error('Civic Sense webhook failed:', error.message);
    return null;
  }
}

module.exports = { checkViaWebhook, DEFAULT_WHATSAPP_ENDPOINT };