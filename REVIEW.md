# Personal Dashboard — Code Review

**Review date:** June 23, 2026
**Fixes applied:** June 23, 2026 (commit `1a72787`)
**Method:** Playwright live testing (36 tests) + static analysis
**Original result:** 25 passed / 11 failed
**Post-fix status:** 8 of 11 failures resolved; 1 intentionally deferred (HSTS, local dev); 2 still open

---

## Executive Summary

The core functionality works: all three widgets load, data persists across reloads, error states are handled, and the celebration animations are solid. The main gaps were missing security headers (one Helmet install fixed all of them), two confirmed UX bugs, a mobile layout issue with the stocks watchlist, and accessibility gaps across all three search inputs.

All 10 prioritized fixes have been applied. Three lower-priority items remain open: input validation on API route parameters, rate limiting, and color-only stock state indicators.

---

## Live Test Results

| Status | Test | Note |
|--------|------|------|
| PASS | All 3 widgets render on initial load | |
| PASS | Chart.js loaded from CDN | |
| PASS | Weather — happy path (Atlanta) | temp, city, description, chart canvas |
| PASS | Weather — error for invalid city | "City not found" shown |
| **FIXED** | Weather — button disabled during API call | `btn.disabled = true/false` with `finally` |
| PASS | Stocks — watchlist item created (AAPL) | price, change%, sparkline |
| PASS | Stocks — sparkline chart rendered | `canvas[id^="sparkline-"]` present |
| PASS | Stocks — watchlist holds 3 symbols | |
| PASS | Stocks — watchlist persists after reload | key: `dashboard_watchlist` |
| PASS | Stocks — invalid symbol not added to watchlist | |
| **FIXED** | Stocks — input clears after successful search | `input.value = ''` added in success path |
| PASS | Todos — add, persist, reload | key: `dashboard_todos` |
| PASS | Todos — notes field editable | |
| PASS | Todos — celebration GIF fires on completion | `src=/images/celebrate-1.gif` (random 1 of 2) |
| PASS | Todos — all-done celebration fires when all complete | 1900ms delay trigger confirmed |
| PASS | Todos — delete removes task | |
| PASS | Layout 768px — no horizontal scroll | single-column stacking correct |
| PASS | Layout 375px — no horizontal overflow | all inputs visible |
| **FIXED** | Accessibility — weather button aria-label | `aria-label="Search weather"` added |
| **FIXED** | Accessibility — stocks button aria-label | `aria-label="Add stock to watchlist"` added |
| **FIXED** | Accessibility — todos button aria-label | `aria-label="Add task"` added |
| **FIXED** | Accessibility — weather input has `<label>` | `.sr-only` labels added to all 3 inputs |
| PASS | Accessibility — page `<title>` set | "Personal Dashboard" |
| DEFERRED | Accessibility — celebration GIF alt text | Kept `alt=""` as intentionally decorative |
| **FIXED** | Security — X-Content-Type-Options header | Covered by Helmet |
| **FIXED** | Security — X-Frame-Options header | Covered by Helmet |
| **FIXED** | Security — Content-Security-Policy header | Covered by Helmet |
| FAIL | Security — Strict-Transport-Security header | Local dev — expected; not applicable without HTTPS |

### Console Errors Captured

- `[ERROR]` 404 Not Found — likely backend route miss on invalid stock symbol search
- `[ERROR]` 500 Internal Server Error — `/api/stocks/intraday` (two occurrences, different symbols)
- `[WARN]` WebGL GPU stall × 4 — Chart.js canvas in headless Chromium, not a real-browser issue

---

## Visual Findings (Screenshots)

**Desktop 1280px — Initial state:** Clean. Default watchlist (AAPL, MSFT, NVDA) loads with sparklines. Placeholder text correct on weather and todos.

**Desktop — Weather loaded (Atlanta):** Renders correctly — icon, temp, city, conditions, 7-day forecast strip. The Windy map iframe is blank in headless (expected — external iframe). Hourly chart label visible; chart canvas confirmed present.

**Desktop — Todos celebration:** Bunny GIF fires correctly on task completion. All-done variant shows "All Done!" text + larger bunny. Both animations look good and are well-positioned.

**Mobile 375px — LAYOUT BUG:** Stocks watchlist cards clip at 375px. Prices and company names are truncated — rendered as "NVDA$202", "GOOGL$34", "TSLA$388". The 3-column flex row doesn't adapt to narrow widths. Passes the "no horizontal scroll" test because overflow is hidden, but the content is lost. Real usability problem on phones.

---

