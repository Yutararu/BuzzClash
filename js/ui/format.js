// ログ(イベント)を日本語の1行にする。+ ダメージ表示などの演出に使う情報を取り出す。
import { CARD_MAP } from '../data/cards.js';
import { STATUS, PASSIVES } from '../data/effects.js';

/** ev: エンジンのログ1件 / ctx: { names:[n0,n1], me } */
export function formatEvent(ev, ctx) {
  const nm = (i) => (i === ctx.me ? 'あなた' : ctx.names[i]);
  const tag = (...t) => t.filter(Boolean).join(' ');
  switch (ev.t) {
    case 'round_start': return { cls: 'sys', text: `ラウンド${ev.round} 開始(先攻: ${nm(ev.first)})` };
    case 'turn_start': return { cls: 'turn', text: `${nm(ev.p)}のターン` };
    case 'play': {
      const c = CARD_MAP.get(ev.card);
      return { cls: `play ${ev.p === ctx.me ? 'mine' : 'theirs'}`, text: `${nm(ev.p)}が「${c.name}」を使った`, sub: `${ev.el}属性 / SP-${ev.cost}` };
    }
    case 'attack': {
      const target = 1 - ev.by;
      if (ev.miss) return { cls: 'miss', text: '攻撃は外れた!' };
      if (ev.absorbed != null) return { cls: 'good', text: `${nm(target)}は攻撃を吸収して${ev.absorbed}回復!` };
      if (ev.reflected != null) return { cls: 'hit', text: `反射された! ${nm(ev.by)}が${ev.reflected}ダメージ` };
      if (ev.nullified) return { cls: 'miss', text: `${nm(target)}は透明で攻撃を無効にした` };
      if (ev.countered != null) return { cls: 'hit', text: `カウンタ! ${nm(ev.by)}が${ev.countered}ダメージ` };
      const notes = tag(ev.weak && '弱点!', ev.resist && '耐性', ev.crit && 'クリティカル!',
        ev.guarded ? `防御-${ev.guarded}` : '', ev.dummy ? `ダミーが${ev.dummy}肩代わり` : '');
      return { cls: ev.dmg > 0 ? 'hit' : 'miss', text: `${nm(target)}に${ev.dmg}ダメージ`, sub: notes };
    }
    case 'guard': return { cls: 'good', text: `${nm(ev.p)}は次の攻撃を${ev.n}軽減する` };
    case 'heal': return { cls: 'good', text: `${nm(ev.p)}のHPが${ev.n}回復` };
    case 'status': return { cls: STATUS[ev.id].kind === 'buff' ? 'good' : 'bad', text: `${nm(ev.p)}に「${STATUS[ev.id].name}」${ev.turns ? `(${ev.turns}ターン)` : ''}` };
    case 'cleanse': return { cls: 'good', text: ev.id === 'resist' ? `${nm(ev.p)}のデバフが消えた` : `${nm(ev.p)}のバフが消えた` };
    case 'burn': return { cls: 'bad', text: `${nm(ev.p)}は炎上で${ev.dmg}ダメージ` };
    case 'swap': return { cls: 'sys', text: `${nm(ev.p)}はデッキのカードを1枚入れ替えた` };
    case 'passive': return { cls: 'good', text: `${nm(ev.p)}のパッシブ「${PASSIVES[ev.id].name}」が発動` };
    case 'round_end': return { cls: 'sys', text: `ラウンド終了: ${nm(ev.winner)}が獲得${ev.reason === 'timeout' ? '(ターン上限のためHPの割合で判定)' : ev.reason === 'stalemate' ? '(使えるカードがなくなったためHPの割合で判定)' : ''}` };
    case 'match_end': return { cls: 'sys', text: `対戦終了: ${nm(ev.winner)}の勝利` };
    default: return null;
  }
}

/** HPバーの横に浮かべる数値。[{p: プレイヤー番号, text, kind:'dmg'|'heal'}] */
export function floatersFor(ev) {
  const out = [];
  if (ev.t === 'attack') {
    if (ev.dmg > 0) out.push({ p: 1 - ev.by, text: `-${ev.dmg}`, kind: 'dmg', crit: !!ev.crit });
    if (ev.absorbed) out.push({ p: 1 - ev.by, text: `+${ev.absorbed}`, kind: 'heal' });
    if (ev.reflected) out.push({ p: ev.by, text: `-${ev.reflected}`, kind: 'dmg' });
    if (ev.countered) out.push({ p: ev.by, text: `-${ev.countered}`, kind: 'dmg' });
    if (ev.miss) out.push({ p: 1 - ev.by, text: 'MISS', kind: 'miss' });
  } else if (ev.t === 'heal' && ev.n > 0) out.push({ p: ev.p, text: `+${ev.n}`, kind: 'heal' });
  else if (ev.t === 'burn') out.push({ p: ev.p, text: `-${ev.dmg}`, kind: 'dmg' });
  return out;
}
