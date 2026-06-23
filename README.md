# Personal Dashboard

A full-viewport personal dashboard built with vanilla HTML/CSS/JS + Node.js/Express. Displays live weather, stock data, and a persistent to-do list — all in a single dark-themed UI that scales to the browser viewport.

Originally seeded with 4 intentional bugs as a Claude Code training exercise. All bugs have been resolved, and the project has since been extended with visualizations, persistence, layout improvements, and animated celebrations on the to-do list.

---

## Features

### Weather
- Search any city to load current conditions and forecast
- Current snapshot: temperature, feels-like, humidity, wind speed, and condition icon
- 7-day forecast strip with daily high/low and condition icons
- 24-hour temperature chart (Chart.js line chart with gradient fill)
- Embedded Windy weather map (cloud overlay) for the searched location
- Last searched city persists in `localStorage` and auto-loads on next visit

### Stocks
- Search any ticker symbol (e.g. AAPL, NVDA, SPY) for a full quote
- Quote widget shows: price, day change, high/low, and previous close
- Watchlist of 3 configurable stocks displayed as horizontal cards
- Each watchlist card shows a live intraday sparkline (5-minute intervals via Yahoo Finance)
- Sparkline color is green when up, red when down on the day
- Watchlist symbols persist to `localStorage`; 3 default symbols on first load: AAPL, MSFT, NVDA

### To-Do List
- Add, check off, and delete tasks
- Each task has an optional notes field (2-line textarea, persists on blur)
- All tasks and notes persist across page reloads via `localStorage`
- Animated celebration GIF slides up from the bottom of the panel when a task is checked off (randomly selects 1 of 2 bunnies)
- When all tasks are completed, a second larger "All Done!" animation plays after the single-item celebration

### Layout
- Full-viewport scaling — no page scroll at 1000px+ viewport height
- 2-column grid: weather + stocks stacked left, to-do list full-height right sidebar
- Rotated 40px title bars for all three sections
- Header title and date align with dashboard card edges
- Max-width: 1600px; responsive single-column layout below 960px

---

## Setup

### 1. Get API Keys

| Service | URL | Notes |
|---------|-----|-------|
| Open-Meteo | https://open-meteo.com | No key required |
| Yahoo Finance | (unofficial) | No key required — proxied through backend |
| Finimpulse | https://finimpulse.com | Free signup; token starts with `live_` |

Only Finimpulse requires a signup.

### 2. Configure Environment

```bash
cd backend
cp .env.example .env
```

Edit `.env` and add your Finimpulse token:

```
FINNHUB_API_KEY=live_your_token_here
PORT=3001
```

> The env variable is named `FINNHUB_API_KEY` for historical reasons but holds the Finimpulse token.

### 3. Install and Run

```bash
cd backend
npm install
npm run dev
```

Open **http://localhost:3001** in a browser.

---

## Project Structure

```
Personal Dashboard/
├── backend/
│   ├── server.js               # Express entry point; serves static files + API routes
│   ├── routes/
│   │   ├── weather.js          # Geocodes city → fetches current + 7-day + 24h from Open-Meteo
│   │   └── stocks.js           # Finimpulse quote proxy + Yahoo Finance intraday proxy
│   ├── nodemon.json            # 1500ms restart delay (prevents Windows EADDRINUSE on reload)
│   ├── .env                    # API keys — not committed
│   ├── .env.example            # Key template
│   └── package.json
├── public/
│   ├── index.html              # Dashboard markup
│   ├── css/
│   │   └── styles.css          # All styles — dark slate/indigo theme, VP-scaling layout
│   ├── images/
│   │   ├── celebrate-1.gif     # Celebration GIF — bunny with peach (single task completion)
│   │   ├── celebrate-2.gif     # Celebration GIF — cool thumbs-up bunny (single task completion)
│   │   └── celebrate-alldone.gif  # Celebration GIF — dance party bunny (all tasks complete)
│   └── js/
│       ├── app.js              # Entry — initializes all modules, sets date header
│       ├── weather.js          # Weather search, render, Chart.js hourly chart, Windy map
│       ├── stocks.js           # Quote search, watchlist, Yahoo Finance sparklines
│       └── todos.js            # To-do CRUD, notes field, localStorage persistence, celebration animations
└── README.md
```

---

## API Reference

### Finimpulse — Stock Quotes

- **Endpoint:** `POST https://api.finimpulse.com/v1/summary`
- **Auth:** `Authorization: Bearer <token>`
- **Body:** `{ "symbol": "AAPL" }`
- **Response:** Fields nested under `response.data.result`
- **Key fields:** `current_price`, `previous_close`, `day_high`, `day_low`
- **Note:** `change` and `changePercent` are derived — calculated as `current_price - previous_close`

**Backend route:** `GET /api/stocks/quote?symbol=AAPL`

### Yahoo Finance — Intraday Data (unofficial)

- **Endpoint:** `GET https://query1.finance.yahoo.com/v8/finance/chart/{SYMBOL}?interval=5m&range=1d`
- **Auth:** None — routed through backend to avoid browser CORS
- **Returns:** ~78 data points (5-minute intervals) for the current or most recent trading day
- **Note:** Returns last trading day's data when markets are closed

