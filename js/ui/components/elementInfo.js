// 属性の相性を見せる部品。
import { h } from '../dom.js';
import { modal } from '../overlay.js';
import { ELEMENT_TABLE, ELEMENTS, ELEMENT_COLOR } from '../../data/elements.js';

export const elChip = (el, extra = '') => h('span', { class: `el-chip ${extra}`, style: { '--el': ELEMENT_COLOR[el] } }, el);

const ROLES = [['weak', '弱点', 'この属性で攻撃されるとダメージ増'], ['resist', '耐性', 'この属性で攻撃されるとダメージ半減'],
  ['absorb', '吸収', 'この属性で攻撃されると回復する'], ['reflect', '反射', 'この属性で攻撃されると相手に返す']];

/** 属性1つの相性 */
export function showElementInfo(el, who = '') {
  if (!el) {
    modal({ title: '無属性', body: h('p', null, 'まだカードを使っていないので、属性がありません。相性による増減もありません。'), actions: [{ label: '閉じる', primary: true }] });
    return;
  }
  const t = ELEMENT_TABLE[el];
  modal({
    title: h('span', null, who, elChip(el, 'lg'), 'の相性'),
    body: h('div', { class: 'rel-list' }, ROLES.map(([k, label, note]) =>
      h('div', { class: `rel-row rel-${k}` }, h('b', null, label), elChip(t[k]), h('small', null, note)))),
    actions: [{ label: '閉じる', primary: true }],
  });
}

/** 全属性の一覧表 */
export function elementTable() {
  return h('div', { class: 'table-wrap' }, h('table', { class: 'etable' },
    h('thead', null, h('tr', null, h('th', null, '防御側'), ROLES.map(([, label]) => h('th', null, label)))),
    h('tbody', null, ELEMENTS.map((el) => h('tr', null, h('th', { scope: 'row' }, elChip(el)),
      ROLES.map(([k]) => h('td', null, elChip(ELEMENT_TABLE[el][k]))))))));
}
