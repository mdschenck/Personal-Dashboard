require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const weatherRoutes = require('./routes/weather');
const stockRoutes = require('./routes/stocks');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Serve static frontend files
app.use(express.static(path.join(__dirname, '../public')));

// API routes
// BUG #1 (Integration): Route mounted at /api/stock (singular)
// Frontend calls /api/stocks (plural) — causes 404 on all stock requests
app.use('/api/weather', weatherRoutes);
app.use('/api/stocks', stockRoutes);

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
