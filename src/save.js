// Career progress, kept in this browser only. The game works without it.
const KEY = 'monsoon-knuckles-v1';
const fresh = () => ({ cash: 0, bikes: ['myna'], bike: 'myna', road: 'backwater', open: ['backwater'], best: {}, feuds: {}, muted: false, races: 0 });

export function load() {
  try { return { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return fresh(); }
}
export function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private window: play on without saving */ }
}
