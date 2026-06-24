const express = require('express');
const axios = require('axios');
const router = express.Router();

const DICTIONARY_API = 'https://api.dictionaryapi.dev/api/v2/entries/en';

// Fallback list with hand-written definitions — used when external APIs fail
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

const WORD_LENGTHS = [4, 5, 6, 7, 8];
const WORDS_PER_LENGTH = 35;          // larger raw pool → more validated words
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes (was 1 hour)
const MAX_WORDS_RETURNED = 60;

const wordCache = { words: [], fetchedAt: 0 };
let fetchInProgress = null; // promise lock — prevents thundering herd on cache expiry

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function extractDefinition(apiData) {
  if (!Array.isArray(apiData) || !apiData[0]) return null;
  const meanings = apiData[0].meanings || [];

  // Prefer noun, fall back to verb, then any part of speech
  const preferred = ['noun', 'verb', 'adjective', 'adverb'];
  for (const pos of preferred) {
    const meaning = meanings.find(m => m.partOfSpeech === pos);
    if (meaning?.definitions?.[0]?.definition) {
      return {
        definition: meaning.definitions[0].definition.slice(0, 150),
        partOfSpeech: meaning.partOfSpeech,
      };
    }
  }
  return null;
}

async function validateAndEnrich(word) {
  try {
    const res = await axios.get(`${DICTIONARY_API}/${encodeURIComponent(word)}`, {
      timeout: 4000,
      validateStatus: status => status === 200,
    });
    const hint = extractDefinition(res.data);
    if (!hint) return null;
    return { word, ...hint };
  } catch {
    // 404 (obscure word) or timeout — discard
    return null;
  }
}

async function fetchAndFilterWords() {
  // Step 1: Fetch raw words across multiple lengths in parallel
  const fetchPromises = WORD_LENGTHS.map(len =>
    axios.get('https://random-word-api.herokuapp.com/word', {
      params: { number: WORDS_PER_LENGTH, length: len },
      timeout: 6000,
    }).then(res => res.data).catch(() => [])
  );

  const batches = await Promise.all(fetchPromises);
  const allWords = batches.flat();

  // Step 2: Keep only lowercase alphabetic words
  const filtered = [...new Set(
    allWords.filter(w => typeof w === 'string' && /^[a-z]+$/.test(w) && w.length >= 4 && w.length <= 8)
  )];

  // Step 3: Validate against Dictionary API in parallel — enriches with definition, discards 404s
  const enriched = await Promise.all(filtered.map(w => validateAndEnrich(w)));
  const valid = enriched.filter(Boolean);

  return shuffleArray(valid).slice(0, MAX_WORDS_RETURNED);
}

router.get('/', async (req, res) => {
  const now = Date.now();

  // Serve cached words if still fresh — shuffle before returning so each
  // client request gets a different ordering from the same cache pool
  if (wordCache.words.length > 0 && now - wordCache.fetchedAt < CACHE_TTL_MS) {
    return res.json({ words: shuffleArray(wordCache.words), source: 'cache' });
  }

  // Promise lock: if a fetch is already in progress, wait for it rather than
  // launching a second batch of 175+ external HTTP calls (thundering herd)
  if (fetchInProgress) {
    try {
      const words = await fetchInProgress;
      return res.json({ words: shuffleArray(words), source: 'cache' });
    } catch {
      return res.json({ words: shuffleArray(FALLBACK_WORDS), source: 'fallback' });
    }
  }

  fetchInProgress = fetchAndFilterWords();

  try {
    const words = await fetchInProgress;

    if (words.length >= 10) {
      wordCache.words = words;
      wordCache.fetchedAt = now;
      return res.json({ words, source: 'api' });
    }

    throw new Error('Insufficient words from API');
  } catch {
    return res.json({ words: shuffleArray(FALLBACK_WORDS), source: 'fallback' });
  } finally {
    fetchInProgress = null;
  }
});

module.exports = router;

