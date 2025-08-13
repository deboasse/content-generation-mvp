const config = require('./src/config');
const serp = require('./src/services/serp');
const claude = require('./src/services/claude');
const wordpress = require('./src/services/wordpress');
const { groupKeywords } = require('./src/orchestrators/clusterKeywords');

async function run() {
  console.log('Starting content generation pipeline...');
  
  const allKeywords = [];
  
  for (const seedKeyword of config.seedKeywords) {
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
  
  console.log(`Collected ${allKeywords.length} total keywords`);
  
  const clusters = await groupKeywords(allKeywords);
  console.log(`Created ${clusters.length} topic clusters`);
  
  for (const cluster of clusters) {
    console.log(`\nProcessing cluster: ${cluster.label}`);
    
    const briefPrompt = `You are an SEO expert. Create a content brief for a blog post about '${cluster.label}'. 
    Include a catchy title, a 3-level H2/H3 outline, and a list of 5-7 related keywords to include. 
    Return ONLY JSON format with keys: title, outline, keywords.`;
    
    const briefResponse = await claude.getChatCompletion(briefPrompt, 'You create structured content briefs in JSON format.');
    
    let brief;
    try {
      brief = JSON.parse(briefResponse);
    } catch (error) {
      console.error('Failed to parse brief JSON, skipping cluster');
      continue;
    }
    
    const draftPrompt = `You are a helpful content writer. Write a 1200-word blog post based on the following brief: ${JSON.stringify(brief)}`;
    
    const draftContent = await claude.getChatCompletion(draftPrompt, 'You write engaging, SEO-optimized blog content.');
    
    const wordpressUrl = await wordpress.createDraftPost({
      title: brief.title,
      content: draftContent
    });
    
    if (wordpressUrl) {
      console.log(`✅ Draft created: ${wordpressUrl}`);
    } else {
      console.log('❌ Failed to create WordPress draft');
    }
  }
  
  console.log('\nContent generation pipeline completed!');
}

run().catch(console.error);
