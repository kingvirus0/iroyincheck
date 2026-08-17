// Hoax database management
const FactCheckEngine = require('../core/factCheckEngine');

class HoaxDatabase {
  constructor() {
    this.engine = new FactCheckEngine();
  }

  // Get all hoaxes
  getAllHoaxes() {
    return this.engine.hoaxes;
  }

  // Get hoax by ID
  getHoaxById(id) {
    return this.engine.hoaxes.find(hoax => hoax.id === id) || null;
  }

  // Search hoaxes by keywords
  searchHoaxes(keywords) {
    return this.engine.searchDatabase(keywords);
  }

  // Add new hoax (admin function)
  addHoax(hoax) {
    // Validate hoax structure
    if (!hoax.id || !hoax.keywords || !hoax.category || !hoax.verdict || !hoax.explanations) {
      throw new Error('Invalid hoax structure');
    }
    
    // Check if ID already exists
    if (this.getHoaxById(hoax.id)) {
      throw new Error(`Hoax with ID ${hoax.id} already exists`);
    }
    
    // Add to database (in memory only for now)
    this.engine.hoaxes.push(hoax);
    
    // In production, we would save to file/database
    return hoax;
  }

  // Update existing hoax
  updateHoax(id, updates) {
    const index = this.engine.hoaxes.findIndex(hoax => hoax.id === id);
    if (index === -1) {
      throw new Error(`Hoax with ID ${id} not found`);
    }
    
    // Merge updates
    this.engine.hoaxes[index] = { ...this.engine.hoaxes[index], ...updates };
    return this.engine.hoaxes[index];
  }

  // Delete hoax
  deleteHoax(id) {
    const index = this.engine.hoaxes.findIndex(hoax => hoax.id === id);
    if (index === -1) {
      throw new Error(`Hoax with ID ${id} not found`);
    }
    
    const deleted = this.engine.hoaxes.splice(index, 1);
    return deleted[0];
  }

  // Get hoaxes by category
  getHoaxesByCategory(category) {
    return this.engine.hoaxes.filter(hoax => hoax.category === category);
  }

  // Get stats
  getStats() {
    const total = this.engine.hoaxes.length;
    const byCategory = {};
    const byVerdict = {};
    
    this.engine.hoaxes.forEach(hoax => {
      byCategory[hoax.category] = (byCategory[hoax.category] || 0) + 1;
      byVerdict[hoax.verdict] = (byVerdict[hoax.verdict] || 0) + 1;
    });
    
    return {
      total,
      byCategory,
      byVerdict,
      lastUpdated: this.engine.hoaxes.length > 0 ? 
        Math.max(...this.engine.hoaxes.map(h => new Date(h.dateAdded))) : 
        new Date()
    };
  }
}

module.exports = HoaxDatabase;