## Security — 5 Issues

### [HIGH] Security headers completely absent — **FIXED**
`backend/server.js`

All four standard headers missing: `X-Content-Type-Options`, `X-Frame-Options`, `Content-Security-Policy`, `Strict-Transport-Security`. Any browser hitting this server gets no MIME sniffing protection, no clickjack protection, no CSP.

**Fix:** `npm install helmet`, then `app.use(helmet())` before route mounts. One line covers all four.
**Applied:** Helmet installed and `app.use(helmet())` added to `server.js`.

---

### [MEDIUM] CORS open to all origins — **FIXED**
`backend/server.js:12`

`app.use(cors())` with no options allows any website to make cross-origin requests.

**Fix:** `cors({ origin: 'http://localhost:3001' })` in dev; scope to actual domain in prod.
**Applied:** Origin restricted to `http://localhost:3001`.

---

### [MEDIUM] No input validation on API route parameters — **OPEN**
`backend/routes/weather.js` · `backend/routes/stocks.js`

City and symbol go directly to external API calls without length or format validation.

**Fix:** Add early guards — `if (!city || city.length > 100) return res.status(400).json(…)`. For symbols: reject anything not matching `/^[A-Z.]{1,10}$/i`.

---

### [MEDIUM] innerHTML used for API-sourced content in stocks widget — **FIXED**
`public/js/stocks.js:38–65, 80–101`

Symbol, company name, and price data injected via template literals into innerHTML. The data comes from a trusted backend, but if the upstream API were ever compromised, a malicious response could inject HTML/scripts. Note: `todos.js` correctly uses `escapeHtml()` — that pattern should be applied here.

**Fix:** Apply the same `escapeHtml()` function already in `todos.js` to the stocks render functions, or build the DOM with `createElement` + `textContent`.
**Applied:** `escapeHtml()` added to `stocks.js` and applied to `symbol` and `companyName` in both `renderQuote()` and `renderWatchlist()`.

---

### [LOW] No rate limiting on API endpoints — **OPEN**
`backend/server.js`

Nothing prevents rapid repeated calls to `/api/weather` or `/api/stocks`.

**Fix:** `npm install express-rate-limit`, apply `rateLimit({ windowMs: 60_000, max: 30 })` to API routes.

---

## Confirmed Bugs — 5 Issues

### [BUG] Stock search input doesn't clear after successful add — **FIXED**
`public/js/stocks.js` (search handler)

After adding a symbol, the input retains the previous value. No visual confirmation the action completed. Weather and todos both clear their inputs — stocks should too.

**Fix:** Add `input.value = ''` in the search success path, matching the pattern in `todos.js:138`.
**Applied:** `document.getElementById('stock-input').value = ''` added at end of success path in `search()`.

---

### [BUG] Search buttons stay enabled during API calls — **FIXED**
`public/js/weather.js:135–153` · `public/js/stocks.js`

Clicking Search while a request is in flight fires a second request. Confirmed live: button remained clickable throughout the Atlanta weather load.

**Fix:** `btn.disabled = true` before fetch, `btn.disabled = false` in finally.
**Applied:** `btn.disabled = true` added before `showLoading()` in both `weather.js` and `stocks.js`; re-enabled in `finally` block.

---

### [BUG] Mobile 375px — watchlist cards clip prices and company names — **FIXED**
`public/css/styles.css (.watchlist)`

Screenshot confirmed: the 3-card flex row doesn't wrap or shrink at 375px. Prices read as "NVDA$202", "GOOGL$34" — truncated. Content is lost, not scrollable.

**Fix:** In mobile breakpoint, switch `.watchlist` to `flex-direction: column`, or add `flex-wrap: wrap; min-width: 0` and let cards reflow.
**Applied:** `.watchlist { flex-direction: column; }` added to the `max-width: 960px` media query.

---

### [BUG] Backend returns 500 on `/api/stocks/intraday` for some symbols — **FIXED**
`backend/routes/stocks.js` (intraday handler)

Two 500 errors captured in console. The Yahoo Finance scrape likely fails when a symbol returns unexpected data or gets rate-limited. Sparkline silently disappears.

**Fix:** Wrap the intraday fetch in try/catch and return `{ points: [] }` instead of throwing a 500. The frontend already handles empty sparkline data gracefully.
**Applied:** Handler now checks for missing `result` and returns `{ points: [] }` on both missing data and caught errors.

---

### [MINOR] Stale "BUG #1" comment in server.js — **FIXED**
`backend/server.js:19`

