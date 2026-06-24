document.addEventListener('DOMContentLoaded', () => {
  // Render current date in header
  const dateEl = document.getElementById('current-date');
  const now = new Date();
  dateEl.textContent = now.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  // Initialize modules
  WeatherModule.init();
  StocksModule.init();
  TodosModule.init();
  WordScrambleModule.init();
});
