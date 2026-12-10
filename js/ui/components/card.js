// カードの見た目。付箋のようなカード(full)と、対戦中の手札タイル(tile)。
import { h } from '../dom.js';
import { CATEGORY, describeCard, fxTokens } from '../../data/effects.js';
import { ELEMENT_COLOR, RELATION_LABEL } from '../../data/elements.js';
import { cardCost } from '../../engine/rules.js';

export const stars = (r) => '★'.repeat(r);

/** 効果の要約(数値は太く、バフ・デバフは「自分/相手」つきの札) */
export function tokensEl(card, cls = 'tok-list') {
  return h('span', { class: cls }, fxTokens(card).map((t) => (t.kind === 'num'
    ? h('span', { class: 'tok num' }, h('b', null, t.n), h('small', null, t.unit))
    : h('span', { class: `tok ${t.kind}` }, h('small', null, t.who), t.text, t.t ? h('small', null, t.t) : null))));
}

/** full: 付箋カード。onClick でタップ操作、onInfo で「元ネタ」ボタン */
export function cardEl(card, opts = {}) {
  const { onClick, selected, rel, onInfo } = opts;
  const cat = CATEGORY[card.cat];
  const label = `${card.name} ${cat.label} ${card.el} 消費SP${cardCost(card)}`;
  const el = h('article', { class: `card${selected ? ' selected' : ''}${opts.picked ? ' picked' : ''}`, 'data-cat': card.cat, 'data-id': card.id, style: { '--el': ELEMENT_COLOR[card.el] }, 'aria-label': onClick ? null : label },
    h('div', { class: 'tape' }, h('span', { class: 'el' }, card.el), rel ? h('span', { class: `rel rel-${rel}` }, RELATION_LABEL[rel]) : null,
      onInfo ? h('span', { class: 'tape-stars', 'aria-label': `レア度${card.r}` }, stars(card.r)) : null), // 「元ネタ」ボタンがあるカードは、星を帯に出す
    h('div', { class: 'stamp', title: cat.label }, cat.short),
    h('h3', { class: 'name' }, card.name),
    h('p', { class: 'desc' }, describeCard(card)),
    h('footer', null,
      h('span', { class: 'stars', 'aria-label': `レア度${card.r}` }, stars(card.r)),
      h('span', { class: 'cost' }, h('small', null, 'SP'), cardCost(card))),
    h('span', { class: 'check' }, 'デッキ'));
  if (onClick) {
    // カード全体を覆う透明ボタン(入れ子のボタンを避けるため、「元ネタ」ボタンとは別に置く)
    el.append(h('button', { type: 'button', class: 'card-hit', 'aria-pressed': selected != null ? String(!!selected) : null, 'aria-label': label, onClick: () => onClick(card, el) }));
  }
  if (onInfo) el.append(h('button', { type: 'button', class: 'info-btn', 'aria-label': `${card.name}の元ネタ`, onClick: () => onInfo(card) }, '元ネタ'));
  return el;
}

/** 対戦中の手札タイル。左上の丸=区分、太い数字=効果の大きさ、右下のSP=消費 */
export function tileEl(card, onClick) {
  const cat = CATEGORY[card.cat];
  // button だと中身の高さがグリッドの行の計算に正しく入らないブラウザがあるため、div + role=button にしている
  const el = h('div', {
    class: 'tile', role: 'button', tabindex: '0', 'data-cat': card.cat, 'data-id': card.id, style: { '--el': ELEMENT_COLOR[card.el] },
    'aria-label': `${card.name} ${cat.label} ${card.el} 消費SP${cardCost(card)}`,
  },
  h('span', { class: 'tile-head' }, h('span', { class: 'tile-stamp' }, cat.short), h('span', { class: 'tile-name' }, card.name)),
  tokensEl(card, 'tile-fx'),
  h('span', { class: 'tile-foot' },
    h('span', { class: 'tile-el' }, card.el),
    h('span', { class: 'tile-rel' }),
    h('span', { class: 'tile-cost' }, h('small', null, 'SP'), cardCost(card))));
  el.addEventListener('click', () => onClick(card, el));
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(card, el); } });
  return el;
}
