const config = require('./src/config');
const costControls = require('./src/config/cost-controls');
const serp = require('./src/services/serp');
const claude = require('./src/services/claude');
const wordpress = require('./src/services/wordpress');
const gsc = require('./src/services/gsc');
const { groupKeywords } = require('./src/orchestrators/clusterKeywords');

async function run() {
  console.log('Starting content generation pipeline...');
  
  const startTime = Date.now();
  const stats = {
    keywordsProcessed: 0,
    clustersGenerated: 0,
    contentPiecesCreated: 0,
    apiCallsMade: 0,
    consecutiveFailures: 0
  };
  
  const allKeywords = [];
  let seedKeywords;
  
  // Choose keyword source: GSC data or hardcoded seeds
  if (config.gsc.useGSCData) {
    console.log('🔍 Using Google Search Console data for opportunity keywords...');
    seedKeywords = await gsc.getOpportunityKeywords();
    console.log(`Found ${seedKeywords.length} opportunity keywords from GSC data`);
  } else {
    console.log('📝 Using hardcoded seed keywords...');
    seedKeywords = config.seedKeywords;
  }
  
  for (const seedKeyword of seedKeywords) {
    console.log(`Processing seed keyword: ${seedKeyword}`);
    
    const serpData = await serp.getSerpData(seedKeyword);
    
    allKeywords.push(seedKeyword);
    
    serpData.peopleAlsoAsk.forEach(paa => {
      if (paa.question) allKeywords.push(paa.question);
    });
    
    serpData.relatedSearches.forEach(related => {
      if (related.query) allKeywords.push(related.query);
    });
  }
  
  // Deduplicate keywords to prevent waste
  const uniqueKeywords = [...new Set(allKeywords.map(k => k.toLowerCase()))];
  const removedDuplicates = allKeywords.length - uniqueKeywords.length;
  
  if (removedDuplicates > 0) {
    console.log(`🗑️  Removed ${removedDuplicates} duplicate keywords`);
  }
  
  console.log(`Collected ${uniqueKeywords.length} total unique keywords`);
  
  // Pre-flight check: Minimum keyword threshold
  if (uniqueKeywords.length < costControls.minKeywordsThreshold) {
    console.error(`❌ Only ${uniqueKeywords.length} keywords collected. Minimum ${costControls.minKeywordsThreshold} required to prevent AI credit waste.`);
    console.log('Suggestions:');
    console.log('- Add more seed keywords to src/config/index.js');
    console.log('- Check SerpAPI quota and responses');
    console.log('- Loosen GSC filters in src/config/opportunity-filters.js');
    process.exit(1);
  }
  
  // Limit keywords to prevent excessive costs
  if (uniqueKeywords.length > costControls.maxKeywordsPerRun) {
    console.warn(`⚠️  ${uniqueKeywords.length} keywords found. Limiting to ${costControls.maxKeywordsPerRun} to control costs.`);
    uniqueKeywords.splice(costControls.maxKeywordsPerRun);
  }
  
  stats.keywordsProcessed = uniqueKeywords.length;
  
  console.log('✅ Keyword threshold met. Proceeding with clustering...');
  const clusters = await groupKeywords(uniqueKeywords);
  console.log(`Created ${clusters.length} topic clusters`);
  
  // Pre-flight check: Cluster validation
  if (clusters.length === 0) {
    console.error('❌ No clusters created. This would waste AI credits with no output.');
    console.log('Suggestions:');
    console.log('- Check clustering similarity threshold in src/orchestrators/clusterKeywords.js');
    console.log('- Verify keyword quality and relevance');
    process.exit(1);
  }
  
  stats.clustersGenerated = clusters.length;
  
  if (clusters.length > costControls.maxClustersPerRun) {
    console.warn(`⚠️  ${clusters.length} clusters detected. Limiting to ${costControls.maxClustersPerRun} to control AI costs.`);
    clusters.splice(costControls.maxClustersPerRun);
  }
  
  for (const [index, cluster] of clusters.entries()) {
    console.log(`\nProcessing cluster ${index + 1}/${clusters.length}: ${cluster.label}`);
    
    try {
      const briefPrompt = `You are an SEO expert. Create a content brief for a blog post about '${cluster.label}'. 
      Include a catchy title, a 3-level H2/H3 outline, and a list of 5-7 related keywords to include. 
      Return ONLY JSON format with keys: title, outline, keywords.`;
      
      const briefResponse = await claude.getChatCompletion(briefPrompt, 'You create structured content briefs in JSON format.');
      stats.apiCallsMade++;
      
      let brief;
      try {
        brief = JSON.parse(briefResponse);
        
        // Validate brief structure using cost controls
        for (const field of costControls.requiredBriefFields) {
          if (!brief[field]) {
            throw new Error(`Brief missing required field: ${field}`);
          }
        }
        
      } catch (parseError) {
        console.error(`❌ Failed to parse brief JSON for cluster "${cluster.label}": ${parseError.message}`);
        console.log('🔄 Skipping this cluster to prevent further credit waste');
        stats.consecutiveFailures++;
        
        if (stats.consecutiveFailures >= costControls.maxConsecutiveFailures) {
          console.error(`❌ ${costControls.maxConsecutiveFailures} consecutive failures. Stopping to prevent runaway costs.`);
          break;
        }
        continue;
      }
      
      console.log(`📝 Generating content for: "${brief.title}"`);
      const draftPrompt = `You are a helpful content writer. Write a 1200-word blog post based on the following brief: ${JSON.stringify(brief)}`;
      
      const draftContent = await claude.getChatCompletion(draftPrompt, 'You write engaging, SEO-optimized blog content.');
      stats.apiCallsMade++;
      
      // Validate content was generated
      if (!draftContent || draftContent.length < costControls.minContentLength) {
        console.error(`❌ Generated content too short (${draftContent?.length || 0} chars) for "${brief.title}". Skipping WordPress creation.`);
        stats.consecutiveFailures++;
        
        if (costControls.saveFailedContent) {
          const fs = require('fs');
          const filename = `failed_${brief.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.txt`;
          fs.writeFileSync(filename, `Title: ${brief.title}\nBrief: ${JSON.stringify(brief, null, 2)}\nContent: ${draftContent || 'EMPTY'}`);
          console.log(`💾 Failed content saved: ${filename}`);
        }
        continue;
      }
      
      // Attempt WordPress creation with error recovery
      console.log('📤 Publishing to WordPress...');
      const wordpressUrl = await wordpress.createDraftPost({
        title: brief.title,
        content: draftContent
      });
      
      if (wordpressUrl) {
        console.log(`✅ Draft created: ${wordpressUrl}`);
        stats.contentPiecesCreated++;
        stats.consecutiveFailures = 0; // Reset failure counter on success
      } else {
        console.log(`❌ WordPress creation failed for "${brief.title}"`);
        console.log(`💾 Content saved locally as backup`);
        
        // Save content locally as backup
        const fs = require('fs');
        const filename = `backup_${brief.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.txt`;
        fs.writeFileSync(filename, `Title: ${brief.title}\n\n${draftContent}`);
        
        stats.consecutiveFailures++;
      }
      
    } catch (error) {
      console.error(`❌ Error processing cluster "${cluster.label}": ${error.message}`);
      console.log('🔄 Continuing with next cluster...');
      stats.consecutiveFailures++;
      
      if (stats.consecutiveFailures >= costControls.maxConsecutiveFailures) {
        console.error(`❌ ${costControls.maxConsecutiveFailures} consecutive failures. Stopping pipeline.`);
        break;
      }
      continue;
    }
    
    // Check processing time limit
    const elapsedMinutes = (Date.now() - startTime) / (1000 * 60);
    if (elapsedMinutes > costControls.maxProcessingTimeMinutes) {
      console.warn(`⏰ Processing time limit (${costControls.maxProcessingTimeMinutes} min) reached. Stopping pipeline.`);
      break;
    }
  }
  
  // Final statistics and cost warnings
  const elapsedTime = ((Date.now() - startTime) / 1000 / 60).toFixed(1);
  
  console.log('\n📊 Pipeline Statistics:');
  console.log(`⏰ Processing time: ${elapsedTime} minutes`);
  console.log(`🔤 Keywords processed: ${stats.keywordsProcessed}`);
  console.log(`🎯 Clusters generated: ${stats.clustersGenerated}`);
  console.log(`📝 Content pieces created: ${stats.contentPiecesCreated}`);
  console.log(`🌐 API calls made: ${stats.apiCallsMade}`);
  
  // Cost warnings
  const warnings = [];
  if (stats.keywordsProcessed > costControls.costWarningThreshold.keywordsProcessed) {
    warnings.push(`High keyword count (${stats.keywordsProcessed})`);
  }
  if (stats.clustersGenerated > costControls.costWarningThreshold.clustersGenerated) {
    warnings.push(`High cluster count (${stats.clustersGenerated})`);
  }
  if (stats.contentPiecesCreated > costControls.costWarningThreshold.contentPiecesCreated) {
    warnings.push(`High content generation (${stats.contentPiecesCreated})`);
  }
  
  if (warnings.length > 0) {
    console.log(`\n⚠️  Cost warnings: ${warnings.join(', ')}`);
    console.log('Consider adjusting limits in src/config/cost-controls.js');
  }
  
  console.log('\n✅ Content generation pipeline completed!');
}

run().catch(console.error);
