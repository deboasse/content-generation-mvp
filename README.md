# Content Generation MVP

An automated content generation pipeline that creates SEO-focused blog posts and publishes them as WordPress drafts.

## Overview

This tool takes seed keywords, expands them using search data, clusters related terms into topics, and generates high-quality draft articles using Claude AI. The generated content is automatically created as draft posts in your WordPress site for review.

## Features

- **Data-Driven Keywords**: Uses Google Search Console data to find "low-hanging fruit" opportunities
- **Geographical Filtering**: Automatically filters out irrelevant locations (Plymouth, MN vs Plymouth, MA)
- **Keyword Expansion**: Uses SerpAPI to gather related keywords and "People Also Ask" questions  
- **Smart Clustering**: Groups related keywords into meaningful topics using similarity algorithms
- **AI Content Generation**: Creates structured content briefs and full articles using Claude AI
- **WordPress Integration**: Automatically publishes drafts to your WordPress site via REST API
- **Cost Protection**: Multiple safeguards prevent unexpected AI credit usage
- **Configurable Filtering**: Customize opportunity detection with business logic filters
- **Command-Line Interface**: Simple execution with `npm start`

## Architecture

```
src/
├── config/
│   ├── index.js              # Main configuration and seed keywords
│   └── opportunity-filters.js # GSC filtering business logic
├── services/
│   ├── serp.js              # SerpAPI integration
│   ├── claude.js            # Claude AI service
│   ├── wordpress.js         # WordPress REST API client
│   └── gsc.js               # Google Search Console CSV parser
└── orchestrators/
    └── clusterKeywords.js   # Keyword clustering logic
data/
└── README.md               # Instructions for GSC data exports
```

## Prerequisites

- Node.js (v14 or higher)
- WordPress site with REST API enabled
- API keys for:
  - Claude AI (Anthropic)
  - SerpAPI
  - WordPress Application Password

## Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd content-generation-mvp
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```

4. **Edit `.env` with your API credentials**
   ```
   CLAUDE_API_KEY=your_claude_api_key_here
   SERPAPI_API_KEY=your_serpapi_key_here
   WP_BASE_URL=https://yoursite.com/wp-json
   WP_USERNAME=your_wp_username
   WP_APP_PASSWORD=your_wp_app_password
   USE_GSC_DATA=false
   TEST_MODE=false
   ```

## WordPress Setup

### Creating an Application Password

1. Log into your WordPress admin panel
2. Go to **Users → Your Profile**
3. Scroll down to **"Application Passwords"**
4. Enter a name (e.g., "Content Generator")
5. Click **"Add New Application Password"**
6. Copy the generated password to your `.env` file

### Required WordPress Permissions

Your WordPress user must have the `edit_posts` capability to create draft posts via the REST API.

## Google Search Console Setup (Optional but Recommended)

### Option 1: Use GSC Data (Data-Driven Approach)

1. **Export your GSC data:**
   - Go to Google Search Console → Performance
   - Set date range to "Last 3 months"  
   - Click on "Queries" tab
   - Export as CSV and save as `data/gsc-queries.csv`

2. **Enable GSC mode in your `.env`:**
   ```
   USE_GSC_DATA=true
   ```

3. **Configure opportunity filters in `src/config/opportunity-filters.js`:**
   - Adjust thresholds for impressions, position, CTR
   - Add your brand terms to exclude list
   - **Configure your service area** - Update `allowedLocations` with your towns
   - **Block other states** - Add problematic locations to `blockedLocations`
   - Customize business logic with detailed comments

### Option 2: Use Hardcoded Seeds (Original Approach)

Edit the seed keywords in `src/config/index.js`:

```javascript
seedKeywords: [
  "retaining walls plymouth", 
  "paver patios duxbury",
  "landscape design south shore",
  // Add your keywords here
]
```

## Geographical Filtering Setup

### Problem Solved
When searching for "retaining walls Plymouth", you might get results for:
- ❌ Plymouth, Minnesota  
- ❌ Plymouth, Michigan
- ✅ Plymouth, Massachusetts (your service area)

### How It Works

**Automatic Filtering at Multiple Levels:**

1. **SerpAPI Results**: Biased to Massachusetts location + filtered keywords
2. **GSC Data**: Geographic relevance check during opportunity filtering  
3. **Smart Logic**: 
   - ✅ Allows: "retaining walls Plymouth" (known service town)
   - ✅ Allows: "retaining walls Newton MA" (unknown town + MA qualifier)
   - ❌ Blocks: "retaining walls Plymouth MN" (blocked state)
   - ❌ Blocks: "retaining walls Detroit" (unknown town, no MA qualifier)

### Configuration

**Edit `src/config/opportunity-filters.js`:**

```javascript
allowedLocations: [
  // Add your service towns (without "MA")
  'plymouth', 'duxbury', 'kingston', // etc.
],

