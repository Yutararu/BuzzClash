// バランス確認用: CPU同士を大量に戦わせて統計を出す。 使い方: node tools/simulate.mjs [試合数] [easy|normal|hard]
import { createMatch, applyActionMutable } from '../js/engine/rules.js';
import { randomDeck, randomPassive } from '../js/engine/deck.js';
import { CpuPlayer } from '../js/players/cpu.js';
import { CARD_MAP } from '../js/data/cards.js';
import { STARTER_IDS } from '../js/data/starter.js';

const N = Number(process.argv[2] || 100);
const LV = process.argv[3] || 'normal';
const LV2 = process.argv[4] || LV;
let aWins = 0;
const st = { matches: 0, rounds: 0, turns: [], timeouts: 0, firstWins: 0, firstRoundWins: 0, roundTotal: 0, swaps: 0, endLen: [], cats: {}, miss: 0, atk: 0, crit: 0, weak: 0, resist: 0, absorb: 0, reflect: 0, spEmpty: 0, turnsNoPlay: 0, turnsAll: 0, dmgPerAtk: 0, hpAtRoundEnd: [], byRound: {} };
const cardStat = new Map();
const t0 = Date.now();
for (let m = 0; m < N; m++) {
  const rs = { rng: 1000 + m * 31, log: [] };
  // DECKS=starter なら、基本デッキ同士(CPU戦と同じミラー)で確認する
  const decks = process.env.DECKS === 'starter' ? [STARTER_IDS.slice(), STARTER_IDS.slice()] : [randomDeck(rs), randomDeck(rs)];
  const pass = [randomPassive(rs), randomPassive(rs)];
  const s = createMatch({ players: [{ name: 'A', deck: decks[0], passive: pass[0] }, { name: 'B', deck: decks[1], passive: pass[1] }], seed: 7000 + m });
  const cpus = [new CpuPlayer(LV, 11 + m), new CpuPlayer(LV2, 99 + m)];
  let guard = 0;
  let curTurnPlays = 0;
  while (s.phase === 'battle' && guard++ < 20000) {
    const a = cpus[s.active].next(s, s.active);
    if (a.type === 'PLAY_CARD') curTurnPlays++;
    if (a.type === 'END_TURN') { st.turnsAll++; if (!curTurnPlays) st.turnsNoPlay++; curTurnPlays = 0; }
    applyActionMutable(s, a);
  }
  st.matches++;
  if (s.winner === 0) aWins++;
  const firstOfMatch = s.log.find((e) => e.t === 'round_start').first;
  if (s.winner === firstOfMatch) st.firstWins++;
  for (const e of s.log) {
    if (e.t === 'round_end') { st.rounds++; const rn = e.wins[0] + e.wins[1]; (st.byRound[rn] ||= { n: 0, to: 0 }).n++; if (e.reason === 'timeout' || e.reason === 'stalemate') { st.timeouts++; st.byRound[rn].to++; } if (e.reason === 'stalemate') st.stale = (st.stale || 0) + 1; }
    if (e.t === 'swap') st.swaps++;
    if (e.t === 'play') { const c = CARD_MAP.get(e.card); st.cats[c.cat] = (st.cats[c.cat] || 0) + 1; const k = cardStat.get(e.card) || { used: 0, won: 0 }; k.used++; if (e.p === s.winner) k.won++; cardStat.set(e.card, k); }
    if (e.t === 'attack') { st.atk++; if (e.miss) st.miss++; if (e.crit) st.crit++; if (e.weak) st.weak++; if (e.resist) st.resist++; if (e.absorbed != null) st.absorb++; if (e.reflected != null) st.reflect++; st.dmgPerAtk += e.dmg; }
  }
  // ラウンドごとの長さ(ターン数)
  let t = 0;
  for (const e of s.log) { if (e.t === 'turn_start') t++; if (e.t === 'round_end') { st.turns.push(t); t = 0; } }
}
const avg = (a) => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1);
const sorted = st.turns.slice().sort((a, b) => a - b);
console.log(`A=${LV} vs B=${LV2}  Aの勝率 ${(100 * aWins / N).toFixed(0)}%`);
console.log(`AI=${LV} 試合=${N} 時間=${((Date.now() - t0) / 1000).toFixed(1)}s`);
console.log(`1試合あたりラウンド数: ${(st.rounds / st.matches).toFixed(2)}  (3〜5)`);
console.log(`1ラウンドの長さ(合計ターン): 平均${avg(st.turns)} 中央値${sorted[sorted.length >> 1]} 最大${sorted[sorted.length - 1]}  タイムアウト率 ${(100 * st.timeouts / st.rounds).toFixed(1)}%`);
console.log('ラウンド順ごとのタイムアウト率:', Object.entries(st.byRound).map(([k, v]) => `${k}R目 ${(100 * v.to / v.n).toFixed(0)}%`).join(' '));
console.log(`手詰まり(カード切れ)で決着したラウンド: ${(100 * (st.stale || 0) / st.rounds).toFixed(1)}%`);
console.log(`先攻(第1ラウンド)の試合勝率: ${(100 * st.firstWins / st.matches).toFixed(1)}%`);
console.log(`1試合の攻撃入れ替え回数: ${(st.swaps / st.matches).toFixed(2)}`);
console.log(`カード使用数 平均/試合:`, Object.fromEntries(Object.entries(st.cats).map(([k, v]) => [k, (v / st.matches).toFixed(1)])));
console.log(`攻撃: ミス${(100 * st.miss / st.atk).toFixed(0)}% クリ${(100 * st.crit / st.atk).toFixed(0)}% 弱点${(100 * st.weak / st.atk).toFixed(0)}% 耐性${(100 * st.resist / st.atk).toFixed(0)}% 吸収${(100 * st.absorb / st.atk).toFixed(1)}% 反射${(100 * st.reflect / st.atk).toFixed(1)}% 平均ダメージ${(st.dmgPerAtk / st.atk).toFixed(1)}`);
console.log(`何も使わずターン終了した割合: ${(100 * st.turnsNoPlay / st.turnsAll).toFixed(0)}%`);
const rows = [...cardStat.entries()].filter(([, v]) => v.used >= 25).map(([id, v]) => ({ id, name: CARD_MAP.get(id).name.slice(0, 12), cat: CARD_MAP.get(id).cat, r: CARD_MAP.get(id).r, cost: CARD_MAP.get(id).cost, used: v.used, wr: v.won / v.used }));
rows.sort((a, b) => b.wr - a.wr);
console.log('使用時勝率 上位:', rows.slice(0, 6).map((r) => `${r.name}(${r.cat}☆${r.r}) ${(100 * r.wr).toFixed(0)}%`).join(' / '));
console.log('使用時勝率 下位:', rows.slice(-6).map((r) => `${r.name}(${r.cat}☆${r.r}) ${(100 * r.wr).toFixed(0)}%`).join(' / '));
