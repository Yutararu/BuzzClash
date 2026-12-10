// カードを1枚選ぶダイアログ(攻撃カード入れ替え用)。
import { h } from '../dom.js';
import { modal } from '../overlay.js';
import { CARD_MAP } from '../../data/cards.js';
import { CATEGORY, CAT_ORDER } from '../../data/effects.js';
import { cardEl } from './card.js';
import { showCardDetail } from './cardDetail.js';

export function pickCard({ title, ids, note, defaultCat = 'atk', confirmLabel = 'このカードにする', onPick }) {
  let cat = defaultCat;
  let query = '';
  let chosen = null;
  const grid = h('div', { class: 'picker-grid' });
  const tabs = h('div', { class: 'tabs' });
  const search = h('input', { type: 'search', class: 'input', placeholder: 'カード名で検索', 'aria-label': 'カード名で検索', onInput: (e) => { query = e.target.value.trim(); draw(); } });
  const confirm = h('button', { type: 'button', class: 'btn primary', disabled: true, onClick: () => { if (chosen) { m.close(); onPick(chosen); } } }, confirmLabel);
  const info = h('span', { class: 'picker-info' }, 'カードを選んでください');

  const draw = () => {
    tabs.replaceChildren(...[['all', 'すべて'], ...CAT_ORDER.map((c) => [c, CATEGORY[c].label])].map(([k, label]) =>
      h('button', { type: 'button', class: `tab${cat === k ? ' on' : ''}`, onClick: () => { cat = k; draw(); } }, label)));
    const list = ids.map((id) => CARD_MAP.get(id)).filter((c) => (cat === 'all' || c.cat === cat) && (!query || c.name.includes(query)))
      .sort((a, b) => (b.fx[0].n ?? 0) - (a.fx[0].n ?? 0) || a.cost - b.cost);
    grid.replaceChildren(...list.slice(0, 80).map((c) => cardEl(c, {
      selected: chosen === c.id, onInfo: showCardDetail,
      onClick: () => { chosen = c.id; info.textContent = `「${c.name}」を選択中`; confirm.disabled = false; draw(); },
    })));
    if (!list.length) grid.append(h('p', { class: 'muted' }, '該当するカードがありません'));
  };
  const m = modal({
    title, wide: true, cls: 'picker',
    body: [note ? h('p', { class: 'muted' }, note) : null, tabs, search, grid],
    actions: [{ label: 'やめる' }],
  });
  m.box.querySelector('.modal-actions').prepend(info, confirm);
  draw();
  return m;
}
