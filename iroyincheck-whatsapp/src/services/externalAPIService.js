// External fact-check API service
// Tries the configured fact-check webhook first (Civic Sense / friend's server),
// then falls back to OpenRouter (AI-powered analysis) when a key is set.
// The model is configurable via OPENROUTER_MODEL (defaults to a free model).
const logger = require('../utils/logger');
const { checkViaWebhook, DEFAULT_WHATSAPP_ENDPOINT } = require('./civicSenseService');

const DEFAULT_MODEL = 'nvidia/nemotron-3-super-120b-a12b:free';

function hasRealKey(key) {
  return !!key && !key.startsWith('your_') && key.length > 10;
}

const SYSTEM_PROMPT = [
  'You are a worldwide misinformation fact-checker (not limited to any one country).',
  'Given a claim, determine if it is TRUE, FALSE, UNVERIFIED, or MISLEADING.',
  'Respond with STRICT JSON only, no markdown, no extra text:',
  '{"verdict":"TRUE|FALSE|UNVERIFIED|MISLEADING","explanation":"clear explanation in plain English","source":"name of a reputable fact-check org (e.g. Reuters, Snopes, AFP, WHO, Dubawa, fullfact.org)","sourceUrl":"https://... a real, working link to a page on that org verifying this claim","confidence":0.0}',
  'Rules:',
  '- verdict MUST be exactly one of TRUE, FALSE, UNVERIFIED, MISLEADING.',
  '- confidence is a number 0.0-1.0. Use low confidence (<0.5) when you cannot verify.',
  '- explanation must be 2-4 sentences and useful to a general reader.',
  '- sourceUrl must be a real URL from a reputable source that actually covers this claim. If you do not know a real URL, use "https://www.reuters.com/" or "https://www.snopes.com/" as a safe homepage.',
  '- If the claim cannot be verified, use UNVERIFIED with low confidence and explain why.',
].join(' ');

async function callOpenRouter(claim, apiKey, model) {
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      'HTTP-Referer': 'https://iroyincheck.local',
      'X-Title': 'IroyinCheck',
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: `Claim: ${claim}` },
      ],
      temperature: 0.2,
      max_tokens: 400,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    // 429 = rate limited by the free tier; treat as a retryable transient issue
    if (response.status === 429) {
      throw new Error('OpenRouter rate limited (free tier). Try again shortly.');
    }
    throw new Error(`OpenRouter HTTP ${response.status}: ${body.slice(0, 200)}`);
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content || '';

  // Find the JSON object in the response (model may wrap in code fences or prose)
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('OpenRouter returned no parseable JSON');

  const parsed = JSON.parse(jsonMatch[0]);

  return {
    verdict: ['TRUE', 'FALSE', 'UNVERIFIED', 'MISLEADING'].includes(parsed.verdict) ? parsed.verdict : 'UNVERIFIED',
    explanations: {
      en: parsed.explanation || 'No clear explanation available right now.',
      pidgin: parsed.explanation || 'No clear explanation available right now.',
      yoruba: parsed.explanation || 'Ko si alaye to ye lo bayii.',
      hausa: parsed.explanation || 'Babu cikakken bayani a yanzu.',
      igbo: parsed.explanation || 'Enweghị nkọwa zuru oke ugbu a.',
    },
    source: parsed.source || 'OpenRouter AI Fact-Check',
    sourceUrl: (parsed.sourceUrl && /^https?:\/\//i.test(parsed.sourceUrl)) ? parsed.sourceUrl : 'https://www.reuters.com/',
    confidence: Math.min(1, Math.max(0, Number(parsed.confidence) || 0)),
  };
}

async function checkExternally(claim) {
  // 1. Try the configured fact-check webhook (friend's Civic Sense server).
  const webhook = process.env.FACT_CHECK_ENDPOINT || DEFAULT_WHATSAPP_ENDPOINT;
  const viaWebhook = await checkViaWebhook(claim, webhook);
  if (viaWebhook) return viaWebhook;

  // 2. Fall back to OpenRouter AI.
  const apiKey = process.env.OPENROUTER_API_KEY;
  const model = process.env.OPENROUTER_MODEL || DEFAULT_MODEL;

  if (hasRealKey(apiKey)) {
    try {
      const result = await callOpenRouter(claim, apiKey, model);
      logger.info(`External fact-check via OpenRouter (${model}) succeeded.`);
      return result;
    } catch (error) {
      logger.error('OpenRouter check failed:', error.message);
    }
  }

  logger.warn('No valid external fact-check config. Returning null.');
  return null;
}

module.exports = { checkExternally, DEFAULT_MODEL };
