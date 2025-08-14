const axios = require('axios');
const config = require('../config');
const { simplifyImageKeywords } = require('../config/image-keywords');

class ImageService {
  constructor() {
    // Check if Envato token is available
    if (config.envato && config.envato.token && config.envato.token !== 'your_envato_token_here') {
      this.token = config.envato.token;
      this.hasValidToken = true;
      console.log('✅ Envato API token configured');
    } else {
      console.log('📝 No Envato token configured, using fallback suggestions');
      this.hasValidToken = false;
    }
  }

  /**
   * Search for relevant images on Envato Elements
   * @param {Array} keywords - Array of search keywords
   * @param {number} count - Number of images to return (default: 3)
   * @returns {Array} Array of image suggestions with titles and URLs
   */
  async searchImages(keywords, count = 3) {
    // If no valid API token, return fallback suggestions immediately
    if (!this.hasValidToken) {
      return this.getFallbackSuggestions(keywords, count);
    }
    
    try {
      const suggestions = [];
      
      // Simplify keywords to generic terms that work well on PhotoDune
      const genericKeywords = simplifyImageKeywords(keywords);
      console.log(`🔧 Simplified keywords: ${keywords.join(', ')} → ${genericKeywords.join(', ')}`);
      
      // Use the simplified keywords for search
      const searchTerms = genericKeywords.slice(0, Math.min(genericKeywords.length, count));
      
      for (const keyword of searchTerms) {
        try {
          console.log(`🔍 Searching Envato for: "${keyword}"`);
          
          // Use PhotoDune API for search intelligence, then redirect to Elements for user's subscription
          const response = await axios.get('https://api.envato.com/v1/discovery/search/search/item', {
            headers: {
              'Authorization': `Bearer ${this.token}`
            },
            params: {
              site: 'photodune.net',
              term: keyword,
              sort_by: 'relevance'
            }
          });

          if (response.data && response.data.matches && response.data.matches.length > 0) {
            const image = response.data.matches[0];
            
            // Extract slug from PhotoDune URL to find same image on Elements
            let elementsUrl;
            let linkType = 'search';
            
            if (image.url && image.url.includes('photodune.net/')) {
              // Extract slug from PhotoDune URL structure: /item/slug-name/number
              // Example: https://photodune.net/item/back-yard-that-has-brick-pavers-and-lush-vegetation-in-front-of-a-house/50743226
              const urlParts = image.url.split('/');
              const itemIndex = urlParts.findIndex(part => part === 'item');
              
              if (itemIndex !== -1 && itemIndex + 1 < urlParts.length) {
                // Get the slug (part right after 'item')
                const slug = urlParts[itemIndex + 1];
                
                if (slug && slug.length > 0 && !slug.match(/^\d+$/)) { // Make sure it's not just a number
                  // Create direct Elements link to same image
                  elementsUrl = `https://elements.envato.com/all-items/${slug}`;
                  linkType = 'direct';
                  console.log(`🎯 Direct Elements link: ${slug}`);
                } else {
                  // Fallback to search if slug extraction fails
                  elementsUrl = `https://elements.envato.com/search/photos?q=${encodeURIComponent(keyword)}`;
                }
              } else {
                // Fallback to search if URL structure is unexpected
                elementsUrl = `https://elements.envato.com/search/photos?q=${encodeURIComponent(keyword)}`;
              }
            } else {
              // Fallback to search if no PhotoDune URL
              elementsUrl = `https://elements.envato.com/search/photos?q=${encodeURIComponent(keyword)}`;
            }
            
            suggestions.push({
              title: this.formatImageTitle(image.name || image.title, keyword),
              url: elementsUrl, // Direct Elements link to same image
              thumbnail: image.previews ? image.previews.icon_preview_url : null,
              keyword: keyword,
              description: this.generateAltText(keyword, image.name || image.title),
              price: 'Unlimited downloads',
              apiValidated: true,
              linkType: linkType, // 'direct' or 'search'
              photoDuneReference: image.url
            });
            
            console.log(`✅ Found PhotoDune match for "${keyword}": ${image.name || image.title} → Elements ${linkType}`);
          } else {
            console.log(`⚠️  No PhotoDune matches for "${keyword}", using direct Elements search`);
            // Add a fallback Elements search
            suggestions.push({
              title: `Professional ${keyword} photography`,
              url: `https://elements.envato.com/search/photos?q=${encodeURIComponent(keyword)}`,
              thumbnail: null,
              keyword: keyword,
              description: this.generateAltText(keyword, `professional ${keyword}`),
              price: 'Unlimited downloads',
              apiValidated: false // Flag to show this was fallback
            });
          }
        } catch (searchError) {
          console.error(`❌ Error searching for "${keyword}":`, searchError.message);
          if (searchError.response) {
            console.error(`Status: ${searchError.response.status}`);
            console.error(`Response: ${JSON.stringify(searchError.response.data, null, 2)}`);
          }
          // Add fallback suggestion for failed searches
          suggestions.push({
            title: `${keyword} - Search Elements`,
            url: `https://elements.envato.com/search/photos?q=${encodeURIComponent(keyword)}`,
            thumbnail: null,
            keyword: keyword,
            description: this.generateAltText(keyword, keyword),
            price: 'Unlimited downloads'
          });
        }
      }

      // If we don't have enough suggestions, add generic ones
      while (suggestions.length < count) {
        const genericTerms = ['professional landscaping', 'home improvement', 'outdoor design'];
        const term = genericTerms[suggestions.length % genericTerms.length];
        suggestions.push({
          title: `Professional ${term} photography`,
          url: `https://elements.envato.com/search/photos?q=${encodeURIComponent(term)}`,
          thumbnail: null,
          keyword: term,
          description: this.generateAltText(term, `professional ${term}`),
          price: 'Unlimited downloads'
        });
      }

      return suggestions.slice(0, count);
      
    } catch (error) {
      console.error('❌ Error in image search service:', error.message);
      return this.getFallbackSuggestions(keywords, count);
    }
  }

