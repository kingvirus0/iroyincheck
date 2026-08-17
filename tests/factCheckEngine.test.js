// Test for factCheckEngine
const FactCheckEngine = require('../src/core/factCheckEngine');

describe('FactCheckEngine', () => {
  let engine;

  beforeEach(() => {
    engine = new FactCheckEngine();
  });

  test('should load hoaxes from database', () => {
    expect(engine.hoaxes.length).toBeGreaterThan(0);
  });

  test('should extract keywords from a message', () => {
    const message = "Forwarded: Garlic cures Corona virus!";
    const keywords = engine.extractKeywords(message);
    expect(keywords).toContain('garlic');
    expect(keywords).toContain('cures');
    expect(keywords).toContain('corona');
    expect(keywords).toContain('virus');
  });

  test('should match a hoax by keywords', () => {
    const message = "Garlic is a cure for COVID-19";
    const match = engine.searchDatabase(engine.extractKeywords(message));
    expect(match).not.toBeNull();
    if (match) {
      expect(match.id).toBe(1); // The garlic hoax
      expect(match.verdict).toBe('FALSE');
    }
  });

  test('should return null for no match', () => {
    const message = "Hello, how are you today?";
    const keywords = engine.extractKeywords(message);
    const match = engine.searchDatabase(keywords);
    expect(match).toBeNull();
  });

  test('should format response in pidgin by default', async () => {
    const message = "Garlic cures Corona";
    const result = await engine.checkClaim(message, 'pidgin');
    expect(result.verdict).toBe('FALSE');
    expect(result.explanation).toContain('Garlic no fit cure Corona');
    expect(result.source).toBe('Dubawa');
  });

  test('should format response in yoruba when specified', async () => {
    const message = "Garlic cures Corona";
    const result = await engine.checkClaim(message, 'yoruba');
    expect(result.verdict).toBe('FALSE');
    expect(result.explanation).toContain('Alubosa ko le gbe Corona');
    expect(result.source).toBe('Dubawa');
  });

  test('should fallback to external API when no local match (stub)', async () => {
    const message = "This is a completely new claim that is not in our database";
    const result = await engine.checkClaim(message, 'pidgin');
    expect(result.verdict).toBe('UNVERIFIED');
    expect(result.source).toBe('Fact Check Pending');
  });
});