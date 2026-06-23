const StocksModule = (() => {
  const API_BASE = '/api/stocks';
  const STORAGE_KEY = 'dashboard_watchlist';
  const DEFAULT_SYMBOLS = ['AAPL', 'MSFT', 'NVDA'];
  const MAX_WATCHLIST = 3;

  let watchlist = [];
  const sparklineInstances = {};

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.appendChild(document.createTextNode(String(text)));
    return div.innerHTML;
  }

  function saveWatchlist() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(watchlist.map(s => s.symbol)));
  }

  function loadSavedSymbols() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? JSON.parse(stored) : DEFAULT_SYMBOLS;
    } catch {
      return DEFAULT_SYMBOLS;
    }
  }

  function showLoading() {
    document.getElementById('stocks-result').innerHTML =
      '<div class="loading-wrap"><div class="spinner"></div></div>';
  }

  function showError(message) {
    document.getElementById('stocks-result').innerHTML =
      `<p class="error-msg">${message}</p>`;
  }

  function renderQuote(data) {
    const isPositive = data.change >= 0;
    const changeClass = isPositive ? 'positive' : 'negative';
    const changeSign = isPositive ? '+' : '';

    document.getElementById('stocks-result').innerHTML = `
      <div class="stock-widget">
        <div class="stock-header">
          <span class="stock-symbol">${escapeHtml(data.symbol)}</span>
        </div>
        <div class="stock-company">${escapeHtml(data.companyName)}</div>
        <div class="stock-price-row">
          <span class="stock-price">$${data.price.toFixed(2)}</span>
          <span class="stock-change ${changeClass}">
            ${changeSign}${data.change} (${changeSign}${data.changePercent}%)
          </span>
        </div>
        <div class="stock-details">
          <div>
            <div class="stock-detail-label">High</div>
            <div class="stock-detail-value">$${data.high.toFixed(2)}</div>
          </div>
          <div>
            <div class="stock-detail-label">Low</div>
            <div class="stock-detail-value">$${data.low.toFixed(2)}</div>
          </div>
          <div>
            <div class="stock-detail-label">Prev Close</div>
            <div class="stock-detail-value">$${data.previousClose.toFixed(2)}</div>
          </div>
        </div>
      </div>
    `;
  }

  function renderWatchlist() {
    const container = document.getElementById('watchlist');

    // Destroy existing Chart.js instances before clearing DOM
    Object.values(sparklineInstances).forEach(c => c.destroy());
    Object.keys(sparklineInstances).forEach(k => delete sparklineInstances[k]);

    if (watchlist.length === 0) {
      container.innerHTML = '';
      return;
    }

    container.innerHTML = watchlist.filter(s => s.price != null).map(stock => {
      const isPositive = stock.change >= 0;
      const changeClass = isPositive ? 'positive' : 'negative';
      const changeSign = isPositive ? '+' : '';
      return `
        <div class="watchlist-item">
          <div class="watchlist-top">
            <div>
              <div class="watchlist-symbol">${escapeHtml(stock.symbol)}</div>
              <div class="watchlist-company">${escapeHtml(stock.companyName)}</div>
            </div>
            <div class="watchlist-right">
              <div class="watchlist-price">$${stock.price.toFixed(2)}</div>
              <div class="watchlist-change ${changeClass}">${changeSign}${stock.changePercent}%</div>
            </div>
          </div>
          <div class="watchlist-chart-wrap">
            <canvas id="sparkline-${stock.symbol}"></canvas>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderSparklines() {
    watchlist.filter(s => s.price != null && s.sparklinePoints?.length > 1).forEach(stock => {
      const canvas = document.getElementById(`sparkline-${stock.symbol}`);
      if (!canvas) return;

      const color = stock.change >= 0 ? '#4ade80' : '#f87171';
      const prices = stock.sparklinePoints.map(p => p.price);

      sparklineInstances[stock.symbol] = new Chart(canvas.getContext('2d'), {
        type: 'line',
        data: {
          labels: prices.map(() => ''),
          datasets: [{
            data: prices,
            borderColor: color,
            borderWidth: 1.5,
            backgroundColor: (context) => {
              const { ctx, chartArea } = context.chart;
              if (!chartArea) return color + '20';
              const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
              gradient.addColorStop(0, color + '50');
              gradient.addColorStop(1, color + '00');
              return gradient;
            },
            fill: true,
            tension: 0.3,
            pointRadius: 0,
            pointHitRadius: 0,
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: 400 },
          plugins: { legend: { display: false }, tooltip: { enabled: false } },
          scales: {
            x: { display: false },
            y: { display: false, grace: '5%' }
          },
          layout: { padding: { top: 2, bottom: 2, left: 0, right: 0 } }
        }
      });
    });
  }

  async function fetchIntraday(symbol) {
    try {
      const res = await fetch(`${API_BASE}/intraday?symbol=${encodeURIComponent(symbol)}`);
      if (!res.ok) return [];
      const data = await res.json();
      return data.points || [];
    } catch {
      return [];
    }
  }

  async function search(symbol) {
    if (!symbol.trim()) return;
    const btn = document.getElementById('stock-btn');
    btn.disabled = true;
    showLoading();

    try {
      const [quoteRes, intradayPoints] = await Promise.all([
        fetch(`${API_BASE}/quote?symbol=${encodeURIComponent(symbol)}`),
        fetchIntraday(symbol)
      ]);
      const data = await quoteRes.json();

      if (!quoteRes.ok) {
        showError(data.error || 'Failed to fetch stock data.');
        return;
      }

      const stockData = { ...data, sparklinePoints: intradayPoints };
      renderQuote(data);

      const existingIndex = watchlist.findIndex(s => s.symbol === stockData.symbol);
      if (existingIndex !== -1) {
        watchlist[existingIndex] = stockData;
      } else {
        if (watchlist.length >= MAX_WATCHLIST) watchlist.shift();
        watchlist.push(stockData);
      }
      saveWatchlist();
      renderWatchlist();
      renderSparklines();
      document.getElementById('stock-input').value = '';
    } catch (err) {
      showError('Unable to connect to the server.');
    } finally {
      btn.disabled = false;
    }
  }

  async function loadWatchlistFromStorage() {
    try {
      const symbols = loadSavedSymbols();
      const results = await Promise.all(
        symbols.map(async sym => {
          try {
            const [quoteRes, intradayPoints] = await Promise.all([
              fetch(`${API_BASE}/quote?symbol=${encodeURIComponent(sym)}`),
              fetchIntraday(sym)
            ]);
            if (!quoteRes.ok) return null;
            const quoteData = await quoteRes.json();
            return { ...quoteData, sparklinePoints: intradayPoints };
          } catch {
            return null;
          }
        })
      );
      watchlist = results.filter(Boolean);
    } catch {
      watchlist = [];
    }
    renderWatchlist();
    renderSparklines();
  }

  function init() {
    const btn = document.getElementById('stock-btn');
    const input = document.getElementById('stock-input');

    btn.addEventListener('click', () => search(input.value));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') search(input.value);
    });

    loadWatchlistFromStorage();
  }

  return { init };
})();
