// Talking to the laptop server, and remembering keys on this device.

const STORE = 'santa-studio';

function load() {
  try {
    return { trees: {}, cards: {}, name: '', ...JSON.parse(localStorage.getItem(STORE) || '{}') };
  } catch {
    return { trees: {}, cards: {}, name: '' };
  }
}

function save(state) {
  try { localStorage.setItem(STORE, JSON.stringify(state)); } catch { /* private mode: keys last for this visit only */ }
}

export const local = {
  get state() { return load(); },
  ownerKey(treeId) { return load().trees[treeId]?.key; },
  rememberTree(treeId, key, ownerName) {
    const state = load();
    state.trees[treeId] = { key, ownerName, savedAt: Date.now() };
    save(state);
  },
  rememberCard(treeId, ornamentId, authorKey, ownerName) {
    const state = load();
    state.cards[ornamentId] = { treeId, key: authorKey, ownerName, savedAt: Date.now() };
    save(state);
  },
  authorKey(ornamentId) { return load().cards[ornamentId]?.key; },
  get name() { return load().name; },
  set name(value) { const state = load(); state.name = value; save(state); },
};

export async function api(path, { method = 'GET', body, ownerKey, authorKey } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (ownerKey) headers['X-Owner-Key'] = ownerKey;
  if (authorKey) headers['X-Author-Key'] = authorKey;
  let response;
  try {
    response = await fetch(`/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new Error('Couldn’t reach the laptop. Check you’re still on the same hotspot.');
  }
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error || `Request failed (${response.status})`), { status: response.status });
  return data;
}

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export const possessive = name => `${name}${/s$/i.test(name) ? '’' : '’s'}`;