blockedLocations: [
  // Block other states/cities that show up in searches
  'minnesota', 'mn', 'michigan', 'mi', // etc.
],

requireQualifiers: ['ma', 'massachusetts', 'mass']
```

**Debug Mode**: Set `debugMode: true` to see filtering decisions in console.

### AI Model Settings

The system uses Claude 3 Haiku for content generation. You can modify the model in `src/services/claude.js` if needed.

## Usage

Run the content generation pipeline:

```bash
npm start
```

### Test Mode

For testing or budget control, enable test mode to generate only 3 articles:

1. **Set in `.env`:**
   ```
   TEST_MODE=true
   ```

2. **Run normally:**
   ```bash
   npm start
   ```

This is perfect for:
- Testing your configuration
- Validating content quality  
- Controlling AI costs during development

### What Happens

1. **Keyword Collection**: Processes each seed keyword through SerpAPI
2. **Data Gathering**: Collects "People Also Ask" questions and related searches
3. **Clustering**: Groups all keywords into thematic clusters
4. **Content Brief Generation**: Creates structured outlines for each cluster
5. **Article Writing**: Generates 1200-word articles based on briefs
6. **WordPress Publishing**: Creates draft posts with direct admin links

### Output

The script outputs:
- Progress updates for each step
- WordPress admin URLs for created drafts
- Error messages if API calls fail

Example output:
```
Processing seed keyword: retaining walls plymouth
Collected 47 total keywords
Created 5 topic clusters

Processing cluster: Retaining Wall Installation Costs
✅ Draft created: https://yoursite.com/wp-admin/post.php?post=123&action=edit
```

## API Dependencies

### Claude AI
- **Purpose**: Content brief and article generation
- **Model**: claude-3-haiku-20240307
- **Rate Limits**: Varies by plan
- **Cost**: Pay-per-token

### SerpAPI
- **Purpose**: Keyword expansion via Google search data
- **Free Tier**: 100 searches/month
- **Paid Plans**: Starting at $50/month

### WordPress REST API
- **Endpoint**: `/wp/v2/posts`
- **Authentication**: Application Password (Basic Auth)
- **Permissions**: Requires `edit_posts` capability

## Error Handling

Common issues and solutions:

### WordPress 401 Unauthorized
- Verify Application Password is set up correctly
- Check username and password in `.env`
- Ensure user has proper permissions

### SerpAPI Quota Exceeded
- Check your SerpAPI dashboard for usage
- Upgrade plan or wait for quota reset

### Claude API Errors
- Verify API key is correct
- Check account credits/billing
- Review rate limits in Anthropic console

## Development

### Project Structure
- **Services**: External API integrations (Claude, SERP, WordPress)
- **Orchestrators**: Business logic and coordination
- **Config**: Environment variables and settings

### Extending the System

**Adding New Content Types**:
Modify the prompt templates in the main orchestrator (`index.js`)

**Different Clustering Algorithms**:
Update `src/orchestrators/clusterKeywords.js`

**Additional APIs**:
Create new service modules in `src/services/`

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make changes and test thoroughly
4. Submit a pull request

## License

MIT License - see LICENSE file for details

## Support

For issues and questions:
1. Check the error handling section above
2. Review API documentation for external services
3. Create an issue in the repository

---

**Note**: This is an MVP focused on the core content generation pipeline. Additional features like content scheduling, SEO optimization, and advanced clustering can be added in future iterations.