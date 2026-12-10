// ゲーム進行。UI・通信から独立した純粋なルール処理。
//   createMatch(opts)            … 対戦の初期状態を作る
//   applyAction(state, action)   … 行動を適用した新しい state を返す(不正な行動は RuleError)
//   getLegalActions(state, pi)   … 今できる行動の一覧
// 行動: {type:'PLAY_CARD', player, cardId} / {type:'SWAP_CARD', player, takeId} / {type:'END_TURN', player}
import { RULES } from '../config.js';
import { CARD_MAP, CARDS } from '../data/cards.js';
import { PASSIVES } from '../data/effects.js';
import { rand, randInt } from './rng.js';
import { emit, applyStatus, tickStatuses, noAttack } from './status.js';
import { resolveAttack, healPlayer } from './combat.js';

export class RuleError extends Error {
  constructor(code, message) { super(message || code); this.code = code; }
}

/** 消費SP(将来 CLV でカードごとに下げる予定の差し込み口) */
export const cardCost = (card) => card.cost;

export function createMatch({ players, seed }) {
  const s = {
    v: 1, rng: seed >>> 0, round: 0, wins: [0, 0], active: 0, first: 0, turn: 0,
    phase: 'battle', winner: null, log: [],
    players: players.map((p) => ({
      name: p.name, deck: p.deck.slice(), owned: (p.owned || CARDS.map((c) => c.id)).slice(), used: [], passive: p.passive || null,
      hp: RULES.HP_MAX, sp: RULES.SP_MAX, el: null, effects: [], guard: 0,
      plays: [], slots: 0, swapped: false, lastStand: false,
    })),
  };
  startRound(s, rand(s) < 0.5 ? 0 : 1);
  return s;
}

function startRound(s, first) {
  s.round += 1;
  s.first = first;
  s.active = first;
  s.turn = 1;
  s.players.forEach((p) => {
    p.hp = RULES.HP_MAX; p.sp = RULES.SP_MAX; p.el = null; p.effects = []; p.guard = 0;
    p.plays = []; p.slots = 0; p.swapped = false; p.lastStand = false;
  });
  emit(s, { t: 'round_start', round: s.round, first });
  if (RULES.AUTO_PASSIVE_EVERY_ROUND || s.round === 1) {
    s.players.forEach((p, i) => {
      const ps = p.passive && PASSIVES[p.passive];
      if (ps?.auto) ps.auto.forEach(([id, t]) => applyStatus(s, i, id, t));
    });
  }
  startTurn(s, true);
}

function startTurn(s, firstOfRound) {
  const pi = s.active;
  const p = s.players[pi];
  p.plays = []; p.slots = 0; p.swapped = false;
  if (!firstOfRound) p.sp = Math.min(RULES.SP_MAX, p.sp + RULES.SP_REGEN);
  emit(s, { t: 'turn_start', p: pi, turn: s.turn, sp: p.sp });
  for (const e of p.effects) {
    if (e.id === 'burn') {
      p.hp -= RULES.BURN_DAMAGE;
      emit(s, { t: 'burn', p: pi, dmg: RULES.BURN_DAMAGE });
    }
  }
  afterHpChange(s);
}

function afterHpChange(s) {
  s.players.forEach((p, i) => {
    const ps = p.passive && PASSIVES[p.passive];
    if (ps?.laststand && !p.lastStand && p.hp > 0 && p.hp < RULES.HP_MAX * RULES.LAST_STAND_RATIO) {
      p.lastStand = true;
      applyStatus(s, i, 'heatup', RULES.LAST_STAND_TURNS);
      applyStatus(s, i, 'protection', RULES.LAST_STAND_TURNS);
      emit(s, { t: 'passive', p: i, id: p.passive });
    }
  });
  const [a, b] = s.players;
  if (s.phase !== 'battle') return;
  if (a.hp <= 0 || b.hp <= 0) {
    const loser = a.hp <= 0 && b.hp <= 0 ? s.active : a.hp <= 0 ? 0 : 1;
    finishRound(s, 1 - loser, 'ko');
  }
}

function finishRound(s, winner, reason) {
  s.wins[winner] += 1;
  emit(s, { t: 'round_end', winner, wins: s.wins.slice(), reason });
  if (s.wins[winner] >= RULES.WINS_TO_MATCH) {
    s.phase = 'over';
    s.winner = winner;
    emit(s, { t: 'match_end', winner });
  } else {
    startRound(s, 1 - winner); // ラウンドを落とした側が先攻
  }
}

/** HPが多い方(同じならランダム)。タイムアウト・手詰まりのときの判定 */
function winnerByHp(s) {
  const [a, b] = s.players;
  return a.hp === b.hp ? (rand(s) < 0.5 ? 0 : 1) : a.hp > b.hp ? 0 : 1;
}

/** もう攻撃できる見込みがない(攻撃カードも、入れ替えの元になる未使用カードもない) */
const cannotAttackAnymore = (p) => unusedIds(p).length === 0;

function endTurn(s) {
  const pi = s.active;
  tickStatuses(s.players[pi]);
  s.players[1 - pi].guard = 0; // 相手の防御カードの効果は、こちらのターンが終わると切れる
  s.turn += 1;
  // どちらも使えるカードが残っていないラウンドは、待たずにHPの割合で決着
  if (s.players.every(cannotAttackAnymore)) { finishRound(s, winnerByHp(s), 'stalemate'); return; }
  if (s.turn > RULES.TURN_LIMIT * 2) { finishRound(s, winnerByHp(s), 'timeout'); return; }
  s.active = 1 - pi;
  startTurn(s, false);
}

