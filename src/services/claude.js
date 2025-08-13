const Anthropic = require('@anthropic-ai/sdk');
const config = require('../config');

const anthropic = new Anthropic({
  apiKey: config.claude.apiKey,
});

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function getChatCompletion(prompt, systemMessage = '', retries = 3) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const response = await anthropic.messages.create({
        model: 'claude-3-haiku-20240307',
        max_tokens: 4000,
        system: systemMessage,
        messages: [{
          role: 'user',
          content: prompt
        }]
      });

      return response.content[0].text;
    } catch (error) {
      console.error(`Claude API attempt ${attempt}/${retries} failed:`, error.message);
      
      if (attempt === retries) {
        console.error('❌ All Claude API retries exhausted. Stopping to prevent credit waste.');
        throw new Error(`Claude API failed after ${retries} attempts: ${error.message}`);
      }
      
      // Exponential backoff: 2s, 4s, 8s
      const delay = Math.pow(2, attempt) * 1000;
      console.log(`⏳ Retrying in ${delay/1000}s...`);
      await sleep(delay);
    }
  }
}

async function generateTopicLabels(keywords) {
  const prompt = `Summarize these keywords into a 5-word topic label: ${keywords.join(', ')}`;
  return await getChatCompletion(prompt, 'You are an SEO expert who creates concise topic labels.');
}

module.exports = {
  getChatCompletion,
  generateTopicLabels
};