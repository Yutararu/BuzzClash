// 元ネタ表: カードになっている流行語の由来を、名前・説明文で検索して読める。
import { h, segmented } from '../dom.js';
import { CARDS } from '../../data/cards.js';
import { CATEGORY, CAT_ORDER } from '../../data/effects.js';
import { ELEMENTS, ELEMENT_COLOR } from '../../data/elements.js';
import { ORIGINS } from '../../data/origins.js';
import { tokensEl, stars } from '../components/card.js';
import { showCardDetail } from '../components/cardDetail.js';
import { elChip } from '../components/elementInfo.js';

export function mount(root, ctx) {
  const f = { cat: 'all', el: 'all', ver: 'all', q: '', sort: 'cat' };
  const list = h('div', { class: 'origin-list' });
  const count = h('span', { class: 'result-count', 'aria-live': 'polite' });
  const versions = [...new Set(Object.values(ORIGINS).map((o) => o.v).filter(Boolean))].sort();
  const sorters = {
    cat: (a, b) => CAT_ORDER.indexOf(a.cat) - CAT_ORDER.indexOf(b.cat) || b.r - a.r || a.name.localeCompare(b.name, 'ja'),
    name: (a, b) => a.name.localeCompare(b.name, 'ja'),
    rarity: (a, b) => b.r - a.r || a.name.localeCompare(b.name, 'ja'),
  };

  function draw() {
    const q = f.q.toLowerCase();
    const rows = CARDS.filter((c) => {
      const o = ORIGINS[c.id];
      if (f.cat !== 'all' && c.cat !== f.cat) return false;
      if (f.el !== 'all' && c.el !== f.el) return false;
      if (f.ver === 'none' ? !!o : f.ver !== 'all' && o?.v !== f.ver) return false;
      return !q || c.name.toLowerCase().includes(q) || (o && o.t.toLowerCase().includes(q));
    }).sort(sorters[f.sort]);
    count.textContent = `${rows.length}件`;
    list.replaceChildren(...rows.map((c) => {
      const o = ORIGINS[c.id];
      return h('article', { class: 'origin-row', 'data-cat': c.cat, style: { '--el': ELEMENT_COLOR[c.el] } },
        h('div', { class: 'o-main' },
          h('div', { class: 'o-title' }, h('span', { class: 'o-stamp' }, CATEGORY[c.cat].short), h('h3', null, c.name)),
          h('div', { class: 'o-meta' }, elChip(c.el), h('span', { class: 'stars' }, stars(c.r)), h('span', { class: 'o-sp' }, `SP ${c.cost}`), o?.v ? h('span', { class: 'o-ver' }, o.v) : null),
          tokensEl(c, 'tok-list o-fx')),
        h('div', { class: 'o-body' },
          o ? h('p', { class: 'o-text' }, o.t) : h('p', { class: 'o-text muted' }, '元ネタは未登録です'),
          h('div', { class: 'o-actions' },
            h('button', { type: 'button', class: 'btn small', onClick: () => showCardDetail(c) }, 'カードを見る'),
            o?.u ? h('a', { class: 'btn small', href: o.u, target: '_blank', rel: 'noopener noreferrer' }, '参考動画') : null)));
    }));
    if (!rows.length) list.append(h('p', { class: 'muted empty' }, '条件に合うカードがありません'));
  }

  const select = (label, opts, key) => h('select', { class: 'input compact', 'aria-label': label, onChange: (e) => { f[key] = e.target.value; draw(); } },
    opts.map(([v, t]) => h('option', { value: v }, t)));

  root.append(h('main', { class: 'screen origins' },
    h('header', { class: 'bar-top' },
      h('button', { type: 'button', class: 'back', onClick: () => ctx.go('home', {}, { push: false }) }, '‹ もどる'),
      h('h1', null, '元ネタ表')),
    h('p', { class: 'muted small' }, 'カードになっている流行語の由来です。名前や説明の言葉で検索できます。'),
    segmented([{ value: 'all', label: 'すべて' }, ...CAT_ORDER.map((c) => ({ value: c, label: CATEGORY[c].label }))], f.cat, (v) => { f.cat = v; draw(); }),
    h('div', { class: 'row-filters' },
      select('属性', [['all', '属性: すべて'], ...ELEMENTS.map((e) => [e, e])], 'el'),
      select('追加バージョン', [['all', '版: すべて'], ...versions.map((v) => [v, v]), ['none', '未登録のみ']], 'ver'),
      select('並び順', [['cat', '並び: 区分'], ['name', '並び: 名前'], ['rarity', '並び: レア度']], 'sort')),
    h('div', { class: 'row-filters' },
      h('input', { type: 'search', class: 'input grow', placeholder: '名前・説明で検索', 'aria-label': '名前・説明で検索', onInput: (e) => { f.q = e.target.value.trim(); draw(); } }),
      count),
    list));
  draw();
}
