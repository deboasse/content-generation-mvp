require('dotenv').config();

const config = {
  claude: {
    apiKey: process.env.CLAUDE_API_KEY
  },
  serpApi: {
    apiKey: process.env.SERPAPI_API_KEY
  },
  wordpress: {
    baseUrl: process.env.WP_BASE_URL,
    username: process.env.WP_USERNAME,
    appPassword: process.env.WP_APP_PASSWORD
  },
  seedKeywords: [
    "retaining walls plymouth",
    "paver patios duxbury",
    "landscape design south shore",
    "outdoor lighting installation",
    "pool deck construction"
  ]
};

module.exports = config;