// カードの詳細ダイアログ: カード本体 + 元ネタ + その属性の相性。
import { h } from '../dom.js';
import { modal } from '../overlay.js';
import { ORIGINS } from '../../data/origins.js';
import { ELEMENT_TABLE } from '../../data/elements.js';
import { cardEl } from './card.js';
import { elChip } from './elementInfo.js';

export const originOf = (card) => ORIGINS[card.id] || null;

export function originBlock(card) {
  const o = originOf(card);
  return h('section', { class: 'origin' },
    h('h3', null, '元ネタ', o?.v ? h('small', null, o.v) : null),
    o ? h('p', { class: 'origin-text' }, o.t) : h('p', { class: 'muted' }, 'このカードの元ネタは、まだ登録されていません。'),
    o?.u ? h('a', { class: 'btn small', href: o.u, target: '_blank', rel: 'noopener noreferrer' }, '参考動画を見る(外部サイト)') : null);
}

export function showCardDetail(card) {
  const t = ELEMENT_TABLE[card.el];
  const rels = [['weak', '弱点'], ['resist', '耐性'], ['absorb', '吸収'], ['reflect', '反射']];
  const relBox = h('div', { class: 'rel-mini' }, rels.map(([k, label]) => h('div', { class: `rel-row mini rel-${k}` }, h('b', null, label), elChip(t[k]))));
  modal({
    title: card.name, cls: 'detail',
    body: h('div', { class: 'detail-body' },
      h('div', { class: 'detail-card' }, cardEl(card)),
      h('div', { class: 'detail-side' },
        originBlock(card),
        h('section', { class: 'origin' },
          h('h3', null, `使うと「${card.el}」属性になる`),
          h('p', { class: 'muted small' }, 'そのあと相手の攻撃を受けるときの相性です。'),
          relBox))),
    actions: [{ label: '閉じる', primary: true }],
  });
}
