const axios = require('axios');
const config = require('../config');

async function createDraftPost({ title, content }) {
  try {
    const auth = Buffer.from(`${config.wordpress.username}:${config.wordpress.appPassword}`).toString('base64');
    
    // Log content stats for debugging
    const isHtml = content.includes('<h2>') || content.includes('<h3>') || content.includes('<p>');
    console.log(`📊 Content format: ${isHtml ? 'HTML' : 'Plain text'} (${content.length} chars)`);
    
    const response = await axios.post(`${config.wordpress.baseUrl}/wp/v2/posts`, {
      title: title,
      content: content,
      status: 'draft',
      // Ensure content is treated as HTML
      format: 'standard'
    }, {
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/json'
      }
    });

    console.log(`✅ WordPress post created: ID ${response.data.id}`);
    const postUrl = `${config.wordpress.baseUrl.replace('/wp-json', '')}/wp-admin/post.php?post=${response.data.id}&action=edit`;
    return postUrl;
  } catch (error) {
    console.error('❌ Error creating WordPress draft:', error.message);
    if (error.response) {
      console.error(`Status: ${error.response.status}`);
      console.error(`Response: ${JSON.stringify(error.response.data, null, 2)}`);
    }
    return null;
  }
}

module.exports = {
  createDraftPost
};