/**
 * Opportunity Filters Configuration
 * 
 * These settings control which keywords from your Google Search Console data
 * will be selected as "opportunities" for content generation.
 * 
 * The goal is to find "low-hanging fruit" - keywords where you have some 
 * visibility but could improve with better content.
 */

module.exports = {
  opportunityFilters: {
    // === TRAFFIC THRESHOLDS ===
    
    // Minimum monthly impressions to consider a keyword worth targeting
    // Lower = more keywords, higher = focus on proven demand
    // Recommended: 50-200 depending on your site size
    minImpressions: 100,
    
    // Minimum monthly clicks to show some existing traction
    // Set to 0 to include keywords with impressions but no clicks
    minClicks: 0,
    
    // === RANKING OPPORTUNITY ===
    
    // Maximum ranking position to target (1-20)
    // Position 11+ means "not on page 1" - good improvement opportunity
    // Position 4-10 means "on page 1 but could be higher"
    maxPosition: 15,
    
    // Minimum ranking position (optional filter)
    // Use this to exclude keywords you're already ranking #1-3 for
    // Set to 1 to include all positions
    minPosition: 4,
    
    // === ENGAGEMENT OPPORTUNITY ===
    
    // Maximum click-through rate (percentage)
    // Low CTR + high impressions = opportunity to improve with better content
    // If you're ranking but not getting clicks, content might be off-target
    maxCTR: 8,
    
    // === KEYWORD FILTERING ===
    
    // Skip keywords containing these terms (case-insensitive)
    // Add your brand name, competitor names, or irrelevant terms
    excludeTerms: [
      'deangele',           // Your company name
      'our company',        // Generic brand terms  
      'login',              // Non-content pages
      'contact',            // Non-content pages
      'phone number',       // Local business queries
      'reviews',            // Review-focused content
      'near me'             // Local-specific (handle separately)
    ],
    
    // === GEOGRAPHICAL FILTERING ===
    
    // Your primary service area - these locations are ALWAYS allowed
    // Don't include "MA" here - it will be added automatically when needed
    allowedLocations: [
      // Primary service towns (South Shore MA)
      'plymouth', 'duxbury', 'kingston', 'marshfield', 'scituate',
      'cohasset', 'hingham', 'hull', 'weymouth', 'quincy',
      'braintree', 'milton', 'norwell', 'hanover', 'rockland',
      'abington', 'whitman', 'east bridgewater', 'west bridgewater',
      
      // Secondary service areas  
      'boston', 'cambridge', 'newton', 'brookline', 'dedham',
      'norwood', 'canton', 'stoughton', 'randolph',
      
      // Regional terms that are acceptable
      'south shore', 'massachusetts', 'ma', 'boston area',
      'metro boston', 'greater boston'
    ],
    
    // Locations/states to BLOCK - these indicate wrong geographical area
    blockedLocations: [
      // Other states with similar town names
      'minnesota', 'mn', 'michigan', 'mi', 'wisconsin', 'wi',
      'pennsylvania', 'pa', 'ohio', 'oh', 'indiana', 'in',
      'illinois', 'il', 'california', 'ca', 'florida', 'fl',
      'texas', 'tx', 'north carolina', 'nc', 'virginia', 'va',
      
      // Specific wrong towns that show up in searches
      'plymouth mn', 'plymouth michigan', 'plymouth minnesota',
      'duxbury vermont', 'kingston ontario', 'marshfield missouri',
      'scituate rhode island', 'hingham montana',
      
      // Major cities in other states that might appear
      'chicago', 'detroit', 'milwaukee', 'cleveland', 'pittsburgh',
      'philadelphia', 'baltimore', 'atlanta', 'miami', 'houston',
      'dallas', 'phoenix', 'los angeles', 'san francisco', 'seattle'
    ],
    
    // If keyword has location but not in allowed list, require these qualifiers
    // This catches "retaining walls [unknown town]" and only allows if "MA" is present
    requireQualifiers: ['ma', 'massachusetts', 'mass'],
    
    // Prioritize keywords containing these high-intent terms
    // These indicate commercial or informational intent worth targeting
    includeTerms: [
      // Commercial Intent (ready to buy)
      'cost', 'price', 'how much', 'pricing',
      'contractor', 'company', 'service',
      'installation', 'repair', 'replacement',
      
      // Comparison Intent (evaluating options)  
      'best', 'top', 'vs', 'compare',
      'options', 'types', 'ideas',
      
      // Informational Intent (learning/research)
      'how to', 'guide', 'tips', 'diy',
      'what is', 'benefits', 'pros and cons'
    ],
    
    // === CONTENT TYPE FILTERS ===
    
    // Minimum keyword length (number of words)
    // Longer keywords often have clearer intent and less competition
    minKeywordLength: 2,
    
    // Maximum keyword length  
    // Very long keywords might be too specific for broad content
    maxKeywordLength: 8,
    
    // === SEASONAL/TIMING FILTERS ===
    
    // Only include keywords with data from the last N days
    // Helps ensure relevance and excludes seasonal fluctuations
    maxDaysOld: 90,
    
    // === VOLUME PRIORITIZATION ===
    
    // When multiple opportunities exist, prioritize by:
    // 'impressions' = highest search volume first
    // 'position' = easiest ranking improvements first  
    // 'ctr_opportunity' = biggest CTR improvement potential first
    prioritizeBy: 'impressions',
    
    // Maximum number of opportunities to process in one run
    // Prevents overwhelming content creation pipeline
    maxOpportunities: 10
  },
  
  // === DEBUGGING & LOGGING ===
  
  // Set to true to see detailed filtering logs
  debugMode: false,
  
  // Set to true to save filtered results to a JSON file for review
  saveFilteredResults: true
};