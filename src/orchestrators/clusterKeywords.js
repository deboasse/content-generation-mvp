const claude = require('../services/claude');

function calculateSimilarity(keywords1, keywords2) {
  const set1 = new Set(keywords1.join(' ').toLowerCase().split(' '));
  const set2 = new Set(keywords2.join(' ').toLowerCase().split(' '));
  
  const intersection = new Set([...set1].filter(x => set2.has(x)));
  const union = new Set([...set1, ...set2]);
  
  return intersection.size / union.size;
}

async function groupKeywords(keywordList) {
  if (keywordList.length === 0) return [];
  
  const clusters = [];
  const SIMILARITY_THRESHOLD = 0.3;
  
  for (const keyword of keywordList) {
    let addedToCluster = false;
    
    for (const cluster of clusters) {
      const similarity = calculateSimilarity([keyword], cluster.keywords);
      if (similarity > SIMILARITY_THRESHOLD) {
        cluster.keywords.push(keyword);
        addedToCluster = true;
        break;
      }
    }
    
    if (!addedToCluster) {
      clusters.push({
        keywords: [keyword],
        label: ''
      });
    }
  }
  
  for (const cluster of clusters) {
    cluster.label = await claude.generateTopicLabels(cluster.keywords);
  }
  
  return clusters;
}

module.exports = {
  groupKeywords
};