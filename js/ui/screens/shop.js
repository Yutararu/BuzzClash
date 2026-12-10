// ショップ: 対戦でもらったゴールドで、まだ持っていないカードを買う。強いカードほど高い。
import { h, segmented } from '../dom.js';
import { toast, modal } from '../overlay.js';
import { CARDS } from '../../data/cards.js';
import { CATEGORY, CAT_ORDER } from '../../data/effects.js';
import { ELEMENTS } from '../../data/elements.js';
import { priceOf } from '../../data/shop.js';
import { buyCard, isOwned } from '../../store/economy.js';
import { cardEl } from '../components/card.js';
import { showCardDetail } from '../components/cardDetail.js';
import { goldChip } from '../components/gold.js';

export function mount(root, ctx) {
  const f = { cat: 'all', el: 'all', r: 'all', q: '', sort: 'price', afford: false };
  const grid = h('div', { class: 'shop-grid' });
  const balance = h('div', { class: 'balance' });
  const count = h('span', { class: 'result-count', 'aria-live': 'polite' });
  const sorters = {
    price: (a, b) => priceOf(a) - priceOf(b) || CAT_ORDER.indexOf(a.cat) - CAT_ORDER.indexOf(b.cat),
    priceDesc: (a, b) => priceOf(b) - priceOf(a) || CAT_ORDER.indexOf(a.cat) - CAT_ORDER.indexOf(b.cat),
    cat: (a, b) => CAT_ORDER.indexOf(a.cat) - CAT_ORDER.indexOf(b.cat) || priceOf(a) - priceOf(b),
    name: (a, b) => a.name.localeCompare(b.name, 'ja'),
  };

  function drawBalance() {
    const left = CARDS.filter((c) => !isOwned(ctx.data, c.id)).length;
    balance.replaceChildren(
      h('div', null, h('small', null, '所持ゴールド'), goldChip(ctx.data.gold, 'big')),
      h('div', null, h('small', null, '持っているカード'), h('b', null, `${ctx.data.owned.length} / ${CARDS.length}`)),
      h('div', null, h('small', null, '未入手'), h('b', null, `${left}枚`)));
  }

  function confirmBuy(card) {
    const price = priceOf(card);
    const m = modal({
      title: `「${card.name}」を買う?`,
      body: h('div', null,
        h('div', { class: 'buy-line' }, h('span', null, '値段'), goldChip(price)),
        h('div', { class: 'buy-line' }, h('span', null, '所持ゴールド'), goldChip(ctx.data.gold)),
        h('div', { class: 'buy-line after' }, h('span', null, '買ったあと'), goldChip(ctx.data.gold - price)),
        h('p', { class: 'muted small' }, '買ったカードは、デッキ編成で入れ替えて使えます。')),
      actions: [{ label: 'やめる' }, { label: '買う', primary: true, keepOpen: true, onClick: () => {
        const r = buyCard(ctx.data, card);
        m.close();
        if (!r.ok) { toast(r.reason); return; }
        ctx.save();
        toast(`「${card.name}」を手に入れた! 残り${ctx.data.gold.toLocaleString('ja-JP')}G`);
        drawBalance(); drawGrid();
      } }],
    });
  }

  function drawGrid() {
    const q = f.q.toLowerCase();
    const list = CARDS.filter((c) => !isOwned(ctx.data, c.id)
      && (f.cat === 'all' || c.cat === f.cat) && (f.el === 'all' || c.el === f.el) && (f.r === 'all' || c.r === Number(f.r))
      && (!q || c.name.toLowerCase().includes(q)) && (!f.afford || priceOf(c) <= ctx.data.gold))
      .sort(sorters[f.sort]);
    count.textContent = `${list.length}枚`;
    grid.replaceChildren(...list.map((c) => {
      const price = priceOf(c);
      const can = ctx.data.gold >= price;
      return h('div', { class: 'shop-item' },
        cardEl(c, { onInfo: showCardDetail }),
        h('div', { class: 'shop-buy' },
          goldChip(price, can ? '' : 'short'),
          h('button', { type: 'button', class: `btn small${can ? ' primary' : ''}`, disabled: !can, onClick: () => confirmBuy(c) }, can ? '買う' : `あと${(price - ctx.data.gold).toLocaleString('ja-JP')}G`)));
    }));
    if (!list.length) {
      const all = CARDS.every((c) => isOwned(ctx.data, c.id));
      grid.append(h('p', { class: 'muted empty' }, all ? 'すべてのカードを持っています!' : '条件に合うカードがありません'));
    }
  }

  const select = (label, opts, key) => h('select', { class: 'input compact', 'aria-label': label, onChange: (e) => { f[key] = e.target.value; drawGrid(); } },
    opts.map(([v, t]) => h('option', { value: v }, t)));

  root.append(h('main', { class: 'screen shop' },
    h('header', { class: 'bar-top' },
      h('button', { type: 'button', class: 'back', onClick: () => ctx.go('home', {}, { push: false }) }, '‹ もどる'),
      h('h1', null, 'ショップ')),
    balance,
    h('p', { class: 'muted small' }, '対戦でゴールドをもらって、新しいカードを買おう。強いカードほど高くなります。'),
    segmented([{ value: 'all', label: 'すべて' }, ...CAT_ORDER.map((c) => ({ value: c, label: CATEGORY[c].label }))], f.cat, (v) => { f.cat = v; drawGrid(); }),
    h('div', { class: 'row-filters' },
      select('属性', [['all', '属性: すべて'], ...ELEMENTS.map((e) => [e, e])], 'el'),
      select('レア度', [['all', 'レア: すべて'], ...[1, 2, 3, 4, 5, 6].map((r) => [String(r), '★'.repeat(r)])], 'r'),
      select('並び順', [['price', '安い順'], ['priceDesc', '高い順'], ['cat', '区分順'], ['name', '名前順']], 'sort')),
    h('div', { class: 'row-filters' },
      h('input', { type: 'search', class: 'input grow', placeholder: 'カード名で探す', 'aria-label': 'カード名で探す', onInput: (e) => { f.q = e.target.value.trim(); drawGrid(); } }),
      h('label', { class: 'check-inline' }, h('input', { type: 'checkbox', onChange: (e) => { f.afford = e.target.checked; drawGrid(); } }), '買えるものだけ'),
      count),
    grid));
  drawBalance();
  drawGrid();
}
