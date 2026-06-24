const WordScrambleModule = (() => {
  const API_URL = '/api/words';
  const TOTAL_WORDS = 10;
  const TIMER_SECONDS = 30;
  const MAX_LIVES = 3;
  const CIRCUMFERENCE = 2 * Math.PI * 26; // SVG ring circumference ≈ 163.4
  const REVEAL_DELAY_MS = 300; // ms before correct letters appear on wrong answer

  const FALLBACK_WORDS = [
    { word: 'planet',  definition: 'A large body that orbits a star and has cleared its orbital path.',         partOfSpeech: 'noun' },
    { word: 'bridge',  definition: 'A structure built to span a gap, river, or road.',                         partOfSpeech: 'noun' },
    { word: 'castle',  definition: 'A large fortified building or set of buildings.',                           partOfSpeech: 'noun' },
    { word: 'dragon',  definition: 'A mythical fire-breathing creature with wings and claws.',                  partOfSpeech: 'noun' },
    { word: 'flower',  definition: 'The seed-bearing part of a plant, often brightly coloured.',               partOfSpeech: 'noun' },
    { word: 'jungle',  definition: 'A dense tropical forest with tangled vegetation.',                          partOfSpeech: 'noun' },
    { word: 'marble',  definition: 'A hard crystalline rock used in sculpture and building.',                   partOfSpeech: 'noun' },
    { word: 'mirror',  definition: 'A surface that reflects a clear image.',                                    partOfSpeech: 'noun' },
    { word: 'orange',  definition: 'A round citrus fruit with bright orange rind.',                             partOfSpeech: 'noun' },
    { word: 'purple',  definition: 'A colour between red and blue.',                                            partOfSpeech: 'noun' },
    { word: 'rocket',  definition: 'A vehicle propelled by the ejection of fast-moving exhaust gases.',        partOfSpeech: 'noun' },
    { word: 'silver',  definition: 'A shiny white precious metal used in jewellery and coins.',                 partOfSpeech: 'noun' },
    { word: 'turtle',  definition: 'A reptile with a hard shell, living in water or on land.',                  partOfSpeech: 'noun' },
    { word: 'violin',  definition: 'A bowed string instrument with four strings and a hollow wooden body.',    partOfSpeech: 'noun' },
    { word: 'button',  definition: 'A small disc sewn onto clothing and used as a fastener.',                   partOfSpeech: 'noun' },
    { word: 'candle',  definition: 'A stick of wax with a wick that burns to give light.',                     partOfSpeech: 'noun' },
    { word: 'coffee',  definition: 'A hot drink made from roasted ground coffee beans.',                        partOfSpeech: 'noun' },
    { word: 'dancer',  definition: 'A person who dances, especially as a profession.',                          partOfSpeech: 'noun' },
    { word: 'falcon',  definition: 'A fast-flying bird of prey with long pointed wings.',                       partOfSpeech: 'noun' },
    { word: 'garden',  definition: 'A piece of ground for growing flowers, fruit, or vegetables.',              partOfSpeech: 'noun' },
    { word: 'hammer',  definition: 'A tool with a heavy head used for driving nails or breaking things.',      partOfSpeech: 'noun' },
    { word: 'island',  definition: 'A piece of land surrounded entirely by water.',                             partOfSpeech: 'noun' },
    { word: 'kitten',  definition: 'A young cat.',                                                              partOfSpeech: 'noun' },
    { word: 'monkey',  definition: 'A primate with a long tail that lives in trees.',                           partOfSpeech: 'noun' },
    { word: 'pocket',  definition: 'A small pouch sewn into clothing for carrying items.',                      partOfSpeech: 'noun' },
    { word: 'rabbit',  definition: 'A small mammal with long ears and a short fluffy tail.',                   partOfSpeech: 'noun' },
    { word: 'safari',  definition: 'An overland trip to observe wild animals in their natural habitat.',        partOfSpeech: 'noun' },
    { word: 'spring',  definition: 'The season between winter and summer when plants begin to grow.',           partOfSpeech: 'noun' },
    { word: 'tunnel',  definition: 'An underground or underwater passage.',                                     partOfSpeech: 'noun' },
    { word: 'wizard',  definition: 'A person who uses magic or has extraordinary skill.',                       partOfSpeech: 'noun' },
  ];

  // ── Session State ─────────────────────────────────────────────────────────────

  let allWords = [];        // Full pool from API / fallback
  let sessionWords = [];    // up to TOTAL_WORDS entries for this game
  let currentIndex = 0;
  let wins = 0;
  let losses = 0;
  let lives = MAX_LIVES;
  let timerValue = 0;
  let timerInterval = null;
  let submitTimer = null;   // debounce before auto-submit
  let phase = 'loading';    // loading | playing | reveal | results

  // Per-word caches — rebuilt once at the start of each word
  let wordFreq  = {};  // letter → allowed count for the active word
  let cachedBoxes = []; // DOM inputs for the active word

  // ── DOM Helpers ───────────────────────────────────────────────────────────────

  const $ = id => document.getElementById(id);

  // ── Utilities ─────────────────────────────────────────────────────────────────

  function shuffleString(str) {
    const arr = str.split('');
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr.join('');
  }

  function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function scramble(word) {
    if (word.length <= 1) return word;
    let result = word;
    let attempts = 0;
    while (result === word && attempts < 10) {
      result = shuffleString(word);
      attempts++;
    }
    return result;
  }

  // ── Session Setup ─────────────────────────────────────────────────────────────

  function pickSessionWords(pool) {
    const shuffled = shuffleArray(pool);
    const picked = [];
    let i = 0;
    while (picked.length < TOTAL_WORDS) {
      const entry = shuffled[i % shuffled.length];
      i++;
      const word = typeof entry === 'string' ? entry : entry.word;
      const scrambled = scramble(word);
      if (scrambled !== word || word.length === 1) {
        picked.push({
          word,
          scrambled,
          definition: entry.definition || null,
          partOfSpeech: entry.partOfSpeech || null,
        });
      }
      // Safety: avoid infinite loop if pool is too small
      if (i > shuffled.length * 4) break;
    }
    return picked;
  }

  function startSession() {
    currentIndex = 0;
    wins = 0;
    losses = 0;
    lives = MAX_LIVES;
    sessionWords = pickSessionWords(allWords.length >= TOTAL_WORDS ? allWords : FALLBACK_WORDS);

    $('ws-results').style.display = 'none';
    $('ws-game').style.display = 'block';
    $('ws-loading').style.display = 'none';

    updateLives();
    updateCounters();
    updateProgress();
    startWord(0);
  }

  // ── Per-Word Flow ─────────────────────────────────────────────────────────────

  function startWord(index) {
    currentIndex = index;
    phase = 'playing';

    const entry = sessionWords[index];

    // Word counter
    $('ws-word-num').textContent = index + 1;

    // Hint
    const hintEl = $('ws-hint-text');
    if (entry.definition) {
      hintEl.textContent = `${entry.partOfSpeech}: ${entry.definition}`;
    } else {
      hintEl.textContent = 'No hint available for this word.';
    }

    // Scrambled word (slide-in animation)
    const scrambledEl = $('ws-scrambled-word');
    scrambledEl.textContent = entry.scrambled.toUpperCase();
    scrambledEl.classList.remove('ws-slide-in');
    void scrambledEl.offsetWidth; // reflow
    scrambledEl.classList.add('ws-slide-in');

    // Feedback clear
    setFeedback('', '');

    // Build letter boxes
    renderBoxes(entry.word);

    // Start timer
    startTimer();
  }

  function advanceWord() {
    stopTimer();
    const nextIndex = currentIndex + 1;
    if (lives <= 0 || nextIndex >= sessionWords.length) {
      showResults();
    } else {
      updateProgress();
      startWord(nextIndex);
    }
  }

  // ── Letter Boxes ──────────────────────────────────────────────────────────────

  function renderBoxes(word) {
    const container = $('ws-boxes');
    container.innerHTML = '';

    // Build per-word frequency map once
    wordFreq = {};
    for (const ch of word.toLowerCase()) wordFreq[ch] = (wordFreq[ch] || 0) + 1;

    for (let i = 0; i < word.length; i++) {
      const input = document.createElement('input');
      input.type = 'text';
      input.maxLength = 1;
      input.className = 'ws-box';
      input.autocomplete = 'off';
      input.spellcheck = false;
      input.dataset.index = i;
      input.setAttribute('aria-label', `Letter ${i + 1} of ${word.length}`);

      // Staggered fade-in
      input.style.animationDelay = `${i * 40}ms`;
      input.classList.add('ws-box-enter');

      input.addEventListener('input', onBoxInput);
      input.addEventListener('keydown', onBoxKeydown);
      input.addEventListener('focus', onBoxFocus);

      container.appendChild(input);
    }

    // Cache box references after rendering
    cachedBoxes = Array.from(container.querySelectorAll('.ws-box'));

    // Focus first box after boxes are rendered
    requestAnimationFrame(() => {
      if (cachedBoxes[0]) cachedBoxes[0].focus();
    });
  }

  function getBoxes() {
    return cachedBoxes;
  }

  function onBoxFocus(e) {
    e.target.select();
  }

  function onBoxInput(e) {
    if (phase !== 'playing') return;
    const input = e.target;
    const val = input.value.replace(/[^a-zA-Z]/g, '');
    const char = val ? val[0].toLowerCase() : '';

    if (char) {
      // Reject letters not in the word at all
      if (!wordFreq[char]) {
        input.value = '';
        return;
      }

      // Reject if this letter is already used as many times as it appears in the word
      const usedElsewhere = cachedBoxes.filter(b => b !== input && b.value.toLowerCase() === char).length;
      if (usedElsewhere >= wordFreq[char]) {
        input.value = '';
        return;
      }
    }

    input.value = char;

    if (input.value) {
      const idx = parseInt(input.dataset.index, 10);
      if (idx < cachedBoxes.length - 1) {
        cachedBoxes[idx + 1].focus();
      } else {
        clearTimeout(submitTimer);
        submitTimer = setTimeout(checkAnswer, 200);
      }
    }
  }

  function onBoxKeydown(e) {
    if (phase !== 'playing') return;
    const idx = parseInt(e.target.dataset.index, 10);

    if (e.key === 'Backspace') {
      if (e.target.value) {
        e.target.value = '';
      } else if (idx > 0) {
        cachedBoxes[idx - 1].focus();
        cachedBoxes[idx - 1].value = '';
      }
      e.preventDefault();
    } else if (e.key === 'Delete') {
      e.target.value = '';
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      cachedBoxes[idx - 1].focus();
      e.preventDefault();
    } else if (e.key === 'ArrowRight' && idx < cachedBoxes.length - 1) {
      cachedBoxes[idx + 1].focus();
      e.preventDefault();
    }
  }

  function getGuess() {
    return cachedBoxes.map(b => b.value.toLowerCase()).join('');
  }

  function lockBoxes() {
    cachedBoxes.forEach(b => { b.disabled = true; });
  }

  function applyBoxState(state) {
    const word = sessionWords[currentIndex].word;
    cachedBoxes.forEach((b, i) => {
      b.classList.add(state === 'correct' ? 'ws-box--correct' : 'ws-box--wrong');
      if (state === 'wrong') {
        setTimeout(() => { b.value = word[i].toUpperCase(); }, REVEAL_DELAY_MS);
      }
    });
  }

  // ── Answer Checking ───────────────────────────────────────────────────────────

  function checkAnswer() {
    if (phase !== 'playing') return;
    clearTimeout(submitTimer);

    const guess = getGuess();
    const correct = sessionWords[currentIndex].word;

    // If not all boxes are filled yet, don't submit
    if (guess.length < correct.length) return;

    stopTimer();
    lockBoxes();
    phase = 'reveal';

    if (guess === correct) {
      handleCorrect();
    } else {
      handleWrong();
    }
  }

  function handleCorrect() {
    wins++;
    updateCounters();
    applyBoxState('correct');
    setFeedback('success', '🎉 Correct!');
    spawnConfetti();
    setTimeout(advanceWord, 1500);
  }

  function handleWrong(isTimeout = false) {
    losses++;
    lives = Math.max(0, lives - 1);
    updateCounters();
    updateLives();

    applyBoxState('wrong');
    setFeedback('error', isTimeout
      ? `⏰ Time's up! The word was "${sessionWords[currentIndex].word}".`
      : `❌ Wrong! The word was "${sessionWords[currentIndex].word}".`
    );
    setTimeout(advanceWord, 2000);
  }

  // ── Timer ─────────────────────────────────────────────────────────────────────

  function startTimer() {
    timerValue = TIMER_SECONDS;
    updateTimerDisplay();

    timerInterval = setInterval(() => {
      timerValue--;
      updateTimerDisplay();
      if (timerValue <= 0) {
        stopTimer();
        if (phase === 'playing') {
          lockBoxes();
          phase = 'reveal';
          handleWrong(true);
        }
      }
    }, 1000);
  }

  function stopTimer() {
    clearInterval(timerInterval);
    timerInterval = null;
  }

  function updateTimerDisplay() {
    const num = $('ws-timer-num');
    const arc = $('ws-timer-arc');
    const wrap = $('ws-timer-wrap');

    if (!num || !arc) return;

    num.textContent = timerValue;

    // Deplete ring: offset goes from 0 (full) → CIRCUMFERENCE (empty)
    const ratio = timerValue / TIMER_SECONDS;
    arc.style.strokeDashoffset = CIRCUMFERENCE * (1 - ratio);

    const isUrgent = timerValue <= 10;
    arc.classList.toggle('ws-timer-arc--urgent', isUrgent);
    wrap.classList.toggle('ws-timer-wrap--urgent', isUrgent);
  }

  // ── UI Updates ────────────────────────────────────────────────────────────────

  function updateLives() {
    const el = $('ws-lives');
    if (!el) return;
    el.innerHTML = '';
    for (let i = 0; i < MAX_LIVES; i++) {
      const span = document.createElement('span');
      span.className = 'ws-heart';
      span.textContent = i < lives ? '❤️' : '🖤';
      el.appendChild(span);
    }
  }

  function updateCounters() {
    const w = $('ws-wins');
    const l = $('ws-losses');
    if (w) w.textContent = wins;
    if (l) l.textContent = losses;
  }

  function updateProgress() {
    const fill = $('ws-progress-fill');
    if (fill) fill.style.width = `${(currentIndex / TOTAL_WORDS) * 100}%`;
  }

  function setFeedback(type, message) {
    const el = $('ws-feedback');
    if (!el) return;
    el.textContent = message;
    el.className = `ws-feedback${type ? ' ' + type : ''}`;
  }

  // ── Results Screen ────────────────────────────────────────────────────────────

  function showResults() {
    stopTimer();
    phase = 'results';

    const accuracy = TOTAL_WORDS > 0 ? Math.round((wins / TOTAL_WORDS) * 100) : 0;
    const livesLeft = lives;

    $('ws-game').style.display = 'none';

    const resultsEl = $('ws-results');
    resultsEl.style.display = 'flex';

    // Set title based on performance
    const titleEl = $('ws-results-title');
    if (accuracy >= 70) {
      titleEl.textContent = 'Great Game! 🎉';
    } else if (accuracy >= 40) {
      titleEl.textContent = 'Nice Try! 💪';
    } else {
      titleEl.textContent = 'Better Luck Next Time!';
    }

    // Animate counters counting up
    animateCount('ws-result-correct', wins, 600);
    animateCount('ws-result-wrong', losses, 600);
    $('ws-result-accuracy').textContent = '0%';
    setTimeout(() => animateCount('ws-result-accuracy', accuracy, 600, '%'), 100);

    // Lives remaining as hearts
    $('ws-result-lives').textContent = '❤️'.repeat(livesLeft) + '🖤'.repeat(MAX_LIVES - livesLeft) || '💔';

    // Progress bar fully fills
    $('ws-progress-fill').style.width = '100%';

    if (accuracy >= 70) {
      setTimeout(spawnConfetti, 400);
      setTimeout(spawnConfetti, 700);
    }
  }

  function animateCount(id, target, duration, suffix = '') {
    const el = $(id);
    if (!el) return;
    const start = performance.now();
    function step(now) {
      const progress = Math.min((now - start) / duration, 1);
      el.textContent = Math.round(progress * target) + suffix;
      if (progress < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  // ── Confetti ──────────────────────────────────────────────────────────────────

  function spawnConfetti() {
    // Append to card-content which has position:relative, so confetti positions correctly
    const container = document.querySelector('#word-scramble-card .card-content');
    if (!container) return;
    const colors = ['#6366f1', '#4ade80', '#fbbf24', '#f87171', '#38bdf8', '#a78bfa'];
    const count = 18;

    for (let i = 0; i < count; i++) {
      const el = document.createElement('span');
      el.className = 'ws-confetti';
      el.style.cssText = `
        left: ${20 + Math.random() * 60}%;
        top: ${40 + Math.random() * 30}%;
        background: ${colors[Math.floor(Math.random() * colors.length)]};
        width: ${4 + Math.random() * 6}px;
        height: ${4 + Math.random() * 6}px;
        animation-delay: ${Math.random() * 0.3}s;
        animation-duration: ${0.6 + Math.random() * 0.5}s;
      `;
      container.appendChild(el);
      el.addEventListener('animationend', () => el.remove(), { once: true });
    }
  }

  // ── API Fetch ─────────────────────────────────────────────────────────────────

  async function loadWords() {
    $('ws-loading').style.display = 'flex';
    $('ws-game').style.display = 'none';
    $('ws-results').style.display = 'none';

    try {
      const res = await fetch(API_URL);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      allWords = Array.isArray(data.words) && data.words.length >= 5
        ? data.words
        : FALLBACK_WORDS;
    } catch (err) {
      console.error('[WordScramble] Failed to load words from API, using fallback:', err);
      allWords = FALLBACK_WORDS;
    }
  }

  // ── Init ──────────────────────────────────────────────────────────────────────

  async function init() {
    // Show intro screen; defer word fetch until player hits Start
    $('ws-intro').style.display   = 'flex';
    $('ws-loading').style.display = 'none';
    $('ws-game').style.display    = 'none';
    $('ws-results').style.display = 'none';

    $('ws-start-btn').addEventListener('click', async () => {
      $('ws-intro').style.display   = 'none';
      await loadWords();
      startSession();
    });

    $('ws-play-again-btn').addEventListener('click', () => {
      startSession();
    });
  }

  return { init };
})();