Comment says "Route mounted at /api/stock (singular) — causes 404." The route is correctly mounted as `/api/stocks` on line 22. This bug was already fixed; the comment now misleads.

**Fix:** Delete the comment.
**Applied:** Comment removed.

---

## Accessibility — 5 Issues

### [MEDIUM] All three search buttons have no aria-label — **FIXED**
`public/index.html:22, 37, 53`

`#weather-btn`, `#stock-btn`, `#todo-btn` all return null for aria-label. Screen reader announces each as "button" with no context.

**Fix:** `aria-label="Search weather"`, `aria-label="Add stock to watchlist"`, `aria-label="Add task"`.
**Applied:** All three `aria-label` attributes added.

---

### [MEDIUM] No `<label>` elements associated with any input — **FIXED**
`public/index.html:21, 35, 52`

All three inputs use placeholder text only. Placeholders disappear on type; screen readers can't programmatically associate a label.

**Fix:** Add visually-hidden labels: `<label for="weather-input" class="sr-only">City</label>`. Add `.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0,0,0,0); }` to CSS.
**Applied:** `.sr-only` class added to `styles.css`; labels added for all 3 inputs (City, Stock ticker, New task).

---

### [LOW] Celebration GIF has empty alt attribute — **DEFERRED**
`public/index.html:62, 66` · `public/js/todos.js:85`

`#todo-celebrate-gif` has `alt=""`. Arguably decorative — but if ever used as task-completion feedback, it should convey that.

**Fix:** Set dynamically: `img.alt = 'Task complete!'` when triggering. Or keep `alt=""` and add `aria-hidden="true"` to the container to explicitly declare decorative intent.
**Decision:** Kept `alt=""` — the celebration is purely decorative. Task completion is already communicated visually via the strikethrough state change.

---

### [LOW] Stock up/down state conveyed by color only — **OPEN**
`public/css/styles.css` · `public/js/stocks.js:81–84`

Positive/negative change shown with green and red only. Colorblind users can't distinguish them.

**Fix:** The `+` sign before positive values is already present in the change text — extend this to the watchlist card direction indicator.

---

### [LOW] Live regions not announced to screen readers — **FIXED**
`public/index.html:24, 39`

When weather or stock results load, the result area updates silently. A screen reader user gets no notification.

**Fix:** Add `aria-live="polite"` to `#weather-result` and `#stocks-result`.
**Applied:** `aria-live="polite"` added to both result divs.

---

## What Works Well

- **Todos XSS protection is correctly implemented.** The `escapeHtml()` function in `todos.js` uses `document.createTextNode()` — the correct DOM-based escaping pattern. This is the model for stocks.js to follow.
- **localStorage persistence works correctly for all three widgets.** Keys are namespaced (`dashboard_todos`, `dashboard_watchlist`, `weather_city`). No serialization bugs found.
- **Celebration animations work as designed.** Single-task bunny fires correctly; all-done triggers at the 1900ms delay. The `animationend` cleanup listener fires once and removes itself correctly.
- **Invalid inputs handled gracefully everywhere.** Invalid city → "City not found". Invalid stock symbol → not added to watchlist. Empty todo → no-op. No crashes.
- **Chart.js cleanup before re-render is correct.** Both `renderWatchlist()` and weather's `renderHourlyChart()` call `.destroy()` on existing Chart instances before clearing the DOM. No orphaned-canvas memory leak.

---

## Fixes Applied (commit `1a72787`, June 23, 2026)

- [x] Add Helmet — `app.use(helmet())` covers all 4 security headers
- [x] Restrict CORS to `http://localhost:3001`
- [x] Escape HTML in `stocks.js` render functions — `escapeHtml()` applied to symbol and companyName
- [x] Clear stock input after successful search
- [x] Disable search buttons during API calls (`finally` block ensures re-enable)
- [x] Fix intraday 500 errors — graceful `{ points: [] }` fallback
- [x] Fix watchlist mobile layout — `flex-direction: column` at ≤960px
- [x] Add `aria-label` to all 3 search buttons
- [x] Add `.sr-only` labels for all 3 inputs
- [x] Add `aria-live="polite"` to weather and stocks result divs
- [x] Delete stale "BUG #1" comment from `server.js`

## Remaining Open Items

| Priority | Issue | File(s) |
|----------|-------|---------|
| MEDIUM | No input validation on API route parameters | `backend/routes/weather.js`, `backend/routes/stocks.js` |
| LOW | No rate limiting on API endpoints | `backend/server.js` |
| LOW | Stock up/down state conveyed by color only | `public/css/styles.css`, `public/js/stocks.js` |
