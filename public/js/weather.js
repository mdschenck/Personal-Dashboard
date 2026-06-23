const WeatherModule = (() => {
  const API_BASE = '/api/weather';
  let hourlyChart = null;

  function showLoading() {
    document.getElementById('weather-result').innerHTML =
      '<div class="loading-wrap"><div class="spinner"></div></div>';
  }

  function showError(message) {
    if (hourlyChart) { hourlyChart.destroy(); hourlyChart = null; }
    document.getElementById('weather-result').innerHTML =
      `<p class="error-msg">${message}</p>`;
  }

  function formatHour(h) {
    if (h === 0) return '12am';
    if (h === 12) return '12pm';
    return h < 12 ? `${h}am` : `${h - 12}pm`;
  }

  function renderHourlyChart(hourly) {
    if (hourlyChart) { hourlyChart.destroy(); hourlyChart = null; }
    const canvas = document.getElementById('hourly-chart');
    if (!canvas || !window.Chart) return;

    const ctx = canvas.getContext('2d');
    const gradient = ctx.createLinearGradient(0, 0, 0, 120);
    gradient.addColorStop(0, 'rgba(99,102,241,0.35)');
    gradient.addColorStop(1, 'rgba(99,102,241,0)');

    hourlyChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: hourly.map(h => formatHour(h.hour)),
        datasets: [{
          data: hourly.map(h => h.temperature),
          borderColor: '#6366f1',
          backgroundColor: gradient,
          fill: true,
          tension: 0.4,
          pointRadius: 0,
          pointHoverRadius: 4,
          pointHoverBackgroundColor: '#6366f1',
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: {
          callbacks: { label: ctx => `${ctx.parsed.y}°F` },
        }},
        scales: {
          x: {
            grid: { color: '#1e293b' },
            ticks: { color: '#64748b', maxTicksLimit: 8, font: { size: 11 } },
          },
          y: {
            grid: { color: '#1e293b' },
            ticks: { color: '#64748b', callback: v => `${v}°`, font: { size: 11 } },
          },
        },
      },
    });
  }

  function render(data) {
    if (hourlyChart) { hourlyChart.destroy(); hourlyChart = null; }

    const windyUrl = [
      'https://embed.windy.com/embed2.html',
      `?lat=${data.lat}&lon=${data.lon}`,
      `&detailLat=${data.lat}&detailLon=${data.lon}`,
      '&zoom=8&level=surface&overlay=clouds&product=ecmwf',
      '&menu=&message=&marker=true&calendar=now&pressure=',
      '&type=map&location=coordinates&detail=',
      '&metricWind=default&metricTemp=default&radarRange=-1',
    ].join('');

    const forecastHTML = data.daily.map(day => `
      <div class="forecast-day">
        <div class="forecast-day-name">${day.day}</div>
        <div class="forecast-day-icon">${day.icon}</div>
        <div class="forecast-day-temps">
          <span class="forecast-day-high">${day.high}°</span>
          <span class="forecast-day-low">${day.low}°</span>
        </div>
      </div>
    `).join('');

    document.getElementById('weather-result').innerHTML = `
      <div class="weather-top">
        <div class="weather-widget">
          <div class="weather-main">
            <span class="weather-icon">${data.icon}</span>
            <div>
              <div class="weather-temp">${data.temperature}°F</div>
              <div class="weather-city">${data.city}</div>
            </div>
          </div>
          <div class="weather-description">${data.description}</div>
          <div class="weather-details">
            <div class="weather-detail">
              <span class="weather-detail-label">Feels Like</span>
              <span class="weather-detail-value">${data.feelsLike}°F</span>
            </div>
            <div class="weather-detail">
              <span class="weather-detail-label">Humidity</span>
              <span class="weather-detail-value">${data.humidity}%</span>
            </div>
            <div class="weather-detail">
              <span class="weather-detail-label">Wind</span>
              <span class="weather-detail-value">${data.windSpeed} mph</span>
            </div>
          </div>
        </div>
        <iframe
          class="weather-map"
          src="${windyUrl}"
          frameborder="0"
          allowfullscreen
          loading="lazy"
        ></iframe>
      </div>
      <div class="forecast-strip">${forecastHTML}</div>
      <div class="hourly-chart-wrap">
        <div class="chart-label">24-Hour Temperature</div>
        <canvas id="hourly-chart"></canvas>
      </div>
    `;

    renderHourlyChart(data.hourly);
  }

  async function search(city) {
    if (!city.trim()) return;
    const btn = document.getElementById('weather-btn');
    btn.disabled = true;
    showLoading();

    try {
      const response = await fetch(`${API_BASE}/${encodeURIComponent(city)}`);
      const data = await response.json();

      if (!response.ok) {
        showError(data.error || 'Failed to fetch weather.');
        return;
      }

      localStorage.setItem('weather_city', city.trim());
      render(data);
    } catch (err) {
      showError('Unable to connect to the server.');
    } finally {
      btn.disabled = false;
    }
  }

  function init() {
    const btn = document.getElementById('weather-btn');
    const input = document.getElementById('weather-input');

    btn.addEventListener('click', () => search(input.value));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') search(input.value);
    });

    const savedCity = localStorage.getItem('weather_city');
    if (savedCity) {
      input.value = savedCity;
      search(savedCity);
    }
  }

  return { init };
})();
