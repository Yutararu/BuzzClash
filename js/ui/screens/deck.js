// デッキ編成。200種から重複なしで50枚。変更はその場で端末に自動保存される。
import { h, segmented } from '../dom.js';
import { toast, modal } from '../overlay.js';
import { CARDS, CARD_MAP } from '../../data/cards.js';
import { CATEGORY, CAT_ORDER, PASSIVES } from '../../data/effects.js';
import { ELEMENTS } from '../../data/elements.js';
import { RULES } from '../../config.js';
import { autoFillDeck, DECK_TARGET } from '../../engine/deck.js';
import { DECK_SLOTS } from '../../store/storage.js';
import { cardEl } from '../components/card.js';
import { goldChip } from '../components/gold.js';
import { showCardDetail } from '../components/cardDetail.js';

export function mount(root, ctx) {
  let slot = ctx.data.activeDeck;
  const f = { cat: 'all', el: 'all', r: 'all', q: '', only: false, sort: 'cat' };
  const deck = () => ctx.data.decks[slot];
  const sortFns = {
    cat: (a, b) => CAT_ORDER.indexOf(a.cat) - CAT_ORDER.indexOf(b.cat) || b.r - a.r || a.cost - b.cost,
    rarity: (a, b) => b.r - a.r || CAT_ORDER.indexOf(a.cat) - CAT_ORDER.indexOf(b.cat) || a.cost - b.cost,
    cost: (a, b) => a.cost - b.cost || b.r - a.r,
    name: (a, b) => a.name.localeCompare(b.name, 'ja'),
  };

  const slotsBox = h('div', { class: 'slot-tabs', role: 'tablist' });
  const nameInput = h('input', { class: 'input', maxlength: '12', 'aria-label': 'デッキ名', onInput: (e) => { deck().name = e.target.value.slice(0, 12) || `デッキ${slot + 1}`; ctx.save(); drawSlots(); } });
  const passiveSel = h('select', { class: 'input', 'aria-label': 'パッシブ', onChange: (e) => { deck().passive = e.target.value || null; ctx.save(); drawPassive(); } },
    h('option', { value: '' }, 'なし'), Object.entries(PASSIVES).map(([id, p]) => h('option', { value: id }, p.name)));
  const passiveNote = h('p', { class: 'muted small' });
  const meter = h('div', { class: 'meter' });
  const comp = h('div', { class: 'comp' });
  const grid = h('div', { class: 'card-grid' });
  const countLabel = h('span', { class: 'result-count' });
  const mini = h('div', { class: 'mini-meter', 'aria-hidden': 'true' });
  const owned = () => ctx.data.owned;

  function drawSlots() {
    slotsBox.replaceChildren(...ctx.data.decks.map((d, i) => h('button', {
      type: 'button', role: 'tab', 'aria-selected': String(i === slot), class: `slot${i === slot ? ' on' : ''}`,
      onClick: () => { slot = i; ctx.data.activeDeck = i; ctx.save(); drawAll(); },
    }, h('b', null, d.name), h('small', null, `${d.cards.length}/${RULES.DECK_SIZE}`))));
  }
  function drawPassive() {
    const p = deck().passive;
    passiveNote.textContent = p ? PASSIVES[p].desc : 'バトル前にセットできる効果です。選ばなくても対戦できます。';
  }
  function drawSummary() {
    const cards = deck().cards;
    const n = cards.length;
    const left = RULES.DECK_SIZE - n;
    meter.replaceChildren(
      h('div', { class: `count${n === RULES.DECK_SIZE ? ' ok' : ''}` }, h('b', null, n), h('span', null, `/${RULES.DECK_SIZE}`)),
      h('div', { class: 'bar' }, h('i', { style: { width: `${Math.min(100, (n / RULES.DECK_SIZE) * 100)}%` } })),
      h('p', { class: 'meter-note' }, n === RULES.DECK_SIZE ? '対戦OK。このデッキで戦えます' : left > 0 ? `あと${left}枚` : `${-left}枚多いです`));
    const have = { atk: 0, def: 0, heal: 0, spc: 0 };
    cards.forEach((id) => { const c = CARD_MAP.get(id); if (c) have[c.cat]++; });
    comp.replaceChildren(...CAT_ORDER.map((c) => h('span', { class: 'comp-item', 'data-cat': c }, h('i', null, CATEGORY[c].short), have[c])),
      h('small', { class: 'muted' }, `おすすめ 攻${DECK_TARGET.atk}・守${DECK_TARGET.def}・治${DECK_TARGET.heal}・特${DECK_TARGET.spc}`));
    mini.replaceChildren(h('b', { class: n === RULES.DECK_SIZE ? 'ok' : '' }, `${n}/${RULES.DECK_SIZE}`),
      ...CAT_ORDER.map((c) => h('span', { class: 'comp-item', 'data-cat': c }, h('i', null, CATEGORY[c].short), have[c])));
    drawSlots();
  }
  function toggle(card, el) {
    const cards = deck().cards;
    const i = cards.indexOf(card.id);
    if (i >= 0) cards.splice(i, 1);
    else if (cards.length >= RULES.DECK_SIZE) { toast(`デッキは${RULES.DECK_SIZE}枚までです。どれかを外してください`); return; }
    else cards.push(card.id);
    el.classList.toggle('picked', i < 0);
    el.setAttribute('aria-pressed', String(i < 0));
    ctx.save();
    drawSummary();
    if (f.only) drawGrid();
  }
  function drawGrid() {
    const picked = new Set(deck().cards);
    const list = CARDS.filter((c) => owned().includes(c.id) && (f.cat === 'all' || c.cat === f.cat) && (f.el === 'all' || c.el === f.el)
      && (f.r === 'all' || c.r === Number(f.r)) && (!f.q || c.name.toLowerCase().includes(f.q.toLowerCase())) && (!f.only || picked.has(c.id)))
      .sort(sortFns[f.sort]);
    countLabel.textContent = `${list.length}枚を表示(持っているカード ${owned().length}/${CARDS.length})`;
    grid.replaceChildren(...list.map((c) => cardEl(c, { picked: picked.has(c.id), selected: picked.has(c.id), onClick: toggle, onInfo: showCardDetail })));
    if (!list.length) grid.append(h('p', { class: 'muted empty' }, '条件に合うカードがありません'));
  }
  function drawAll() {
    nameInput.value = deck().name;
    passiveSel.value = deck().passive || '';
    drawPassive(); drawSummary(); drawGrid();
  }

  const catFilter = segmented([{ value: 'all', label: 'すべて' }, ...CAT_ORDER.map((c) => ({ value: c, label: CATEGORY[c].label }))], f.cat, (v) => { f.cat = v; drawGrid(); });
  const sel = (label, opts, key) => h('select', { class: 'input compact', 'aria-label': label, onChange: (e) => { f[key] = e.target.value; drawGrid(); } },
    opts.map(([v, t]) => h('option', { value: v }, t)));

  root.append(h('main', { class: 'screen deck' },
    h('header', { class: 'bar-top' },
      h('button', { type: 'button', class: 'back', 'aria-label': 'ホームへ戻る', onClick: () => ctx.go('home', {}, { push: false }) }, '‹ もどる'),
      h('h1', null, 'デッキ編成')),
    h('section', { class: 'panel' },
      h('div', { class: 'shop-hint' }, h('span', null, '持っているカードから50枚を選びます。'), h('button', { type: 'button', class: 'btn small', onClick: () => ctx.go('shop') }, 'ショップへ'), goldChip(ctx.data.gold)),
      slotsBox,
      h('div', { class: 'row2' },
        h('label', { class: 'field' }, h('span', null, 'デッキ名'), nameInput),
        h('label', { class: 'field' }, h('span', null, 'パッシブ(1つ)'), passiveSel)),
      passiveNote,
      meter, comp,
      h('div', { class: 'btn-row' },
        h('button', { type: 'button', class: 'btn primary', onClick: () => {
          deck().cards = autoFillDeck(deck().cards, Math.random, owned()); ctx.save(); drawAll();
          toast('足りない分をおまかせで埋めました');
        } }, 'おまかせで埋める'),
        h('button', { type: 'button', class: 'btn', onClick: () => {
          if (!deck().cards.length) return;
          modal({ title: 'デッキを空にする?', body: h('p', null, `「${deck().name}」のカードをすべて外します。`), actions: [{ label: 'やめる' }, { label: '空にする', danger: true, onClick: () => { deck().cards = []; ctx.save(); drawAll(); } }] });
        } }, 'すべて外す'))),
    mini,
    h('section', { class: 'filters', 'aria-label': 'カードの絞り込み' },
      catFilter,
      h('div', { class: 'row-filters' },
        sel('属性', [['all', '属性: すべて'], ...ELEMENTS.map((e) => [e, e])], 'el'),
        sel('レア度', [['all', 'レア: すべて'], ...[1, 2, 3, 4, 5, 6].map((r) => [String(r), '★'.repeat(r)])], 'r'),
        sel('並び順', [['cat', '並び: 区分'], ['rarity', '並び: レア度'], ['cost', '並び: SP'], ['name', '並び: 名前']], 'sort')),
      h('div', { class: 'row-filters' },
        h('input', { type: 'search', class: 'input grow', placeholder: 'カード名で探す', 'aria-label': 'カード名で探す', onInput: (e) => { f.q = e.target.value.trim(); drawGrid(); } }),
        h('label', { class: 'check-inline' }, h('input', { type: 'checkbox', onChange: (e) => { f.only = e.target.checked; drawGrid(); } }), 'デッキのみ')),
      countLabel),
    grid));
  drawAll();
}
