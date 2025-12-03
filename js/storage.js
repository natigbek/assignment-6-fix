const STORAGE_KEYS = {
  PROFILE: "grahamcard_profile",
  HISTORY: "grahamcard_history",
  SAVED_GAMES: "grahamcard_saved_games"
};

export function loadProfile() {
  const raw = localStorage.getItem(STORAGE_KEYS.PROFILE);
  if (!raw) return defaultProfile();
  try {
    return { ...defaultProfile(), ...JSON.parse(raw) };
  } catch (err) {
    console.warn("Falling back to default profile", err);
    return defaultProfile();
  }
}

export function saveProfile(profile) {
  localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(profile));
}

export function loadHistory() {
  const raw = localStorage.getItem(STORAGE_KEYS.HISTORY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.warn("Resetting bad history data", err);
    return [];
  }
}

export function appendHistory(entry) {
  const history = loadHistory();
  history.unshift(entry);
  localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(history.slice(0, 200)));
}

export function loadSavedGames() {
  const raw = localStorage.getItem(STORAGE_KEYS.SAVED_GAMES);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.warn("Resetting bad saved games data", err);
    return [];
  }
}

export function getSavedGame(id) {
  return loadSavedGames().find((g) => String(g.id) === String(id));
}

export function upsertSavedGame(gameState) {
  const games = loadSavedGames();
  const idx = games.findIndex((g) => String(g.id) === String(gameState.id));
  const serializable = { ...gameState, savedAt: new Date().toISOString() };
  if (idx >= 0) games[idx] = serializable;
  else games.unshift(serializable);
  localStorage.setItem(STORAGE_KEYS.SAVED_GAMES, JSON.stringify(games.slice(0, 30)));
}

export function removeSavedGame(id) {
  const games = loadSavedGames().filter((g) => String(g.id) !== String(id));
  localStorage.setItem(STORAGE_KEYS.SAVED_GAMES, JSON.stringify(games));
}

export function defaultProfile() {
  return {
    username: "natha",
    firstName: "Nathanael",
    lastName: "Bekele",
    city: "Nolensville",
    email: "natigbek@gmail.com"
  };
}

// API client helpers
const isLocal =
  window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
const API_BASE = isLocal ? "http://localhost:4000/api" : "/api";

async function api(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json"
    },
    ...options
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Request failed (${res.status})`);
  }
  return res.json();
}

export async function apiRegister(payload) {
  return api("/auth/register", { method: "POST", body: JSON.stringify(payload) });
}

export async function apiLogin(payload) {
  return api("/auth/login", { method: "POST", body: JSON.stringify(payload) });
}

export async function apiLogout() {
  return api("/auth/logout", { method: "POST" });
}

export async function apiMe() {
  return api("/auth/me");
}

export async function apiListActiveGames() {
  return api("/games/active");
}

export async function apiListHistory() {
  return api("/games/history");
}

export async function apiGetGame(id) {
  return api(`/games/${id}`);
}

export async function apiCreateGame(state) {
  return api("/games", { method: "POST", body: JSON.stringify({ state }) });
}

export async function apiUpdateGame(id, state) {
  return api(`/games/${id}`, { method: "PUT", body: JSON.stringify({ state }) });
}

export async function apiFinishGame(id, state) {
  return api(`/games/${id}/finish`, { method: "POST", body: JSON.stringify({ state }) });
}

export async function apiUpdateProfile(payload) {
  return api("/profile", { method: "PUT", body: JSON.stringify(payload) });
}
