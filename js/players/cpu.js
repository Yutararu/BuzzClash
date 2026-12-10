// CPUプレイヤー。エンジンを複製して先読み(モンテカルロ)し、評価値の高い手を選ぶ。
//   easy   … ほぼランダム
//   normal … 1枚ずつ、使うと評価が上がるカードを貪欲に選ぶ
//   hard   … 2枚の組み合わせ(順番込み)まで読んで、ターン全体で一番良い手を選ぶ
import { CARD_MAP, CARDS } from '../data/cards.js';
import { STATUS } from '../data/effects.js';
import { RULES } from '../config.js';
import { applyActionMutable, getLegalActions, canSwap, swapCandidates, unusedIds } from '../engine/rules.js';

export const CPU_LEVELS = {
  easy: { label: 'やさしい', samples: 0 },
  normal: { label: 'ふつう', samples: 4 },
  hard: { label: 'つよい', samples: 5 },
};

const liteClone = (s, seed) => { const c = structuredClone({ ...s, log: [] }); c.rng = seed >>> 0; return c; };

function statusValue(list, own) {
  let v = 0;
  for (const e of list) {
    const d = STATUS[e.id];
    let x = 0;
    if (d.atk) x += 70 * Math.abs(d.atk.v);
    if (d.take) x += 60 * Math.abs(d.take.v);
    if (d.crit) x += 25 * Math.abs(d.crit);
    if (d.hit) x += 80 * Math.abs(d.hit);
    if (d.pierce) x += 10;
    if (d.invisible) x += 45;
    if (d.counter) x += 30 * d.counter;
    if (d.dummy) x += (e.hp || 0) * 0.45;
    if (d.noAttack) x += 40;
    if (d.fragile) x += 25;
    if (d.shock) x += 30;
    if (d.dot) x += d.dot * Math.min(e.turns, 3) * 0.9;
    const mult = d.dot ? 1 : Math.min(e.turns, 2);
    const sign = (d.kind === 'buff') === own ? 1 : 0; // 自分のバフ/相手のデバフだけ加点
    v += x * mult * sign;
  }
  return v;
}

function reserveValue(p) {
  let v = 0;
  for (const id of unusedIds(p)) {
    const c = CARD_MAP.get(id);
    const fx = c.fx[0];
    if (c.cat === 'atk') v += fx.n * 0.22;
    else if (c.cat === 'heal') v += fx.n * 0.12;
    else if (c.cat === 'def') v += fx.n * 0.1;
    else v += 6;
  }
  return v;
}

/** 状態の評価値(me から見て高いほど良い) */
export function evaluate(s, me) {
  if (s.phase === 'over') return s.winner === me ? 1e5 : -1e5;
  const A = s.players[me];
  const B = s.players[1 - me];
  let v = (s.wins[me] - s.wins[1 - me]) * 700;
  v += A.hp - B.hp;
  v += A.sp * 0.3 - B.sp * 0.1;
  v += statusValue(A.effects, true) + statusValue(B.effects, false);
  v += Math.min(A.guard, 70) * 0.7;
  v += reserveValue(A) - reserveValue(B) * 0.5;
  if (A.hp < 120) v -= (120 - A.hp) * 0.8; // 瀕死は危険
  return v;
}

function simulate(s, me, actions, samples, seed) {
  let total = 0;
  for (let i = 0; i < samples; i++) {
    const c = liteClone(s, seed + i * 7919);
    try { actions.forEach((a) => applyActionMutable(c, a)); } catch { return -Infinity; }
    total += evaluate(c, me);
  }
  return total / samples;
}

/** 自分のプランを実行 → ターン終了 → 相手が(未使用かもしれない)攻撃カードで返してくる、までを読んだ評価 */
function simulateWithReply(s, me, plan, samples, seed, rnd) {
  let total = 0;
  for (let i = 0; i < samples; i++) {
    const c = liteClone(s, seed + i * 7919);
    try {
      plan.forEach((a) => applyActionMutable(c, a));
      if (c.phase === 'battle' && c.active === me) applyActionMutable(c, { type: 'END_TURN', player: me });
    } catch { return -Infinity; }
    let worst = evaluate(c, me);
    if (c.phase === 'battle' && c.active !== me) {
      const opp = c.players[c.active];
      const pool = CARDS.filter((x) => x.cat === 'atk' && !opp.used.includes(x.id) && x.cost <= opp.sp);
      for (let k = 0; k < 3 && pool.length; k++) {
        const card = pool[Math.floor(rnd() * pool.length)];
        const d = liteClone(c, seed + 31 * k + i);
        try { applyActionMutable(d, { type: 'PLAY_CARD', player: c.active, cardId: card.id }); } catch { continue; }
        worst = Math.min(worst, evaluate(d, me));
      }
    }
    total += worst;
  }
  return total / samples;
}

