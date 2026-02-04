# FragAlert 🧴

Track fragrance prices from r/fragranceswap with automatic scraping and a clean dashboard interface.

![React](https://img.shields.io/badge/React-19-blue) ![Express](https://img.shields.io/badge/Express-5-green) ![SQLite](https://img.shields.io/badge/SQLite-3-lightblue)

## Features

- 📋 **Dashboard** — View all tracked fragrances at a glance with best prices
- 🔍 **Smart Search** — Fuzzy autocomplete from 600+ popular fragrances
- 🏷️ **Tags** — Organize fragrances with color-coded tags
- 🔄 **Auto-Scraping** — Automatically scrapes new posts every 3 hours
- 💰 **Price Tracking** — Extracts prices per mL, volume options, and shipping
- 🔗 **Direct Links** — Click through to original Reddit posts

## Prerequisites

- **Node.js** 18+ (check with `node --version`)
- npm (comes with Node.js)

## Installation

```bash
# Clone the repository
git clone https://github.com/your-username/frag_alert.git
cd frag_alert

# Install dependencies
npm install
```

## Usage

You need to run both the frontend and backend servers:

### Development

```bash
# Terminal 1 - Start the React dev server
npm run dev

# Terminal 2 - Start the Express backend
npm run server
```

- **Frontend**: http://localhost:5173
- **Backend**: http://localhost:3001

### Production Build

```bash
# Build the frontend
npm run build

# Start the server (serves API only)
npm start
```

## How It Works

1. **Add Fragrances** — Search and add fragrances you want to track
2. **Scrape Prices** — Click "Scrape Now" or wait for auto-scrape
3. **View Deals** — See the best price per mL for each fragrance
4. **Browse Listings** — Click a fragrance to see all available listings

## Background Scraping (macOS)

To run the scraper automatically in the background using launchd:

```bash
# Copy and customize the plist template
cp com.fragalert.scraper.plist.example com.fragalert.scraper.plist

# Edit with your paths
nano com.fragalert.scraper.plist

# Create logs directory
mkdir -p logs

# Load the scraper (runs every 3 hours)
launchctl load com.fragalert.scraper.plist

# To stop background scraping
launchctl unload com.fragalert.scraper.plist
```

## Configuration

Environment variables (optional):

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3001` | Backend server port |
| `SCRAPE_INTERVAL_HOURS` | `3` | Hours between automatic scrapes |

## Tech Stack

- **Frontend**: React 19, Vite, Fuse.js (fuzzy search)
- **Backend**: Express 5, better-sqlite3, node-cron
- **Data**: SQLite database, Reddit JSON API

## Project Structure

```
├── src/                  # React frontend
│   ├── components/       # React components
│   ├── fragranceDatabase.js  # Autocomplete database
│   └── App.jsx           # Main app
├── server/               # Express backend
│   ├── index.js          # Server entry point
│   ├── api.js            # API routes
│   ├── db.js             # Database operations
│   ├── scraper.js        # Reddit scraper
│   ├── matcher.js        # Fuzzy matching
│   └── scheduler.js      # Cron scheduler
└── database.sqlite       # SQLite database (gitignored)
```

## License

MIT
