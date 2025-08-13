const Anthropic = require('@anthropic-ai/sdk');
const config = require('../config');

const anthropic = new Anthropic({
  apiKey: config.claude.apiKey,
});

async function getChatCompletion(prompt, systemMessage = '') {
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
    console.error('Error getting Claude completion:', error.message);
    return '';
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