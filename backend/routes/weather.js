const express = require('express');
const axios = require('axios');
const router = express.Router();

const WMO_CODES = {
  0:  { description: 'Clear sky',                    emoji: '☀️'  },
  1:  { description: 'Mainly clear',                 emoji: '🌤️' },
  2:  { description: 'Partly cloudy',                emoji: '⛅'  },
  3:  { description: 'Overcast',                     emoji: '☁️'  },
  45: { description: 'Foggy',                        emoji: '🌫️' },
  48: { description: 'Freezing fog',                 emoji: '🌫️' },
  51: { description: 'Light drizzle',                emoji: '🌦️' },
  53: { description: 'Drizzle',                      emoji: '🌦️' },
  55: { description: 'Heavy drizzle',                emoji: '🌦️' },
  61: { description: 'Light rain',                   emoji: '🌧️' },
  63: { description: 'Rain',                         emoji: '🌧️' },
  65: { description: 'Heavy rain',                   emoji: '🌧️' },
  71: { description: 'Light snow',                   emoji: '❄️'  },
  73: { description: 'Snow',                         emoji: '❄️'  },
  75: { description: 'Heavy snow',                   emoji: '❄️'  },
  77: { description: 'Snow grains',                  emoji: '❄️'  },
  80: { description: 'Light rain showers',           emoji: '🌧️' },
  81: { description: 'Rain showers',                 emoji: '🌧️' },
  82: { description: 'Heavy rain showers',           emoji: '⛈️' },
  85: { description: 'Snow showers',                 emoji: '🌨️' },
  86: { description: 'Heavy snow showers',           emoji: '🌨️' },
  95: { description: 'Thunderstorm',                 emoji: '⛈️' },
  96: { description: 'Thunderstorm with hail',       emoji: '⛈️' },
  99: { description: 'Thunderstorm with heavy hail', emoji: '⛈️' },
};

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

async function geocodeCity(city) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;
  const response = await axios.get(url);
  const results = response.data.results;
  if (!results || results.length === 0) return null;
  return results[0];
}

async function fetchWeatherData(lat, lon) {
  const url = [
    'https://api.open-meteo.com/v1/forecast',
    `?latitude=${lat}&longitude=${lon}`,
    '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m',
    '&daily=temperature_2m_max,temperature_2m_min,weather_code',
    '&hourly=temperature_2m',
    '&temperature_unit=fahrenheit&wind_speed_unit=mph',
    '&timezone=auto',
    '&forecast_days=7',
  ].join('');
  const response = await axios.get(url);
  return response.data;
}

router.get('/:city', async (req, res) => {
  try {
    const { city } = req.params;

    if (!city) {
      return res.status(400).json({ error: 'City parameter is required' });
    }

    const location = await geocodeCity(city);
    if (!location) {
      return res.status(404).json({ error: 'City not found' });
    }

    const weatherData = await fetchWeatherData(location.latitude, location.longitude);

    const current = weatherData.current;
    const wmo = WMO_CODES[current.weather_code] || { description: 'Unknown', emoji: '🌡️' };

    // Slice hourly data to next 24 hours starting from current time
    const hourlyTimes = weatherData.hourly.time;
    const startIndex = Math.max(0, hourlyTimes.findIndex(t => t === current.time));
    const hourly = hourlyTimes.slice(startIndex, startIndex + 24).map((time, i) => ({
      hour: parseInt(time.slice(11, 13), 10),
      temperature: Math.round(weatherData.hourly.temperature_2m[startIndex + i]),
    }));

    // Build 7-day daily forecast
    const daily = weatherData.daily.time.map((dateStr, i) => {
      const wmoDay = WMO_CODES[weatherData.daily.weather_code[i]] || { description: 'Unknown', emoji: '🌡️' };
      const [year, month, day] = dateStr.split('-').map(Number);
      const dayIndex = new Date(year, month - 1, day).getDay();
      return {
        day: i === 0 ? 'Today' : DAY_NAMES[dayIndex],
        high: Math.round(weatherData.daily.temperature_2m_max[i]),
        low: Math.round(weatherData.daily.temperature_2m_min[i]),
        icon: wmoDay.emoji,
        description: wmoDay.description,
      };
    });

    res.json({
      city: `${location.name}, ${location.country}`,
      temperature: Math.round(current.temperature_2m),
      feelsLike: Math.round(current.apparent_temperature),
      description: wmo.description,
      humidity: current.relative_humidity_2m,
      windSpeed: Math.round(current.wind_speed_10m),
      icon: wmo.emoji,
      lat: location.latitude,
      lon: location.longitude,
      daily,
      hourly,
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch weather data' });
  }
});

module.exports = router;