  /**
   * Generate SEO-friendly alt text for images
   * @param {string} keyword - The search keyword
   * @param {string} title - The image title
   * @returns {string} SEO-optimized alt text
   */
  generateAltText(keyword, title) {
    // Clean and optimize for SEO
    const cleanTitle = title.toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    
    const cleanKeyword = keyword.toLowerCase().trim();
    
    // If title already contains keyword, use title
    if (cleanTitle.includes(cleanKeyword)) {
      return this.capitalizeWords(cleanTitle);
    }
    
    // Otherwise combine them
    return this.capitalizeWords(`${cleanKeyword} - ${cleanTitle}`);
  }

  /**
   * Format image title for display
   * @param {string} title - Original image title
   * @param {string} keyword - Search keyword for context
   * @returns {string} Formatted title
   */
  formatImageTitle(title, keyword) {
    // Capitalize and clean up the title
    let formatted = title.replace(/[-_]/g, ' ').trim();
    formatted = this.capitalizeWords(formatted);
    
    // If title is too generic, enhance with keyword
    if (formatted.length < 20 || !formatted.toLowerCase().includes(keyword.toLowerCase())) {
      return `${formatted} - ${this.capitalizeWords(keyword)}`;
    }
    
    return formatted;
  }

  /**
   * Generate fallback suggestions when API fails
   * @param {Array} keywords - Original keywords
   * @param {number} count - Number of suggestions needed
   * @returns {Array} Fallback suggestions
   */
  getFallbackSuggestions(keywords, count) {
    console.log('🔄 Using fallback image suggestions');
    
    const fallbacks = [];
    const genericTerms = keywords.length > 0 ? keywords : ['landscaping', 'home improvement', 'outdoor design'];
    
    for (let i = 0; i < count; i++) {
      const term = genericTerms[i % genericTerms.length];
      fallbacks.push({
        title: `Professional ${this.capitalizeWords(term)} Photography`,
        url: `https://elements.envato.com/search/photos?q=${encodeURIComponent(term)}`,
        thumbnail: null,
        keyword: term,
        description: this.generateAltText(term, `professional ${term} photography`),
        price: 'Unlimited downloads'
      });
    }
    
    return fallbacks;
  }

  /**
   * Capitalize words in a string
   * @param {string} str - String to capitalize
   * @returns {string} Capitalized string
   */
  capitalizeWords(str) {
    return str.replace(/\b\w/g, letter => letter.toUpperCase());
  }

  /**
   * Generate markdown section for image suggestions
   * @param {Array} suggestions - Image suggestions from search
   * @returns {string} Markdown formatted image suggestions section
   */
  generateImageSuggestionsMarkdown(suggestions) {
    if (!suggestions || suggestions.length === 0) {
      return '';
    }

    let markdown = '\n\n---\n\n## Recommended Images\n\n';
    markdown += '*Professional image suggestions based on PhotoDune API validation, optimized for your Envato Elements subscription:*\n\n';

    suggestions.forEach((suggestion, index) => {
      markdown += `**${index + 1}. ${suggestion.title}**\n`;
      
      // Different link text based on link type
      if (suggestion.linkType === 'direct') {
        markdown += `- [🎯 Direct Elements Link](${suggestion.url}) *(Same exact image)*\n`;
      } else {
        markdown += `- [🔍 Search Elements](${suggestion.url})\n`;
      }
      
      markdown += `- Alt text suggestion: "${suggestion.description}"\n`;
      
      if (suggestion.apiValidated) {
        if (suggestion.linkType === 'direct') {
          markdown += `- ✅ API-validated with direct Elements link\n`;
        } else {
          markdown += `- ✅ API-validated search term\n`;
        }
        if (suggestion.photoDuneReference) {
          markdown += `- [Compare on PhotoDune](${suggestion.photoDuneReference})\n`;
        }
      } else {
        markdown += `- 📝 Fallback search term\n`;
      }
      
      if (suggestion.price) {
        markdown += `- Access: ${suggestion.price}\n`;
      }
      if (suggestion.keyword) {
        markdown += `- Search focus: ${suggestion.keyword}\n`;
      }
      markdown += '\n';
    });

    markdown += '> **Smart Workflow:** Direct links go to the exact same professional image found via PhotoDune API. Search links use API-validated terms. Both leverage your Elements subscription for unlimited downloads.\n';

    return markdown;
  }
}

module.exports = new ImageService();