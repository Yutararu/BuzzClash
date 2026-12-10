// ゴールドと所持カードの売買。data は storage.js の loadData() が返すオブジェクト(呼び出し側で save する)。
import { priceOf } from '../data/shop.js';

export const isOwned = (data, cardId) => data.owned.includes(cardId);

export function buyCard(data, card) {
  if (isOwned(data, card.id)) return { ok: false, reason: 'すでに持っています' };
  const price = priceOf(card);
  if (data.gold < price) return { ok: false, reason: `ゴールドが足りません(あと${price - data.gold}G)` };
  data.gold -= price;
  data.owned.push(card.id);
  return { ok: true, price };
}

export function addGold(data, amount) {
  data.gold += Math.max(0, Math.floor(amount));
  return data.gold;
}
