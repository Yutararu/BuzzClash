// デッキの検証と自動編成。デッキ = 全200種から重複なしで50枚。
import { RULES } from '../config.js';
import { CARDS, CARD_MAP } from '../data/cards.js';
import { PASSIVES } from '../data/effects.js';
import { rand } from './rng.js';

/** おまかせ編成の目安: 攻撃 28 / 防御 6 / 回復 6 / 特殊 10 */
export const DECK_TARGET = { atk: 28, def: 6, heal: 6, spc: 10 };

export function validateDeck(ids, owned = null) {
  const errors = [];
  if (!Array.isArray(ids)) return { ok: false, errors: ['デッキが不正です'] };
  if (ids.length !== RULES.DECK_SIZE) errors.push(`${RULES.DECK_SIZE}枚にしてください(現在${ids.length}枚)`);
  if (new Set(ids).size !== ids.length) errors.push('同じカードは1枚までです');
  if (ids.some((id) => !CARD_MAP.has(id))) errors.push('存在しないカードが含まれています');
  if (owned && ids.some((id) => !owned.includes(id))) errors.push('持っていないカードが含まれています');
  return { ok: errors.length === 0, errors };
}

export const validPassive = (id) => id === null || id === undefined || Object.hasOwn(PASSIVES, id);

/** 乱数関数 rnd(0以上1未満) を渡すと、足りない分を目安の配分で埋めて50枚にする。ownedIds を渡すとその中から選ぶ */
export function autoFillDeck(current, rnd, ownedIds = null) {
  const ids = current.slice();
  const pool = ownedIds ? CARDS.filter((c) => ownedIds.includes(c.id)) : CARDS;
  const have = { atk: 0, def: 0, heal: 0, spc: 0 };
  ids.forEach((id) => { have[CARD_MAP.get(id).cat] += 1; });
  const poolOf = (cat) => pool.filter((c) => c.cat === cat && !ids.includes(c.id));
  const takeRandom = (list) => list.splice(Math.floor(rnd() * list.length), 1)[0];
  for (const cat of Object.keys(DECK_TARGET)) {
    const list = poolOf(cat);
    while (have[cat] < DECK_TARGET[cat] && ids.length < RULES.DECK_SIZE && list.length) {
      ids.push(takeRandom(list).id);
      have[cat] += 1;
    }
  }
  const rest = pool.filter((c) => !ids.includes(c.id));
  while (ids.length < RULES.DECK_SIZE && rest.length) ids.push(takeRandom(rest).id);
  return ids;
}

export function randomDeck(s) {
  return autoFillDeck([], () => rand(s));
}

export function randomPassive(s) {
  const keys = Object.keys(PASSIVES);
  return keys[Math.floor(rand(s) * keys.length)];
}
