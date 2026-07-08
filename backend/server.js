require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');

const weatherRoutes = require('./routes/weather');
const stockRoutes = require('./routes/stocks');
const wordsRoutes = require('./routes/words');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      ...helmet.contentSecurityPolicy.getDefaultDirectives(),
      // Chart.js is loaded from jsDelivr; Windy map is embedded via iframe.
      'script-src': ["'self'", 'https://cdn.jsdelivr.net'],
      'frame-src': ["'self'", 'https://embed.windy.com'],
    },
  },
}));
app.use(cors({ origin: 'http://localhost:3001' }));
app.use(express.json());

// Serve static frontend files
app.use(express.static(path.join(__dirname, '../public')));

// API routes
app.use('/api/weather', weatherRoutes);
app.use('/api/stocks', stockRoutes);
app.use('/api/words', wordsRoutes);

// Fallback: serve index.html for any non-API route
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

const server = app.listen(PORT, () => {
  console.log(`Dashboard server running at http://localhost:${PORT}`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.warn(`Port ${PORT} in use, retrying in 1.5s...`);
    setTimeout(() => server.listen(PORT), 1500);
  }
});
