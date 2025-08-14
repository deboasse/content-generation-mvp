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
  gsc: {
    dataPath: './data',
    useGSCData: process.env.USE_GSC_DATA === 'true' || false
  },
  envato: {
    token: process.env.ENVATO_TOKEN
  },
  testMode: process.env.TEST_MODE === 'true' || false,
  seedKeywords: [
    "retaining walls Norwell",
    "paver patios Scituate",
    "landscape design Hull, MA",
  ]
};

module.exports = config;