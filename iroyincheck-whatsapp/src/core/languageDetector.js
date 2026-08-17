// Language detection - simple implementation
// Defaults to English for worldwide use; detects Nigerian languages when present.
class LanguageDetector {
  detectLanguage(message, defaultLanguage = 'en') {
    const lowerMessage = (message || '').toLowerCase();

    // Yoruba indicators
    const yorubaIndicators = ['ọ', 'ẹ', 'ṣ', 'gb', 'kp'];
    // Hausa indicators
    const hausaIndicators = ['ƙ', 'ɗ', 'ŋ', 'ṣ', 'ƭ', 'ɓ', 'Ʋ'];
    // Igbo indicators
    const igboIndicators = ['ị', 'ụ', 'ḿ', 'ń', 'ọ́'];

    const hasYoruba = yorubaIndicators.some(ind => lowerMessage.includes(ind));
    const hasHausa = hausaIndicators.some(ind => lowerMessage.includes(ind));
    const hasIgbo = igboIndicators.some(ind => lowerMessage.includes(ind));

    if (hasYoruba) return 'yoruba';
    if (hasHausa) return 'hausa';
    if (hasIgbo) return 'igbo';

    // Default to English (worldwide)
    return defaultLanguage;
  }
}

module.exports = LanguageDetector;
