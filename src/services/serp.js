const axios = require('axios');
const config = require('../config');

async function getSerpData(query) {
  try {
    const response = await axios.get('https://serpapi.com/search', {
      params: {
        q: query,
        api_key: config.serpApi.apiKey,
        engine: 'google',
        google_domain: 'google.com',
        gl: 'us',
        hl: 'en'
      }
    });

    const data = response.data;
    
    return {
      peopleAlsoAsk: data.related_questions || [],
      relatedSearches: data.related_searches || []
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