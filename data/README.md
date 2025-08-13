# GSC Data Directory

This directory is where you place your Google Search Console CSV exports.

## How to Export GSC Data

1. **Go to Google Search Console**: https://search.google.com/search-console
2. **Select your property** (your website)
3. **Navigate to Performance** in the left sidebar
4. **Configure the report:**
   - Date range: Last 3 months (or 90 days)
   - Click on "Queries" tab
   - Add these metrics: Clicks, Impressions, CTR, Position
5. **Export the data:**
   - Click the "Export" button (download icon) 
   - Choose "Download CSV"
   - Save as `gsc-queries.csv` in this directory

## Expected CSV Format

The CSV should have these columns:
- `Query` - The search term
- `Clicks` - Number of clicks
- `Impressions` - Number of times shown in search results  
- `CTR` - Click-through rate (as percentage or decimal)
- `Position` - Average ranking position

## File Naming

- **Primary export**: `gsc-queries.csv`
- **Backup/historical**: `gsc-queries-YYYY-MM-DD.csv`

The system will automatically use the most recent `gsc-queries*.csv` file it finds.

## Sample Data Structure

```csv
Query,Clicks,Impressions,CTR,Position
"retaining walls cost",15,245,6.12%,8.2
"paver patio installation",8,156,5.13%,12.4
"landscape design ideas",22,189,11.64%,6.1
```

## Privacy Note

GSC data files are automatically excluded from git commits via `.gitignore` to protect your analytics data.