const express = require('express');
const axios = require('axios');
const router = express.Router();

async function fetchStockSummary(symbol) {
  const response = await axios.post(
    'https://api.finimpulse.com/v1/summary',
    { symbol: symbol.toUpperCase() },
    {
      headers: {
        'Authorization': `Bearer ${process.env.FINNHUB_API_KEY}`,
        'Content-Type': 'application/json',
      },
    }
  );
  return response.data;
}

router.get('/quote', async (req, res) => {
  try {
    const { symbol } = req.query;

    if (!symbol) {
      return res.status(400).json({ error: 'Symbol query parameter is required' });
    }

    const data = await fetchStockSummary(symbol);
    const result = data.result;

    // ETFs use regular_market_price or nav_price; stocks use current_price
    const price = result.current_price ?? result.regular_market_price ?? result.nav_price;
    const previousClose = result.previous_close ?? result.regular_market_previous_close;
    const change = parseFloat((price - previousClose).toFixed(2));
    const changePercent = parseFloat(((change / previousClose) * 100).toFixed(2));

    res.json({
      symbol: symbol.toUpperCase(),
      companyName: symbol.toUpperCase(),
      price,
      change,
      changePercent,
      high: result.day_high,
      low: result.day_low,
      previousClose,
    });
  } catch (error) {
    console.error('[stocks] Error:', error.response?.status, error.response?.data ?? error.message);
    res.status(500).json({ error: 'Failed to fetch stock data' });
  }
});

router.get('/intraday', async (req, res) => {
  try {
    const { symbol } = req.query;
    if (!symbol) return res.status(400).json({ error: 'Symbol required' });

    const yahooRes = await axios.get(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol.toUpperCase())}`,
      {
        params: { interval: '5m', range: '1d' },
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; PersonalDashboard/1.0)' },
        timeout: 8000,
      }
    );

    const result = yahooRes.data.chart.result?.[0];
    if (!result) {
      return res.json({ symbol: symbol.toUpperCase(), points: [] });
    }
    const timestamps = result.timestamp || [];
    const closes = result.indicators.quote[0].close || [];

    const points = timestamps
      .map((t, i) => ({ time: t * 1000, price: closes[i] }))
      .filter(p => p.price !== null && p.price !== undefined);

    res.json({ symbol: symbol.toUpperCase(), points });
  } catch (error) {
    console.error('[stocks/intraday]', error.response?.status, error.message);
    res.json({ symbol: symbol?.toUpperCase() ?? '', points: [] });
  }
});

module.exports = router;
