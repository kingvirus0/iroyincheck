// Extract keywords from a message
function extractKeywords(message) {
  const words = message.toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter(word => word.length > 2);

  return [...new Set(words)];
}

module.exports = extractKeywords;