export class CpuPlayer {
  constructor(level = 'normal', seed = 1) {
    this.level = level;
    this.seed = seed >>> 0;
    this.queue = [];
  }

  _rand() {
    this.seed = (this.seed + 0x6d2b79f5) | 0;
    let t = Math.imul(this.seed ^ (this.seed >>> 15), 1 | this.seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** 次にとる行動を1つ返す。ターン終了も1つの行動 */
  next(s, me) {
    const swap = this._swap(s, me);
    if (swap) { this.queue = []; return swap; }
    if (this.queue.length) {
      const a = this.queue[0];
      const legal = getLegalActions(s, me);
      if (a.type === 'END_TURN' || legal.some((l) => l.type === a.type && l.cardId === a.cardId)) return this.queue.shift();
      this.queue = [];
    }
    const plan = this.level === 'easy' ? this._easy(s, me)
      : this.level === 'normal' ? this._normal(s, me) : this._hard(s, me);
    this.queue = plan;
    return this.queue.shift();
  }

  _swap(s, me) {
    if (!canSwap(s, me).ok) return null;
    if (this.level === 'easy' && this._rand() < 0.5) return null;
    const pool = swapCandidates(s, me).map((id) => CARD_MAP.get(id)).filter((c) => c.cat === 'atk');
    const sp = s.players[me].sp;
    const afford = pool.filter((c) => c.cost <= sp);
    const list = afford.length ? afford : pool;
    list.sort((a, b) => b.fx[0].n / b.cost - a.fx[0].n / a.cost || b.fx[0].n - a.fx[0].n);
    return { type: 'SWAP_CARD', player: me, takeId: list[0].id };
  }

  _easy(s, me) {
    const plan = [];
    const c = liteClone(s, this.seed);
    for (let i = 0; i < RULES.PLAYS_PER_TURN; i++) {
      const legal = getLegalActions(c, me).filter((a) => a.type === 'PLAY_CARD');
      if (!legal.length || (i > 0 && this._rand() < 0.3)) break;
      const a = legal[Math.floor(this._rand() * legal.length)];
      plan.push(a);
      applyActionMutable(c, a);
    }
    plan.push({ type: 'END_TURN', player: me });
    return plan;
  }

  _normal(s, me) {
    const samples = CPU_LEVELS.normal.samples;
    const plan = [];
    const c = liteClone(s, this.seed);
    for (let i = 0; i < RULES.PLAYS_PER_TURN; i++) {
      const base = evaluate(c, me);
      let best = null;
      let bestV = base + 1;
      for (const a of getLegalActions(c, me)) {
        if (a.type !== 'PLAY_CARD') continue;
        const v = simulate(c, me, [a], samples, this.seed + i);
        if (v > bestV) { bestV = v; best = a; }
      }
      if (!best) break;
      plan.push(best);
      applyActionMutable(c, best);
    }
    plan.push({ type: 'END_TURN', player: me });
    return plan;
  }

  _hard(s, me) {
    const samples = CPU_LEVELS.hard.samples;
    const legal = getLegalActions(s, me).filter((a) => a.type === 'PLAY_CARD');
    // まず1枚ずつ採点して、区分ごとに有望なものだけ残す
    const scored = legal.map((a) => ({ a, v: simulate(s, me, [a], 2, this.seed) }));
    const byCat = {};
    for (const x of scored) (byCat[CARD_MAP.get(x.a.cardId).cat] ||= []).push(x);
    const top = [];
    for (const list of Object.values(byCat)) top.push(...list.sort((p, q) => q.v - p.v).slice(0, 5).map((x) => x.a));
    const plans = [[]];
    for (const a of top) plans.push([a]);
    for (let i = 0; i < top.length; i++) {
      for (let j = 0; j < top.length; j++) {
        if (i !== j && CARD_MAP.get(top[i].cardId).cat !== CARD_MAP.get(top[j].cardId).cat) plans.push([top[i], top[j]]);
      }
    }
    const rnd = () => this._rand();
    let best = [];
    let bestV = simulateWithReply(s, me, [], samples, this.seed + 17, rnd) + 1; // 何も使わない場合
    for (const p of plans) {
      if (!p.length) continue;
      const v = simulateWithReply(s, me, p, samples, this.seed + 17, rnd);
      if (v > bestV) { bestV = v; best = p; }
    }
    return [...best, { type: 'END_TURN', player: me }];
  }
}
