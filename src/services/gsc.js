const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');
const opportunityFiltersConfig = require('../config/opportunity-filters');

async function parseGSCData(filePath) {
  return new Promise((resolve, reject) => {
    const results = [];
    
    fs.createReadStream(filePath)
      .pipe(csv())
      .on('data', (row) => {
        const parsedRow = {
          query: row.Query || row.query,
          clicks: parseInt(row.Clicks || row.clicks || 0),
          impressions: parseInt(row.Impressions || row.impressions || 0),
          ctr: parseFloat((row.CTR || row.ctr || '0').toString().replace('%', '')),
          position: parseFloat(row.Position || row.position || 0)
        };
        
        if (parsedRow.query && parsedRow.impressions > 0) {
          results.push(parsedRow);
        }
      })
      .on('end', () => {
        if (opportunityFiltersConfig.debugMode) {
          console.log(`Parsed ${results.length} rows from GSC data`);
        }
        resolve(results);
      })
      .on('error', reject);
  });
}

function findLatestGSCFile() {
  const dataDir = path.join(process.cwd(), 'data');
  
  if (!fs.existsSync(dataDir)) {
    throw new Error('Data directory not found. Please create /data directory and add your GSC export.');
  }
  
  const files = fs.readdirSync(dataDir)
    .filter(file => file.startsWith('gsc-queries') && file.endsWith('.csv'))
    .map(file => ({
      name: file,
      path: path.join(dataDir, file),
      stats: fs.statSync(path.join(dataDir, file))
    }))
    .sort((a, b) => b.stats.mtime - a.stats.mtime);
  
  if (files.length === 0) {
    throw new Error('No GSC CSV files found. Please export your Search Console data to /data/gsc-queries.csv');
  }
  
  if (opportunityFiltersConfig.debugMode) {
    console.log(`Using GSC file: ${files[0].name}`);
  }
  
  return files[0].path;
}

function isGeographicallyRelevant(query, filters) {
  const queryLower = query.toLowerCase();
  
  // Check for blocked locations first (immediate disqualification)
  if (filters.blockedLocations && filters.blockedLocations.some(blocked => queryLower.includes(blocked.toLowerCase()))) {
    if (opportunityFiltersConfig.debugMode) {
      console.log(`❌ Blocked: "${query}" contains blocked location`);
    }
    return false;
  }
  
  // Check if query contains any location indicators
  const hasLocation = filters.allowedLocations && filters.allowedLocations.some(location => 
    queryLower.includes(location.toLowerCase())
  );
  
  // If it has a known good location, it's allowed
  if (hasLocation) {
    if (opportunityFiltersConfig.debugMode) {
      console.log(`✅ Allowed: "${query}" contains known service area`);
    }
    return true;
  }
  
  // Check if it has location-like patterns but not in our allowed list
  const locationPatterns = [
    /\b\w+,\s*(ma|massachusetts|mass)\b/i,  // "town, MA"
    /\bin\s+\w+\b/i,                       // "service in [town]"
    /\b\w+\s+(county|area|region)\b/i,     // "plymouth county"
    /\bnear\s+\w+\b/i                      // "near [town]"
  ];
  
  const hasLocationPattern = locationPatterns.some(pattern => pattern.test(queryLower));
  
  if (hasLocationPattern) {
    // Has location pattern but not in our allowed list
    // Check if it has required qualifiers (MA, Massachusetts, etc.)
    const hasQualifier = filters.requireQualifiers && filters.requireQualifiers.some(qualifier => 
      queryLower.includes(qualifier.toLowerCase())
    );
    
    if (hasQualifier) {
      if (opportunityFiltersConfig.debugMode) {
        console.log(`✅ Allowed: "${query}" has location but includes MA qualifier`);
      }
      return true;
    } else {
      if (opportunityFiltersConfig.debugMode) {
        console.log(`❌ Blocked: "${query}" has unknown location without MA qualifier`);
      }
      return false;
    }
  }
  
  // No location detected - generic keyword, allow it
  if (opportunityFiltersConfig.debugMode) {
    console.log(`✅ Allowed: "${query}" appears to be generic (no location)`);
  }
  return true;
}

