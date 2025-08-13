const axios = require('axios');
const config = require('../config');
const opportunityFiltersConfig = require('../config/opportunity-filters');

function isGeographicallyRelevant(query, filters) {
  const queryLower = query.toLowerCase();
  
  // Check for blocked locations first
  if (filters.blockedLocations.some(blocked => queryLower.includes(blocked.toLowerCase()))) {
    return false;
  }
  
  // Check if query contains allowed locations
  const hasAllowedLocation = filters.allowedLocations.some(location => 
    queryLower.includes(location.toLowerCase())
  );
  
  if (hasAllowedLocation) {
    return true;
  }
  
  // Check for location patterns
  const locationPatterns = [
    /\b\w+,\s*(ma|massachusetts|mass)\b/i,
    /\bin\s+\w+\b/i,
    /\b\w+\s+(county|area|region)\b/i,
    /\bnear\s+\w+\b/i
  ];
  
  const hasLocationPattern = locationPatterns.some(pattern => pattern.test(queryLower));
  
  if (hasLocationPattern) {
    // Has location but check for MA qualifiers
    return filters.requireQualifiers.some(qualifier => 
      queryLower.includes(qualifier.toLowerCase())
    );
  }
  
  // No location detected - generic keyword, allow it
  return true;
}

async function getSerpData(query) {
  try {
    const response = await axios.get('https://serpapi.com/search', {
      params: {
        q: query,
        api_key: config.serpApi.apiKey,
        engine: 'google',
        google_domain: 'google.com',
        gl: 'us',
        hl: 'en',
        location: 'Massachusetts, United States'  // Bias results to Massachusetts
      }
    });

    const data = response.data;
    const filters = opportunityFiltersConfig.opportunityFilters || {};
    
    // Filter People Also Ask questions
    const filteredPAA = (data.related_questions || []).filter(paa => {
      if (!paa.question) return false;
      return isGeographicallyRelevant(paa.question, filters);
    });
    
    // Filter Related Searches
    const filteredRelated = (data.related_searches || []).filter(related => {
      if (!related.query) return false;
      return isGeographicallyRelevant(related.query, filters);
    });
    
    if (opportunityFiltersConfig.debugMode) {
      console.log(`SERP: ${filteredPAA.length}/${(data.related_questions || []).length} PAA passed geo filter`);
      console.log(`SERP: ${filteredRelated.length}/${(data.related_searches || []).length} related searches passed geo filter`);
    }
    
    return {
      peopleAlsoAsk: filteredPAA,
      relatedSearches: filteredRelated
    };
  } catch (error) {
    console.error('Error fetching SERP data:', error.message);
    return {
      peopleAlsoAsk: [],
      relatedSearches: []
    };
  }
}

module.exports = {
  getSerpData
};