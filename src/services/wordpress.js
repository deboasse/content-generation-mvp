const axios = require('axios');
const config = require('../config');

async function createDraftPost({ title, content }) {
  try {
    const auth = Buffer.from(`${config.wordpress.username}:${config.wordpress.appPassword}`).toString('base64');
    
    const response = await axios.post(`${config.wordpress.baseUrl}/wp/v2/posts`, {
      title: title,
      content: content,
      status: 'draft'
    }, {
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/json'
      }
    });

    const postUrl = `${config.wordpress.baseUrl.replace('/wp-json', '')}/wp-admin/post.php?post=${response.data.id}&action=edit`;
    return postUrl;
  } catch (error) {
    console.error('Error creating WordPress draft:', error.message);
    return null;
  }
}

module.exports = {
  createDraftPost
};