function filterOpportunities(gscData) {
  const filters = opportunityFiltersConfig.opportunityFilters || {};
  
  let filtered = gscData.filter(row => {
    // Basic thresholds with defaults
    if (row.impressions < (filters.minImpressions || 0)) return false;
    if (row.clicks < (filters.minClicks || 0)) return false;
    if (row.position > (filters.maxPosition || 100)) return false;
    if (row.position < (filters.minPosition || 1)) return false;
    if (row.ctr > (filters.maxCTR || 100)) return false;
    
    // Keyword length
    const wordCount = row.query.split(' ').length;
    if (wordCount < (filters.minKeywordLength || 1)) return false;
    if (wordCount > (filters.maxKeywordLength || 20)) return false;
    
    // Exclude terms (case insensitive)
    const queryLower = row.query.toLowerCase();
    if (filters.excludeTerms && filters.excludeTerms.some(term => queryLower.includes(term.toLowerCase()))) {
      return false;
    }
    
    // Geographical relevance check
    if (!isGeographicallyRelevant(row.query, filters)) {
      return false;
    }
    
    return true;
  });
  
  // Prioritize keywords with include terms
  const withIncludeTerms = filtered.filter(row => {
    const queryLower = row.query.toLowerCase();
    return filters.includeTerms && filters.includeTerms.some(term => queryLower.includes(term.toLowerCase()));
  });
  
  const withoutIncludeTerms = filtered.filter(row => {
    const queryLower = row.query.toLowerCase();
    return !filters.includeTerms || !filters.includeTerms.some(term => queryLower.includes(term.toLowerCase()));
  });
  
  // Combine prioritized and regular results
  filtered = [...withIncludeTerms, ...withoutIncludeTerms];
  
  // Sort by priority
  filtered.sort((a, b) => {
    switch (filters.prioritizeBy || 'impressions') {
      case 'impressions':
        return b.impressions - a.impressions;
      case 'position':
        return a.position - b.position; // Lower position (better rank) first
      case 'ctr_opportunity':
        return ((filters.maxCTR || 100) - a.ctr) - ((filters.maxCTR || 100) - b.ctr); // Bigger opportunity first
      default:
        return b.impressions - a.impressions;
    }
  });
  
  // Limit results
  const maxOpportunities = filters.maxOpportunities || 10;
  filtered = filtered.slice(0, maxOpportunities);
  
  if (opportunityFiltersConfig.debugMode) {
    console.log(`Filtered to ${filtered.length} opportunity keywords from ${gscData.length} total`);
    console.log('Top 5 opportunities:', filtered.slice(0, 5).map(r => r.query));
  }
  
  // Save filtered results if requested
  if (opportunityFiltersConfig.saveFilteredResults) {
    const outputPath = path.join(process.cwd(), 'data', 'filtered-opportunities.json');
    fs.writeFileSync(outputPath, JSON.stringify(filtered, null, 2));
    console.log(`Saved filtered opportunities to: ${outputPath}`);
  }
  
  return filtered;
}

function promptUser(question) {
  const readline = require('readline');
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });
  
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.toLowerCase().trim());
    });
  });
}

async function getOpportunityKeywords() {
  try {
    const filePath = findLatestGSCFile();
    const gscData = await parseGSCData(filePath);
    const opportunities = filterOpportunities(gscData);
    
    if (opportunities.length === 0) {
      console.warn('⚠️  No opportunities found with current filter settings.');
      const proceed = await promptUser('Proceed with hardcoded seed keywords instead? (y/n): ');
      
      if (proceed !== 'y' && proceed !== 'yes') {
        console.log('❌ Stopping pipeline. Adjust filters in src/config/opportunity-filters.js or add GSC data.');
        process.exit(0);
      }
      
      const config = require('../config');
      return config.seedKeywords;
    }
    
    // Return just the query strings for compatibility with existing pipeline
    return opportunities.map(opp => opp.query);
  } catch (error) {
    console.error('❌ Error processing GSC data:', error.message);
    console.log('\nPossible solutions:');
    console.log('- Export GSC data to data/gsc-queries.csv');
    console.log('- Set USE_GSC_DATA=false in .env to use hardcoded seeds');
    console.log('- Check CSV format matches expected columns\n');
    
    const proceed = await promptUser('⚠️  Proceed with hardcoded seed keywords instead? This will use AI credits. (y/n): ');
    
    if (proceed !== 'y' && proceed !== 'yes') {
      console.log('❌ Pipeline stopped. Please fix GSC data or disable GSC mode.');
      process.exit(0);
    }
    
    console.log('📝 Using hardcoded seed keywords...');
    const config = require('../config');
    return config.seedKeywords;
  }
}

module.exports = {
  getOpportunityKeywords,
  parseGSCData,
  filterOpportunities,
  findLatestGSCFile
};