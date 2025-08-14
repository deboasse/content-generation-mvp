/**
 * Cost Control Configuration
 * 
 * These settings help prevent unexpected AI credit usage and implement
 * safeguards against common scenarios that waste money.
 */

module.exports = {
  // === KEYWORD PROCESSING LIMITS ===
  
  // Minimum keywords required before proceeding with expensive clustering
  // Too few keywords = poor clustering = wasted content generation
  minKeywordsThreshold: 3,
  
  // Maximum keywords to process in one run (controls clustering costs)
  // Claude charges by token count - more keywords = higher cost
  maxKeywordsPerRun: 100,
  
  // === CLUSTER PROCESSING LIMITS ===
  
  // Maximum clusters to process for content generation
  // Each cluster = 2 AI calls (brief + content) = significant cost
  maxClustersPerRun: 10,
  
  // Minimum keywords per cluster to consider it valid
  // Single-keyword clusters often produce poor content
  minKeywordsPerCluster: 2,
  
  // === API RETRY CONFIGURATION ===
  
  // Number of retries for failed API calls
  // Prevents paying for failed requests while allowing recovery
  maxRetries: 3,
  
  // Base delay between retries (seconds)
  // Exponential backoff: 2s, 4s, 8s
  retryBaseDelay: 2,
  
  // === CONTENT VALIDATION ===
  
  // Minimum content length to consider generation successful
  // Prevents publishing stub content that wastes credits
  minContentLength: 500,
  
  // Required fields in content brief
  // Missing fields = malformed response = wasted generation
  requiredBriefFields: ['title', 'outline', 'image_keywords'],
  
  // === SAFETY LIMITS ===
  
  // Exit if too many consecutive failures
  // Prevents runaway credit usage during outages
  maxConsecutiveFailures: 3,
  
  // Maximum total processing time (minutes)
  // Prevents infinite loops or stuck processes
  maxProcessingTimeMinutes: 30,
  
  // === LOGGING & DEBUGGING ===
  
  // Save failed content locally for debugging
  saveFailedContent: true,
  
  // Log API usage stats at end of run
  logUsageStats: true,
  
  // Warn if processing costs exceed threshold
  costWarningThreshold: {
    keywordsProcessed: 50,
    clustersGenerated: 5,
    contentPiecesCreated: 10
  }
};