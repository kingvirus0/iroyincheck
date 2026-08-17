// Response formatter - prepares the response data for platform-specific formatting
class ResponseFormatter {
  format(hoaxData, language, platform = 'generic') {
    // Ensure we have the explanation in the requested language
    const explanation = hoaxData.explanations[language] || 
                       hoaxData.explanations.pidgin || 
                       Object.values(hoaxData.explanations)[0];

    return {
      verdict: hoaxData.verdict,
      explanation: explanation,
      source: hoaxData.source,
      confidence: hoaxData.confidence,
      id: hoaxData.id,
      category: hoaxData.category,
      platform: platform,
      language: language
    };
  }

  // Platform-specific formatting will be done in the bots
  // This is just the data preparation
}

module.exports = ResponseFormatter;