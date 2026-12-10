// ダメージ計算。流れ: 命中 → 与ダメ倍率 → クリティカル → 属性相性 → 被ダメ倍率
//                     → 透明/カウンタ → 防御カードの軽減 → ダミー → HP
import { RULES } from '../config.js';
import { ELEMENT_TABLE, GROUP_OF } from '../data/elements.js';
import { STATUS, PASSIVES } from '../data/effects.js';
import { rand } from './rng.js';
import { emit, hasStatus, hasDebuff } from './status.js';

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const inGroup = (g, grp) => g === 'all' || g === grp;

export function healPlayer(p, n) {
  const before = p.hp;
  p.hp = Math.min(RULES.HP_MAX, p.hp + n);
  return p.hp - before;
}

/** 攻撃1回の解決。戻り値 through=相手に届いた(おまけ効果を付与してよい) */
export function resolveAttack(s, ai, card, baseDmg) {
  const A = s.players[ai];
  const D = s.players[1 - ai];
  const el = card.el;
  const grp = GROUP_OF[el];
  const ev = { t: 'attack', by: ai, card: card.id, el, base: baseDmg, dmg: 0 };

  // --- 命中 ---
  let hit = RULES.BASE_HIT;
  for (const e of A.effects) {
    const st = STATUS[e.id];
    if (st.hit) hit += st.hit;
    if (st.shock) hit += RULES.SHOCK_SELF_HIT;
  }
  if (hasStatus(D, 'shock')) hit += RULES.SHOCK_ENEMY_HIT;
  if (rand(s) >= clamp(hit, 0.2, 1)) {
    ev.miss = true;
    emit(s, ev);
    return { through: false, dmg: 0 };
  }

  // --- 与ダメージ倍率 ---
  let m = 1;
  const pa = A.passive ? PASSIVES[A.passive] : null;
  if (pa?.atk) m *= 1 + pa.atk;
  if (pa?.pursuit && hasDebuff(D)) m *= 1 + pa.pursuit;
  let crit = RULES.BASE_CRIT;
  for (const e of A.effects) {
    const st = STATUS[e.id];
    if (st.atk && inGroup(st.atk.g, grp)) m *= 1 + st.atk.v;
    if (st.crit) crit += st.crit;
  }
  if (rand(s) < clamp(crit, 0, 1)) {
    m *= RULES.CRIT_MULT;
    ev.crit = true;
  }
  let dmg = baseDmg * m;

  // --- 属性相性(相手の現在の属性 = 最後に使ったカードの属性) ---
  const tbl = D.el ? ELEMENT_TABLE[D.el] : null;
  if (tbl) {
    if (tbl.absorb === el) {
      ev.absorbed = healPlayer(D, Math.round(dmg));
      emit(s, ev);
      return { through: false, dmg: 0 };
    }
    if (tbl.reflect === el) {
      ev.reflected = Math.round(dmg);
      A.hp -= ev.reflected;
      emit(s, ev);
      return { through: false, dmg: 0 };
    }
    if (tbl.weak === el) {
      dmg *= hasStatus(D, 'fragile') ? RULES.FRAGILE_WEAK_MULT : RULES.WEAK_MULT;
      ev.weak = true;
    } else if (tbl.resist === el && !hasStatus(A, 'pierce')) {
      dmg *= RULES.RESIST_MULT;
      ev.resist = true;
    }
  }

  // --- 被ダメージ倍率 ---
  const pd = D.passive ? PASSIVES[D.passive] : null;
  if (pd?.def) dmg *= 1 - pd.def;
  for (const e of D.effects) {
    const st = STATUS[e.id];
    if (st.take && inGroup(st.take.g, grp)) dmg *= 1 + st.take.v;
  }
  dmg = Math.max(0, Math.round(dmg));

  // --- 透明 / カウンタ ---
  if (hasStatus(D, 'invisible')) {
    ev.nullified = true;
    emit(s, ev);
    return { through: false, dmg: 0 };
  }
  const ctr = D.effects.find((e) => STATUS[e.id].counter);
  if (ctr) {
    ev.countered = Math.round(dmg * STATUS[ctr.id].counter);
    A.hp -= ev.countered;
    emit(s, ev);
    return { through: false, dmg: 0 };
  }

  // --- 防御カードの軽減 → ダミー ---
  if (D.guard > 0) {
    const cut = Math.min(dmg, D.guard);
    dmg -= cut;
    ev.guarded = cut;
  }
  const dummy = D.effects.find((e) => e.id === 'dummy');
  if (dummy && dmg > 0) {
    const take = Math.min(dmg, dummy.hp);
    dummy.hp -= take;
    dmg -= take;
    ev.dummy = take;
    if (dummy.hp <= 0) D.effects = D.effects.filter((e) => e !== dummy);
  }
  D.hp -= dmg;
  ev.dmg = dmg;
  emit(s, ev);
  return { through: true, dmg };
}