export const unusedIds = (p) => p.deck.filter((id) => !p.used.includes(id));

/** カードを使えるか。使えない理由も返す(UIの表示用) */
export function canPlay(s, pi, card) {
  const p = s.players[pi];
  if (s.phase !== 'battle') return { ok: false, reason: '対戦は終了しています' };
  if (s.active !== pi) return { ok: false, reason: '相手のターンです' };
  if (!p.deck.includes(card.id)) return { ok: false, reason: 'デッキに入っていません' };
  if (p.used.includes(card.id)) return { ok: false, reason: '使用済み' };
  if (p.slots >= RULES.PLAYS_PER_TURN) return { ok: false, reason: 'このターンはもう使えません' };
  if (p.plays.includes(card.cat)) return { ok: false, reason: '同じ区分は1ターンに1枚まで' };
  if (card.cat === 'atk' && noAttack(p)) return { ok: false, reason: '氷結中は攻撃できません' };
  if (p.sp < cardCost(card)) return { ok: false, reason: 'SPが足りません' };
  return { ok: true };
}

/** 攻撃カードを使い切ったときだけ、デッキの未使用1枚(ランダム)と持ちカード1枚を交換できる */
export function canSwap(s, pi) {
  const p = s.players[pi];
  if (s.phase !== 'battle' || s.active !== pi) return { ok: false, reason: '自分のターンではありません' };
  const left = unusedIds(p);
  if (left.some((id) => CARD_MAP.get(id).cat === 'atk')) return { ok: false, reason: '攻撃カードが残っています' };
  if (left.length === 0) return { ok: false, reason: '入れ替えるカードがありません' };
  if (swapCandidates(s, pi).length === 0) return { ok: false, reason: '入れ替えに使える持ちカードがありません' };
  if (p.swapped) return { ok: false, reason: '入れ替えは1ターンに1回です' };
  if (p.slots >= RULES.PLAYS_PER_TURN) return { ok: false, reason: 'このターンはもう使えません' };
  return { ok: true };
}

/** 持っているカードのうち、デッキに入っていないもの(入れ替えの候補) */
export const swapCandidates = (s, pi) => s.players[pi].owned.filter((id) => !s.players[pi].deck.includes(id));

export function getLegalActions(s, pi) {
  if (s.phase !== 'battle' || s.active !== pi) return [];
  const acts = [];
  for (const id of s.players[pi].deck) {
    if (canPlay(s, pi, CARD_MAP.get(id)).ok) acts.push({ type: 'PLAY_CARD', player: pi, cardId: id });
  }
  acts.push({ type: 'END_TURN', player: pi });
  return acts;
}

/** state を直接書き換える版(AIの先読み用)。通常は applyAction を使う */
export function applyActionMutable(s, action) {
  if (s.phase !== 'battle') throw new RuleError('over', '対戦は終了しています');
  const pi = action.player;
  if (pi !== s.active) throw new RuleError('turn', '相手のターンです');
  const p = s.players[pi];

  if (action.type === 'END_TURN') { endTurn(s); return s; }

  if (action.type === 'SWAP_CARD') {
    const chk = canSwap(s, pi);
    if (!chk.ok) throw new RuleError('swap', chk.reason);
    if (!CARD_MAP.has(action.takeId) || p.deck.includes(action.takeId) || !p.owned.includes(action.takeId)) throw new RuleError('swap', 'そのカードは選べません');
    const left = unusedIds(p);
    const out = left[randInt(s, 0, left.length - 1)];
    p.deck[p.deck.indexOf(out)] = action.takeId;
    p.slots += 1;
    p.swapped = true;
    emit(s, { t: 'swap', p: pi });
    return s;
  }

  if (action.type === 'PLAY_CARD') {
    const card = CARD_MAP.get(action.cardId);
    if (!card) throw new RuleError('card', '不明なカードです');
    const chk = canPlay(s, pi, card);
    if (!chk.ok) throw new RuleError('play', chk.reason);
    const cost = cardCost(card);
    p.sp -= cost;
    p.used.push(card.id);
    p.plays.push(card.cat);
    p.slots += 1;
    emit(s, { t: 'play', p: pi, card: card.id, el: card.el, cost });

    let through = true;
    for (const fx of card.fx) {
      if (fx.k === 'dmg') {
        through = resolveAttack(s, pi, card, fx.n).through;
      } else if (fx.k === 'guard') {
        p.guard += fx.n;
        emit(s, { t: 'guard', p: pi, n: fx.n });
      } else if (fx.k === 'heal') {
        emit(s, { t: 'heal', p: pi, n: healPlayer(p, fx.n) });
      } else if (fx.k === 'status') {
        if (card.cat === 'atk' && fx.to === 'enemy' && !through) continue; // 攻撃が届かなければおまけ効果なし
        applyStatus(s, fx.to === 'self' ? pi : 1 - pi, fx.id, fx.t);
      }
    }
    p.el = card.el;
    afterHpChange(s);
    return s;
  }
  throw new RuleError('action', '不明な行動です');
}

export function applyAction(state, action) {
  return applyActionMutable(structuredClone(state), action);
}
