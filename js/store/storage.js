// 端末内への保存(localStorage)。デッキ・プロフィール・設定。
import { autoFillDeck, validateDeck, validPassive } from '../engine/deck.js';
import { BRAND } from '../brand.js';

const KEY = BRAND.storageKey;
export const DECK_SLOTS = 3;

function defaults() {
  const decks = Array.from({ length: DECK_SLOTS }, (_, i) => ({ name: `デッキ${i + 1}`, cards: [], passive: null }));
  decks[0].cards = autoFillDeck([], Math.random); // 最初から遊べるおまかせデッキ
  return { profile: { name: '', roomId: '', guide: 0 }, decks, activeDeck: 0, cpuLevel: 'normal' };
}

export function loadData() {
  const d = defaults();
  try {
    const stored = [KEY, ...BRAND.legacyStorageKeys].map((k) => localStorage.getItem(k)).find(Boolean); // 新しいキー → 前の名前のキーの順
    const raw = JSON.parse(stored || 'null');
    if (!raw) return d;
    if (raw.profile) d.profile = { name: String(raw.profile.name || '').slice(0, 12), roomId: String(raw.profile.roomId || ''), guide: Number.isInteger(raw.profile.guide) ? Math.max(0, raw.profile.guide) : 0 };
    if (Array.isArray(raw.decks)) {
      raw.decks.slice(0, DECK_SLOTS).forEach((x, i) => {
        d.decks[i] = {
          name: String(x.name || `デッキ${i + 1}`).slice(0, 12),
          cards: Array.isArray(x.cards) ? x.cards.filter((id) => typeof id === 'string') : [],
          passive: validPassive(x.passive) ? x.passive || null : null,
        };
      });
    }
    if (Number.isInteger(raw.activeDeck) && raw.activeDeck >= 0 && raw.activeDeck < DECK_SLOTS) d.activeDeck = raw.activeDeck;
    if (['easy', 'normal', 'hard'].includes(raw.cpuLevel)) d.cpuLevel = raw.cpuLevel;
  } catch { /* 壊れた保存データは初期値に戻す */ }
  return d;
}

export function saveData(data) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); return true; } catch { return false; }
}

export const deckIsReady = (deck) => validateDeck(deck.cards).ok;
