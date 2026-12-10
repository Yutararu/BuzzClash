// データの整合性チェック。カードや効果を編集したら実行してください: node tools/check-data.mjs
import assert from 'node:assert/strict';
import { CARDS } from '../js/data/cards.js';
import { STATUS, PASSIVES } from '../js/data/effects.js';
import { ELEMENT_TABLE, ELEMENTS, GROUP_OF, ELEMENT_COLOR } from '../js/data/elements.js';
import { ORIGINS } from '../js/data/origins.js';
import { STARTER_IDS } from '../js/data/starter.js';
import { priceOf, rewardFor } from '../js/data/shop.js';
import { ECONOMY } from '../js/config.js';

assert.equal(CARDS.length, 200, 'カードは200種');
assert.equal(new Set(CARDS.map((c) => c.id)).size, 200, 'IDの重複なし');
assert.equal(new Set(CARDS.map((c) => c.name)).size, CARDS.filter((c, i, a) => a.findIndex((x) => x.name === c.name) === i).length);
const cnt = (cat) => CARDS.filter((c) => c.cat === cat).length;
assert.deepEqual([cnt('atk'), cnt('def'), cnt('heal'), cnt('spc')], [80, 40, 30, 50], '配分 攻80/守40/治30/特50');

for (const el of ELEMENTS) {
  const t = ELEMENT_TABLE[el];
  for (const k of ['weak', 'resist', 'absorb', 'reflect']) assert.ok(ELEMENT_TABLE[t[k]], `${el}.${k}=${t[k]} が表にない`);
  assert.ok(GROUP_OF[el] && ELEMENT_COLOR[el], `${el} のグループ/色`);
  assert.notEqual(new Set([t.weak, t.resist, t.absorb, t.reflect]).size < 4, true, `${el}: 同じ属性が複数の役割に入っている`);
}
assert.equal(ELEMENTS.length, 16);

const usedStatus = new Set();
for (const c of CARDS) {
  assert.ok(['atk', 'def', 'heal', 'spc'].includes(c.cat), c.id);
  assert.ok(ELEMENT_TABLE[c.el], `${c.id} 属性 ${c.el}`);
  assert.ok(c.r >= 1 && c.r <= 6 && c.cost > 0, c.id);
  assert.ok(c.fx.length > 0, c.id);
  const kinds = c.fx.map((f) => f.k);
  if (c.cat === 'atk') assert.equal(kinds[0], 'dmg', `${c.id} 攻撃カードは dmg から始まる`);
  if (c.cat === 'def') assert.equal(kinds[0], 'guard', c.id);
  if (c.cat === 'heal') assert.equal(kinds[0], 'heal', c.id);
  for (const f of c.fx) {
    if (f.k === 'status') {
      assert.ok(STATUS[f.id], `${c.id} 未定義の効果 ${f.id}`);
      assert.ok(['self', 'enemy'].includes(f.to), c.id);
      if (!STATUS[f.id].instant && !STATUS[f.id].rand) assert.ok(f.t >= 1, `${c.id} ターン数`);
      usedStatus.add(f.id);
    } else assert.ok(['dmg', 'guard', 'heal'].includes(f.k) && f.n > 0, `${c.id} ${f.k}`);
  }
}
const ids = new Set(CARDS.map((c) => c.id));
for (const [id, o] of Object.entries(ORIGINS)) {
  assert.ok(ids.has(id), `元ネタのカードID ${id} が存在しない`);
  assert.ok(o.t && typeof o.t === 'string', `${id} の説明が空`);
  assert.ok(!o.u || o.u.startsWith('https://'), `${id} のURLは https のみ`);
}
const noOrigin = CARDS.filter((c) => !ORIGINS[c.id]).map((c) => c.name);
console.log(`元ネタ: ${Object.keys(ORIGINS).length}/${CARDS.length}枚登録`, noOrigin.length ? `(未登録: ${noOrigin.join(' / ')})` : '');
const unused = Object.keys(STATUS).filter((id) => !usedStatus.has(id));
console.log(`OK: カード${CARDS.length}種 / 効果${Object.keys(STATUS).length}種のうちカードで使用 ${usedStatus.size}種 / パッシブ${Object.keys(PASSIVES).length}種`);
if (unused.length) console.log('カードに割り当てられていない効果:', unused.join(', '));
const by = {};
for (const c of CARDS) { const k = `${c.cat}☆${c.r}`; (by[k] ||= []).push(c); }
for (const cat of ['atk', 'def', 'heal', 'spc']) {
  console.log(cat.padEnd(5), [1, 2, 3, 4, 5, 6].map((r) => { const l = by[`${cat}☆${r}`] || []; return l.length ? `☆${r}:${l.length}枚/SP${Math.min(...l.map((c) => c.cost))}-${Math.max(...l.map((c) => c.cost))}` : ''; }).filter(Boolean).join('  '));
}

// ---- 基本デッキ・ショップ ----
assert.equal(STARTER_IDS.length, 50, '基本デッキは50枚');
assert.equal(new Set(STARTER_IDS).size, 50, '基本デッキに重複なし');
for (const id of STARTER_IDS) assert.ok(ids.has(id), `基本デッキのID ${id} が存在しない`);
const starterCat = (cat) => STARTER_IDS.filter((id) => CARDS.find((c) => c.id === id).cat === cat).length;
const starterMax = Math.max(...STARTER_IDS.map((id) => CARDS.find((c) => c.id === id).r));
console.log(`基本デッキ: 攻${starterCat('atk')} 守${starterCat('def')} 治${starterCat('heal')} 特${starterCat('spc')} / 最高レア☆${starterMax}`);
for (const c of CARDS) assert.ok(priceOf(c) > 0, `${c.id} の値段`);
for (let r = 1; r < 6; r++) assert.ok(ECONOMY.PRICE[r] < ECONOMY.PRICE[r + 1], '強い(レア度が高い)ほど高い値段');
assert.ok(rewardFor('cpu', true) > rewardFor('cpu', false), 'CPU戦は勝ちの方が多い');
assert.ok(rewardFor('host', true) > rewardFor('cpu', true), 'オンライン勝利はCPU勝利より多い');
const shopCards = CARDS.filter((c) => !STARTER_IDS.includes(c.id));
const total = shopCards.reduce((n, c) => n + priceOf(c), 0);
const byR = [1, 2, 3, 4, 5, 6].map((r) => `☆${r}:${shopCards.filter((c) => c.r === r).length}枚×${ECONOMY.PRICE[r]}G`).join('  ');
console.log(`ショップ: ${shopCards.length}枚、全部買うと${total.toLocaleString('ja-JP')}G`);
console.log('  ' + byR);
console.log(`  CPU戦の勝ち${ECONOMY.REWARD.cpu.win}Gなら全部で約${Math.ceil(total / ECONOMY.REWARD.cpu.win)}勝、オンラインの勝ち${ECONOMY.REWARD.online.win}Gなら約${Math.ceil(total / ECONOMY.REWARD.online.win)}勝`);
