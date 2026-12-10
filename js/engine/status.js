// バフ・デバフの付与と期限管理。
// 期限のルール: turns は「その効果を受けている側のターン終了ごと」に1減る。
// 自分のターン中に自分へ付与した効果は、そのターンの終了では減らない(fresh)。
//   → 自分へのバフ1ターン = 今のターン + 次の自分のターンまで有効(相手の攻撃にも効く)
//   → 相手へのデバフ1ターン = 相手の次のターンが終わるまで有効
import { RULES } from '../config.js';
import { STATUS } from '../data/effects.js';
import { rand, randInt } from './rng.js';

export const emit = (s, ev) => { s.log.push(ev); };

export const hasStatus = (p, id) => p.effects.some((e) => e.id === id);
export const hasDebuff = (p) => p.effects.some((e) => STATUS[e.id].kind === 'debuff');

export function applyStatus(s, targetIdx, id, turns) {
  const def = STATUS[id];
  const p = s.players[targetIdx];
  if (id === 'resist') {
    const removed = p.effects.filter((e) => STATUS[e.id].kind === 'debuff').map((e) => e.id);
    p.effects = p.effects.filter((e) => STATUS[e.id].kind !== 'debuff');
    emit(s, { t: 'cleanse', p: targetIdx, id, removed });
    return;
  }
  if (id === 'dispel') {
    const removed = p.effects.filter((e) => STATUS[e.id].kind === 'buff').map((e) => e.id);
    p.effects = p.effects.filter((e) => STATUS[e.id].kind !== 'buff');
    emit(s, { t: 'cleanse', p: targetIdx, id, removed });
    return;
  }
  if (def.rand) turns = randInt(s, def.rand[0], def.rand[1]);
  const fresh = targetIdx === s.active;
  const old = p.effects.find((e) => e.id === id);
  if (old) {
    old.turns = Math.max(old.turns, turns);
    old.fresh = fresh;
    if (def.dummy) old.hp = RULES.DUMMY_HP;
  } else {
    const e = { id, turns, fresh };
    if (def.dummy) e.hp = RULES.DUMMY_HP;
    p.effects.push(e);
  }
  emit(s, { t: 'status', p: targetIdx, id, turns });
}

/** 自分のターン終了時: 期限を1つ進める */
export function tickStatuses(p) {
  for (const e of p.effects) {
    if (e.fresh) e.fresh = false;
    else e.turns -= 1;
  }
  p.effects = p.effects.filter((e) => e.turns > 0);
}

export const noAttack = (p) => p.effects.some((e) => STATUS[e.id].noAttack);
export { rand };
