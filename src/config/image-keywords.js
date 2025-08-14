/**
 * Image Keyword Mapping Configuration
 * 
 * Maps specific landscaping/hardscape keywords to generic terms that work well on PhotoDune.
 * Based on analysis that location-specific or overly technical terms return no results,
 * while generic industry terms return abundant, high-quality stock photos.
 */

const imageKeywordMappings = {
  // === HARDSCAPE CATEGORIES ===
  patio: [
    'hardscape patio',
    'stone patio construction',
    'outdoor patio design'
  ],
  
  'paver patio': [
    'hardscape patio',
    'paver installation',
    'stone patio'
  ],
  
  'retaining wall': [
    'retaining wall construction',
    'stone wall installation',
    'hardscape construction'
  ],
  
  // === LANDSCAPE CATEGORIES ===
  'landscape design': [
    'landscape design',
    'garden design',
    'outdoor landscaping'
  ],
  
  landscaping: [
    'professional landscaping',
    'garden landscaping',
    'outdoor design'
  ],
  
  // === CONSTRUCTION PROCESSES ===
  installation: [
    'construction work',
    'installation process',
    'outdoor construction'
  ],
  
  construction: [
    'outdoor construction',
    'hardscape construction',
    'landscaping work'
  ],
  
  // === MATERIALS ===
  stone: [
    'natural stone',
    'stone construction',
    'stone hardscape'
  ],
  
  concrete: [
    'concrete work',
    'concrete construction',
    'hardscape concrete'
  ],
  
  // === OUTDOOR FEATURES ===
  'outdoor living': [
    'outdoor living space',
    'backyard design',
    'outdoor entertainment'
  ],
  
  deck: [
    'outdoor deck',
    'deck construction',
    'backyard deck'
  ],
  
  fence: [
    'fence installation',
    'residential fencing',
    'outdoor fencing'
  ],
  
  // === MAINTENANCE ===
  maintenance: [
    'landscape maintenance',
    'garden maintenance',
    'outdoor maintenance'
  ]
};

/**
 * Generic fallback terms for when no specific mapping exists
 */
const genericFallbacks = [
  'professional landscaping',
  'hardscape construction',
  'outdoor design',
  'garden design',
  'stone construction',
  'patio construction',
  'landscape installation',
  'outdoor living',
  'backyard design',
  'residential landscaping'
];

/**
 * Convert specific/technical keywords to generic PhotoDune-friendly terms
 * @param {Array} specificKeywords - Array of specific keywords from content brief
 * @returns {Array} Generic keywords likely to find results on PhotoDune
 */
function simplifyImageKeywords(specificKeywords) {
  const genericKeywords = [];
  
  for (const keyword of specificKeywords) {
    const cleanKeyword = keyword.toLowerCase()
      // Remove location names (anything with MA, Massachusetts, town names)
      .replace(/\b(ma|massachusetts|mass)\b/gi, '')
      .replace(/\b(boston|cambridge|newton|brookline|wellesley|needham|dover|sherborn|natick|framingham|norwell|scituate|hull|duxbury|kingston|plymouth|marshfield|cohasset|hingham)\b/gi, '')
      // Remove overly specific modifiers
      .replace(/\b(modern|contemporary|traditional|luxury|premium|high-end|custom)\b/gi, '')
      // Remove process words that don't help image search
      .replace(/\b(process|installation|construction|services?|solutions?|guide|tips)\b/gi, '')
      // Clean up extra spaces
      .replace(/\s+/g, ' ')
      .trim();
    
    // Find best match in our mappings
    let bestMatch = null;
    let maxMatches = 0;
    
    for (const [category, terms] of Object.entries(imageKeywordMappings)) {
      const matches = category.split(' ').filter(word => cleanKeyword.includes(word)).length;
      if (matches > maxMatches) {
        maxMatches = matches;
        bestMatch = terms;
      }
    }
    
    if (bestMatch) {
      // Add all terms from the best matching category
      genericKeywords.push(...bestMatch);
    } else {
      // Check for partial matches in the cleaned keyword
      if (cleanKeyword.includes('patio')) {
        genericKeywords.push(...imageKeywordMappings.patio);
      } else if (cleanKeyword.includes('retaining') || cleanKeyword.includes('wall')) {
        genericKeywords.push(...imageKeywordMappings['retaining wall']);
      } else if (cleanKeyword.includes('landscape')) {
        genericKeywords.push(...imageKeywordMappings.landscaping);
      } else if (cleanKeyword.includes('design')) {
        genericKeywords.push(...imageKeywordMappings['landscape design']);
      } else {
        // Use generic fallbacks
        genericKeywords.push(...genericFallbacks.slice(0, 2));
      }
    }
  }
  
  // Remove duplicates and limit to reasonable number
  const uniqueKeywords = [...new Set(genericKeywords)];
  
  // Ensure we have at least 3 keywords, pad with generic fallbacks if needed
  while (uniqueKeywords.length < 3) {
    const fallback = genericFallbacks[uniqueKeywords.length % genericFallbacks.length];
    if (!uniqueKeywords.includes(fallback)) {
      uniqueKeywords.push(fallback);
    }
  }
  
  return uniqueKeywords.slice(0, 3); // Return top 3 most relevant
}

/**
 * Get category-appropriate keywords for common landscape/hardscape content types
 * @param {string} contentType - The type of content being generated
 * @param {string} topic - The main topic/cluster label
 * @returns {Array} Relevant generic keywords for the content type
 */
function getKeywordsForContentType(contentType, topic) {
  const topicLower = topic.toLowerCase();
  
  // Determine primary category from topic
  if (topicLower.includes('patio')) {
    return imageKeywordMappings['paver patio'];
  } else if (topicLower.includes('retaining') || topicLower.includes('wall')) {
    return imageKeywordMappings['retaining wall'];
  } else if (topicLower.includes('landscape') || topicLower.includes('design')) {
    return imageKeywordMappings['landscape design'];
  } else if (topicLower.includes('fence')) {
    return imageKeywordMappings.fence;
  } else if (topicLower.includes('deck')) {
    return imageKeywordMappings.deck;
  } else {
    // Generic landscaping terms
    return [
      'professional landscaping',
      'outdoor design',
      'hardscape construction'
    ];
  }
}

module.exports = {
  simplifyImageKeywords,
  getKeywordsForContentType,
  imageKeywordMappings,
  genericFallbacks
};