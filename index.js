const config = require('./src/config');
const costControls = require('./src/config/cost-controls');
const contentTypes = require('./src/config/content-types');
const serp = require('./src/services/serp');
const claude = require('./src/services/claude');
const wordpress = require('./src/services/wordpress');
const gsc = require('./src/services/gsc');
const imageService = require('./src/services/image');
const { groupKeywords } = require('./src/orchestrators/clusterKeywords');
const { marked } = require('marked');

function extractLocation(keywords) {
  const opportunityFiltersConfig = require('./src/config/opportunity-filters');
  const allowedLocations = opportunityFiltersConfig.opportunityFilters?.allowedLocations || [];
  
  // Find the first location mentioned in keywords
  for (const keyword of keywords) {
    const keywordLower = keyword.toLowerCase();
    for (const location of allowedLocations) {
      if (keywordLower.includes(location.toLowerCase())) {
        // Capitalize first letter of each word
        return location.split(' ').map(word => 
          word.charAt(0).toUpperCase() + word.slice(1)
        ).join(' ');
      }
    }
  }
  
  return null;
}

async function run() {
  console.log('Starting content generation pipeline...');
  
  if (config.testMode) {
    console.log('🧪 TEST MODE: Will generate maximum 3 articles');
  }
  
  const startTime = Date.now();
  const stats = {
    keywordsProcessed: 0,
    clustersGenerated: 0,
    contentPiecesCreated: 0,
    apiCallsMade: 0,
    consecutiveFailures: 0
  };
  
  // Track used content types to ensure variety
  const usedContentTypes = [];
  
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
  
  // Apply test mode or cost control limits
  let maxClusters = costControls.maxClustersPerRun;
  if (config.testMode) {
    maxClusters = 3;
    console.log('🧪 Test mode: Limiting to 3 clusters');
  }
  
  if (clusters.length > maxClusters) {
    console.warn(`⚠️  ${clusters.length} clusters detected. Limiting to ${maxClusters} ${config.testMode ? '(test mode)' : 'to control AI costs'}.`);
    clusters.splice(maxClusters);
  }
  
  for (const [index, cluster] of clusters.entries()) {
    console.log(`\nProcessing cluster ${index + 1}/${clusters.length}: ${cluster.label}`);
    
    try {
      // Select unique content type for this cluster
      const selectedContentType = contentTypes.selectContentType(cluster.keywords, usedContentTypes);
      usedContentTypes.push(selectedContentType.type);
      
      // Keep only last 5 content types to allow reuse after variety
      if (usedContentTypes.length > 5) {
        usedContentTypes.shift();
      }
      
      console.log(`📝 Content type: ${selectedContentType.type} (${selectedContentType.tone})`);
      
      // Extract location from keywords for template
      const location = extractLocation(cluster.keywords) || 'Massachusetts';
      const topic = cluster.label.toLowerCase();
      
      // Generate enhanced brief with content type template
      const briefPrompt = `You are an SEO expert creating a ${selectedContentType.type} about ${topic}. 

CONTENT TYPE: ${selectedContentType.type}
TONE: ${selectedContentType.tone}  
TARGET LENGTH: ${selectedContentType.target_length} words
LOCATION FOCUS: ${location}

REQUIRED STRUCTURE:
${selectedContentType.structure.map((section, i) => `${i + 1}. ${section}`).join('\n')}

Create a content brief that includes:
- title: A compelling title following this format: "${selectedContentType.title_format.replace('{topic}', topic).replace('{location}', location)}"
- outline: Detailed H2/H3 structure based on the required structure above
- keywords: 5-7 related keywords to naturally include
- unique_angle: What makes this article different from generic ${topic} content
- cta_focus: Primary call-to-action should be "${selectedContentType.cta}"
- image_keywords: 3 specific search terms for finding relevant professional images (e.g., "modern stone patio installation", "retaining wall construction process", "landscape design before after")

Return ONLY JSON format with keys: title, outline, keywords, unique_angle, cta_focus, content_type, image_keywords.`;
      
      const briefResponse = await claude.getChatCompletion(briefPrompt, `You create unique, non-duplicate content briefs that avoid Google penalties. Each brief must have a genuinely different approach and structure.`);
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
      
      console.log(`📝 Generating ${brief.content_type} content: "${brief.title}"`);
      console.log(`🎯 Unique angle: ${brief.unique_angle}`);
      
      const draftPrompt = `You are a professional content writer specializing in ${brief.content_type} articles.

CONTENT BRIEF:
${JSON.stringify(brief, null, 2)}

CRITICAL REQUIREMENTS:
1. Write in the specified tone: ${selectedContentType.tone}
2. Target length: ${selectedContentType.target_length} words
3. Follow the exact outline structure provided
4. Incorporate the unique angle: ${brief.unique_angle}
5. Include natural mentions of the provided keywords
6. End with a compelling call-to-action focused on ${brief.cta_focus}
7. **FORMAT YOUR RESPONSE IN MARKDOWN** - Use proper Markdown formatting throughout

FORMATTING REQUIREMENTS:
- Use ## for main headings (H2) and ### for subheadings (H3)
- Use **bold text** for important terms and key points
- Use bullet points (-) for lists and key takeaways
- Use numbered lists (1., 2., 3.) for step-by-step processes
- Use > blockquotes for important tips or warnings
- Break up long paragraphs into shorter, scannable sections
- Add line breaks between sections for better readability

MARKDOWN FORMATTING EXAMPLE:
## Main Section Heading
This is a paragraph with **bold important terms** and natural keyword integration.

### Subsection Heading
- Key point one with **bold emphasis**
- Key point two with specific details
- Key point three with actionable advice

> **Pro Tip:** Use blockquotes for important callouts that grab attention.

UNIQUENESS REQUIREMENTS:
- Use varied sentence structures and lengths
- Include specific examples and details
- Avoid generic template language
- Make each section substantive and valuable
- Use active voice predominantly
- Include transitional phrases for flow

Write the complete article in Markdown format with proper headings, formatting, and natural keyword integration.`;
      
      const draftContent = await claude.getChatCompletion(draftPrompt, `You write unique, high-quality content that provides genuine value and avoids duplicate content penalties. Each article must be substantially different from others.`);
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
      
      // Generate image suggestions if available
      let contentWithImages = draftContent;
      if (brief.image_keywords && brief.image_keywords.length > 0) {
        try {
          console.log('🖼️  Searching for relevant images...');
          const imageSuggestions = await imageService.searchImages(brief.image_keywords, 3);
          
          if (imageSuggestions && imageSuggestions.length > 0) {
            const imageSection = imageService.generateImageSuggestionsMarkdown(imageSuggestions);
            contentWithImages = draftContent + imageSection;
            console.log(`✅ Added ${imageSuggestions.length} image suggestions to content`);
            stats.apiCallsMade++; // Count the Envato API call
          } else {
            console.log('⚠️  No image suggestions available');
          }
        } catch (imageError) {
          console.error(`⚠️  Image search failed: ${imageError.message}`);
          console.log('📝 Continuing without image suggestions');
          // Don't fail the entire process for image issues
        }
      } else {
        console.log('📝 No image keywords provided, skipping image suggestions');
      }
      
      // Convert Markdown to HTML for WordPress
      console.log('🎨 Converting Markdown to HTML...');
      let htmlContent;
      try {
        // Configure marked for better formatting
        marked.setOptions({
          breaks: true, // Convert line breaks to <br>
          gfm: true, // GitHub flavored markdown
          headerIds: true, // Add IDs to headings for SEO
          mangle: false // Don't mangle autolink email addresses
        });
        
        htmlContent = marked(contentWithImages);
        
        // Add some basic styling classes for WordPress
        htmlContent = htmlContent
          .replace(/<h2/g, '<h2 class="wp-block-heading"')
          .replace(/<h3/g, '<h3 class="wp-block-heading"')
          .replace(/<blockquote/g, '<blockquote class="wp-block-quote"')
          .replace(/<ul/g, '<ul class="wp-block-list"')
          .replace(/<ol/g, '<ol class="wp-block-list"');
          
        console.log(`✅ Converted ${contentWithImages.length} chars of Markdown to ${htmlContent.length} chars of HTML`);
        
      } catch (markdownError) {
        console.error(`⚠️  Markdown conversion failed: ${markdownError.message}`);
        console.log('📝 Using raw content as fallback');
        htmlContent = contentWithImages.replace(/\n/g, '<br>'); // Basic line break conversion
      }
      
      // Attempt WordPress creation with error recovery
      console.log('📤 Publishing to WordPress...');
      const wordpressUrl = await wordpress.createDraftPost({
        title: brief.title,
        content: htmlContent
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
  console.log(`🎨 Content types used: ${[...new Set(usedContentTypes)].join(', ')}`);
  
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
