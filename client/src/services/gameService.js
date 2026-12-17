import api from './api';
import { resolveGameImage } from '../utils/gameImages';

const GAMES_CACHE_KEY = 'space8_games_cache_v2';
const RATES_CACHE_KEY = 'space8_rates_cache_v2';

let memoryGamesCache = null;
let memoryGameSlugCache = {};
let memoryRatesCache = null;
let inFlightGamesPromise = null;

const normalizeGameItem = (g) => {
  if (!g) return g;
  return {
    ...g,
    coverImage: resolveGameImage(g)
  };
};

const readStoredJson = (key) => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.data || null;
  } catch {
    return null;
  }
};

const writeStoredJson = (key, data) => {
  try {
    localStorage.setItem(key, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    // Ignore storage quota errors
  }
};

export const getCachedGames = (params = {}) => {
  let list = memoryGamesCache;
  if (!Array.isArray(list)) {
    const stored = readStoredJson(GAMES_CACHE_KEY);
    if (Array.isArray(stored)) {
      list = stored.map(normalizeGameItem);
      memoryGamesCache = list;
    }
  }
  if (!Array.isArray(list)) return [];

  let filtered = list;
  if (params.category && params.category !== 'All') {
    filtered = filtered.filter((g) => g.category === params.category);
  }
  if (params.search && params.search.trim()) {
    const q = params.search.trim().toLowerCase();
    filtered = filtered.filter((g) => (g.name || '').toLowerCase().includes(q));
  }
  return filtered;
};

export const getCachedGameBySlug = (slug) => {
  if (!slug) return null;
  if (memoryGameSlugCache[slug]) return memoryGameSlugCache[slug];
  const fromList = getCachedGames().find((g) => g.slug === slug);
  return fromList || null;
};

export const getCachedRates = () => {
  if (Array.isArray(memoryRatesCache)) return memoryRatesCache;
  const stored = readStoredJson(RATES_CACHE_KEY);
  if (Array.isArray(stored)) {
    memoryRatesCache = stored;
    return stored;
  }
  return [];
};

export const invalidateGamesCache = () => {
  memoryGamesCache = null;
  memoryGameSlugCache = {};
  memoryRatesCache = null;
  try {
    localStorage.removeItem(GAMES_CACHE_KEY);
    localStorage.removeItem(RATES_CACHE_KEY);
  } catch {
    // Ignore
  }
};

export const getGames = async (params = {}) => {
  const hasFilters = Boolean(
    (params.category && params.category !== 'All') ||
      (params.search && params.search.trim()) ||
      params.sort ||
      params.featured
  );

  if (!hasFilters && inFlightGamesPromise) {
    return inFlightGamesPromise;
  }

  const reqPromise = api.get('/games', { params }).then((res) => {
    const payload = res.data;
    if (payload?.success && Array.isArray(payload.data)) {
      const normalized = payload.data.map(normalizeGameItem);
      payload.data = normalized;
      if (!hasFilters) {
        memoryGamesCache = normalized;
        writeStoredJson(GAMES_CACHE_KEY, normalized);
      }
    }
    return payload;
  });

  if (!hasFilters) {
    inFlightGamesPromise = reqPromise.finally(() => {
      inFlightGamesPromise = null;
    });
    return inFlightGamesPromise;
  }

  return reqPromise;
};

export const getGameBySlug = async (slug) => {
  const res = await api.get(`/games/slug/${slug}`);
  const payload = res.data;
  if (payload?.success && payload.data) {
    payload.data = normalizeGameItem(payload.data);
    memoryGameSlugCache[slug] = payload.data;
  }
  return payload;
};

export const getPublicRatesCached = async () => {
  const res = await api.get('/rates');
  const payload = res.data;
  if (payload?.success && Array.isArray(payload.rates)) {
    memoryRatesCache = payload.rates;
    writeStoredJson(RATES_CACHE_KEY, payload.rates);
  }
  return payload;
};

export const prefetchCatalog = async () => {
  try {
    await getGames();
  } catch {
    // Quiet background prefetch
  }
};