**Backend route:** `GET /api/stocks/intraday?symbol=AAPL`

### Open-Meteo — Weather

- **Geocoding:** `GET https://geocoding-api.open-meteo.com/v1/search?name={city}&count=1`
- **Forecast:** `GET https://api.open-meteo.com/v1/forecast?latitude=...&longitude=...&current=...&daily=...&hourly=...&temperature_unit=fahrenheit`
- **Auth:** None required
- **WMO codes** mapped to emoji + description strings in `routes/weather.js`

**Backend route:** `GET /api/weather/Atlanta`

---

## Bug Fix Log

### Code Review Sprint (resolved 2026-06-23)

Full Playwright review (36 tests) identified 10 issues across security, bugs, and accessibility. All 10 were resolved in commit `1a72787`.

| # | Category | File(s) | Issue | Fix |
|---|----------|---------|-------|-----|
| 1 | Security | `backend/server.js` | All 4 security headers missing | Installed Helmet; `app.use(helmet())` |
| 2 | Security | `backend/server.js` | CORS open to all origins | Restricted to `http://localhost:3001` |
| 3 | Security | `public/js/stocks.js` | Symbol and company name injected via innerHTML | Added `escapeHtml()` to both render functions |
| 4 | Bug | `public/js/stocks.js` | Stock input not cleared after successful search | Added `input.value = ''` in success path |
| 5 | Bug | `public/js/weather.js` · `stocks.js` | Search buttons stayed enabled during API calls | `btn.disabled = true/false` with `finally` block |
| 6 | Bug | `backend/routes/stocks.js` | Intraday route returned 500 on missing/bad data | Graceful fallback returns `{ points: [] }` |
| 7 | Bug | `public/css/styles.css` | Watchlist cards clipped at mobile widths | Added `flex-direction: column` at ≤960px breakpoint |
| 8 | Accessibility | `public/index.html` | All 3 search buttons had no `aria-label` | Added descriptive `aria-label` to each button |
| 9 | Accessibility | `public/index.html` · `styles.css` | No `<label>` elements for any input | Added `.sr-only` labels for all 3 inputs |
| 10 | Accessibility | `public/index.html` | Result areas not announced to screen readers | Added `aria-live="polite"` to weather and stocks result divs |

**Deferred (not yet addressed):**
- Input validation on `/api/weather` and `/api/stocks` route parameters
- Rate limiting on API endpoints
- Stock up/down state conveyed by color only (colorblind accessibility)

---

### Original Training Bugs (resolved 2026-06-05)

| # | Type | File | Bug | Fix |
|---|------|------|-----|-----|
| 1 | Integration | `backend/server.js` | Route mounted at `/api/stock`; frontend called `/api/stocks` (plural) | Changed mount path to `/api/stocks` |
| 2 | Async | `backend/routes/weather.js` | Missing `await` on `fetchWeatherData()` | Added `await` |
| 3 | Data mapping | `public/js/weather.js` | Frontend read `data.temp`; backend returned `data.temperature` | Changed to `data.temperature` |
| 4 | Serialization | `public/js/todos.js` | `localStorage.setItem` missing `JSON.stringify` — stored `[object Object]` | Wrapped in `JSON.stringify()` |

### Integration Issues Resolved During Setup

| Issue | Root Cause | Fix |
|-------|-----------|-----|
| Stocks 401 Invalid API key | Original implementation used Finnhub; account is with Finimpulse | Rewrote `routes/stocks.js` for Finimpulse `POST /v1/summary` with Bearer auth |
| Stocks `undefined` price | Finimpulse response is nested: `data.result.current_price`, not `data.current_price` | Updated route to read from `data.result` |
| "Unable to connect" (misleading error) | Frontend called `.toFixed()` on `undefined`, threw TypeError in catch block | Fixed by reading correct fields from `data.result` |
| EADDRINUSE on nodemon restart | Windows releases ports slower than nodemon restarts | Added `nodemon.json` with 1500ms delay + `server.on('error')` retry handler |
| `response.json()` missing `await` | Watchlist load silently failed; error escaped the inner try-catch | Added `await` and wrapped outer Promise.all in try-catch |

---

## Troubleshooting

**Stocks return "Failed to fetch stock data"**
- Check server log for `[stocks] Error:` — the status code is the clue
- 401 = invalid or missing token; verify at finimpulse.com
- After editing `.env`, always do a full restart — nodemon does not watch `.env` files

**Sparklines don't appear**
- Yahoo Finance's unofficial API occasionally returns empty data when markets are closed for extended periods
- The sparkline area will be blank but the price card still renders; this resolves on the next trading day

**Weather returns a 500 error**
- Usually means the geocoder couldn't find the city name
- Try a major city to confirm the integration works, then refine the search term

**EADDRINUSE on startup**
- Another node process is already using port 3001
- PowerShell: `Get-NetTCPConnection -LocalPort 3001 | Select OwningProcess` → `Stop-Process -Id <pid> -Force`

**Todos disappear on refresh**
- Check DevTools → Application → Local Storage for key `dashboard_todos`
- Value should be a JSON array string; if it reads `[object Object]` the `JSON.stringify` bug has re-appeared
