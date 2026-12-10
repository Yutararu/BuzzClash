// 対戦画面。CPU戦・オンライン戦どちらも「セッション」を通して同じように動く。
import { h } from '../dom.js';
import { toast, modal } from '../overlay.js';
import { CARD_MAP } from '../../data/cards.js';
import { STATUS, STATUS_ICON, PASSIVES, CATEGORY, CAT_ORDER, CATEGORY_HINT, describeCard } from '../../data/effects.js';
import { relation, RELATION_LABEL, ELEMENT_COLOR } from '../../data/elements.js';
import { RULES } from '../../config.js';
import { canPlay, canSwap, swapCandidates, unusedIds, cardCost } from '../../engine/rules.js';
import { tileEl, tokensEl, stars } from '../components/card.js';
import { pickCard } from '../components/picker.js';
import { showElementInfo, elementTable, elChip } from '../components/elementInfo.js';
import { showCardDetail, originOf } from '../components/cardDetail.js';
import { showHelp } from '../components/help.js';
import { formatEvent, floatersFor } from '../format.js';
import { rewardFor } from '../../data/shop.js';
import { addGold } from '../../store/economy.js';
import { goldChip } from '../components/gold.js';

const REL_HINT = { weak: `弱点を突ける! ダメージ${RULES.WEAK_MULT}倍`, resist: `耐性あり。ダメージ${RULES.RESIST_MULT}倍`, absorb: '吸収される! 相手が回復してしまう', reflect: '反射される! 自分にダメージが返る' };

/** タイルに出す、使えない理由の短い言葉 */
function shortReason(r = '') {
  if (r.includes('SP')) return 'SP不足';
  if (r.includes('同じ区分')) return '同区分済';
  if (r.includes('もう使えません')) return '枠なし';
  if (r.includes('氷結')) return '氷結中';
  return '使えない';
}

export function mount(root, ctx, { session }) {
  const me = session.me;
  const opp = 1 - me;
  let shown = 0;
  let selected = null;
  let tab = 'all';
  let deckSig = '';
  let resultShown = false;
  let statusModal = null;
  let resultModal = null;
  const tiles = new Map();
  const heads = {};
  const bannerQueue = [];
  let bannerBusy = false;
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };

  // はじめの数試合だけ、操作のガイドを出す
  const guideCount = ctx.data.profile.guide || 0;
  const showGuide = guideCount < 3;
  ctx.data.profile.guide = guideCount + 1;
  ctx.save();

  // ---------- 骨組み ----------
  const barRow = (kind) => h('div', { class: 'bar-row' }, h('span', { class: `tag ${kind}` }, kind.toUpperCase()),
    h('div', { class: `bar ${kind}`, role: 'progressbar', 'aria-label': kind.toUpperCase() }, h('i'), h('span', { class: 'bar-text' })));
  const side = (i) => h('section', { class: `side ${i === me ? 'me' : 'opp'}`, 'aria-label': i === me ? 'あなた' : '相手' },
    h('div', { class: 'side-head' },
      h('b', { class: 'pname' }), h('span', { class: 'pips' }), h('span', { class: 'acting' }, '行動中'),
      h('span', { class: 'el-wrap' }, h('small', null, '属性'), h('button', { type: 'button', class: 'el-btn', 'aria-label': '属性の相性を見る' }))),
    barRow('hp'), barRow('sp'),
    h('div', { class: 'chips' }),
    h('div', { class: 'floaters', 'aria-hidden': 'true' }));
  const oppEl = side(opp);
  const meEl = side(me);
  const sides = { [me]: meEl, [opp]: oppEl };
  const feed = h('ol', { class: 'feed-list', 'aria-live': 'polite' });
  const guide = h('div', { class: 'guide', hidden: !showGuide },
    h('h3', null, 'はじめての人へ'),
    h('ol', { class: 'steps big' },
      h('li', null, h('b', null, 'カードを選ぶ'), h('small', null, 'カード一覧のカードをタップ')),
      h('li', null, h('b', null, '「使う」を押す'), h('small', null, '1ターンに2枚まで。同じ区分は1枚だけ')),
      h('li', null, h('b', null, '「ターン終了」'), h('small', null, '相手のターンになります'))),
    h('p', { class: 'guide-goal' }, `相手のHPを0にするとラウンド獲得。先に${RULES.WINS_TO_MATCH}ラウンド取れば勝ちです。`),
    h('button', { type: 'button', class: 'btn small', onClick: showHelp }, '画面の見方を見る'));
  const banner = h('div', { class: 'banner', 'aria-hidden': 'true' });
  const roundLabel = h('div', { class: 'round-label' });
  const turnFlag = h('div', { class: 'turn-flag' });
  const grid = h('div', { class: 'tray-grid' });
  const tabsEl = h('div', { class: 'tabs', role: 'tablist' });
  const pick = h('div', { class: 'pick' });
  const playBtn = h('button', { type: 'button', class: 'btn primary', onClick: playSelected }, '使う');
  const endBtn = h('button', { type: 'button', class: 'btn end', onClick: () => { selected = null; session.submit({ type: 'END_TURN' }); } }, 'ターン終了');
  const swapBtn = h('button', { type: 'button', class: 'btn', hidden: true, onClick: openSwap }, 'カードを入れ替え');

  const screen = h('main', { class: 'screen battle' },
    h('header', { class: 'b-top' },
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'メニュー', onClick: openMenu }, '≡'),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': '画面の見方', onClick: showHelp }, '?'),
      h('div', { class: 'round-box' }, roundLabel),
      turnFlag),
    oppEl,
    h('section', { class: 'feed', 'aria-label': '対戦ログ' }, guide, feed, banner),
    meEl,
    h('section', { class: 'tray', 'aria-label': 'デッキ' },
      h('div', { class: 'tray-head' }, tabsEl),
      grid),
    h('footer', { class: 'dock' }, pick, h('div', { class: 'dock-btns' }, swapBtn, playBtn, endBtn)));
  root.append(screen);

  oppEl.querySelector('.el-btn').addEventListener('click', () => showElementInfo(session.view.players[opp].el, '相手の'));
  meEl.querySelector('.el-btn').addEventListener('click', () => showElementInfo(session.view.players[me].el, 'あなたの'));
  for (const c of [oppEl, meEl]) c.querySelector('.chips').addEventListener('click', onChip);

  ctx.onBack = openMenu;
  const off = session.on(onEvent);

  // ---------- イベント ----------
  function onEvent(ev) {
    if (ev.type === 'view') render(ev.view);
    else if (ev.type === 'rejected') toast(ev.reason);
    else if (ev.type === 'status') onStatus(ev);
    else if (ev.type === 'rematch') updateResult(ev);
  }

  function onStatus(ev) {
    if (session.kind === 'cpu') return;
    if (ev.status === 'connected') { statusModal?.close(); statusModal = null; toast('接続しました'); return; }
    if (ev.status !== 'disconnected' && ev.status !== 'error') return;
    if (statusModal) return;
    const guest = session.kind === 'guest';
    statusModal = modal({
      title: '接続が切れました', dismissable: false,
      body: h('div', null, h('p', null, ev.message || '相手との通信が途切れました'),
        guest ? h('p', { class: 'muted small' }, '「再接続」を押すと、続きから再開できます。') : h('p', { class: 'muted small' }, 'ルームは開いたままです。相手が同じIDで入り直すと続きから再開できます。')),
      actions: [guest ? { label: '再接続', primary: true, keepOpen: true, onClick: () => { statusModal.close(); statusModal = null; session.reconnect(); } } : null,
        { label: 'ホームへ', onClick: leaveToHome }].filter(Boolean),
    });
  }

  function leaveToHome() { ctx.go('home', {}, { push: false }); }

  function openMenu() {
    const m = modal({
      title: 'メニュー',
      body: h('div', null, h('p', { class: 'muted' }, session.kind === 'cpu' ? 'CPU戦は途中でやめても大丈夫です。' : 'やめると相手の勝ちになります。'),
        h('details', { class: 'menu-details' }, h('summary', null, '属性相性表を見る'), elementTable())),
      actions: [{ label: '続ける', primary: true }, { label: '画面の見方', keepOpen: true, onClick: showHelp }, { label: '対戦をやめてホームへ', danger: true, onClick: () => { m.close(); leaveToHome(); } }],
    });
  }

  function onChip(e) {
    const chip = e.target.closest('.chip');
    if (chip) toast(chip.dataset.tip);
  }

  // ---------- 描画 ----------
  function render(view) {
    if (view.log.length < shown) resetForNewMatch();
    const names = view.players.map((p) => p.name);
    const fctx = { names, me };
    const fresh = view.log.slice(shown);
    shown = view.log.length;
    let delay = 0;
    for (const ev of fresh) {
      const line = formatEvent(ev, fctx);
      if (line) addFeed(line);
      for (const f of floatersFor(ev)) { later(() => floatText(f), delay); delay += 160; }
      if (ev.t === 'round_start') queueBanner(`ROUND ${ev.round}`, `先攻: ${ev.first === me ? 'あなた' : names[ev.first]}`, 'start');
      if (ev.t === 'round_end') queueBanner(ev.winner === me ? 'ラウンド獲得!' : 'ラウンドを落とした…', `${view.wins[me]} - ${view.wins[opp]}`, ev.winner === me ? 'win' : 'lose');
    }
    guide.hidden = !showGuide || view.log.some((e) => e.t === 'play');
    renderSide(me, view);
    renderSide(opp, view);
    renderTop(view);
    refreshTray(view);
    renderDock(view);
    if (view.phase === 'over' && !resultShown) {
      resultShown = true;
      // 報酬は結果が出た瞬間に1回だけ渡す(画面を閉じても取りこぼさない)
      const reward = rewardFor(session.kind, view.winner === me);
      addGold(ctx.data, reward);
      ctx.save();
      later(() => showResult(view, reward), 1400 + delay);
    }
  }

  function resetForNewMatch() {
    shown = 0; selected = null; resultShown = false; feed.replaceChildren();
    resultModal?.close(); resultModal = null; deckSig = '';
  }

  function renderSide(i, view) {
    const p = view.players[i];
    const el = sides[i];
    el.querySelector('.pname').textContent = i === me && p.name !== 'あなた' ? `${p.name}(あなた)` : p.name;
    el.querySelector('.el-btn').replaceChildren(p.el ? elChip(p.el) : h('span', { class: 'el-chip none' }, '無属性'));
    const hp = el.querySelector('.bar.hp');
    hp.firstChild.style.width = `${Math.max(0, (p.hp / RULES.HP_MAX) * 100)}%`;
    hp.classList.toggle('low', p.hp / RULES.HP_MAX < 0.25);
    hp.lastChild.textContent = `${Math.max(0, p.hp)} / ${RULES.HP_MAX}`;
    hp.setAttribute('aria-valuenow', String(Math.max(0, p.hp))); hp.setAttribute('aria-valuemax', String(RULES.HP_MAX));
    const sp = el.querySelector('.bar.sp');
    sp.firstChild.style.width = `${(p.sp / RULES.SP_MAX) * 100}%`;
    sp.lastChild.textContent = `${p.sp} / ${RULES.SP_MAX}`;
    sp.setAttribute('aria-valuenow', String(p.sp)); sp.setAttribute('aria-valuemax', String(RULES.SP_MAX));
    const pp = el.querySelector('.pips');
    pp.replaceChildren(...Array.from({ length: RULES.WINS_TO_MATCH }, (_, k) => h('i', { class: k < view.wins[i] ? 'on' : '' })));
    pp.setAttribute('aria-label', `ラウンド獲得 ${view.wins[i]}`);
    el.classList.toggle('active', view.phase === 'battle' && view.active === i);
    const chips = [];
    if (i === me && p.passive) chips.push(h('span', { class: 'chip pas', 'data-tip': `パッシブ「${PASSIVES[p.passive].name}」: ${PASSIVES[p.passive].desc}` }, h('em', null, '常'), PASSIVES[p.passive].name));
    if (p.guard > 0) chips.push(h('span', { class: 'chip guard', 'data-tip': `防御カードの効果: 次の攻撃を${p.guard}軽減` }, h('em', null, '守'), p.guard));
    for (const e of p.effects) {
      const d = STATUS[e.id];
      chips.push(h('span', { class: `chip ${d.kind}`, 'data-tip': `${d.name}: ${d.desc}${e.hp != null ? `(残り${e.hp})` : ''} 残り${e.turns}ターン` },
        h('em', null, STATUS_ICON[e.id]), e.hp != null ? e.hp : e.turns));
    }
    el.querySelector('.chips').replaceChildren(...(chips.length ? chips : [h('span', { class: 'chips-empty' }, '状態変化なし')]));
  }

  function renderTop(view) {
    roundLabel.textContent = `ROUND ${view.round}`;
    const mine = view.active === me && view.phase === 'battle';
    turnFlag.className = `turn-flag${mine ? ' mine' : ''}`;
    const mp = view.players[me];
    turnFlag.textContent = view.phase === 'over' ? '対戦終了' : mine ? `あなたのターン(残り${RULES.PLAYS_PER_TURN - mp.slots}枠)` : `${view.players[opp].name}のターン`;
    turnFlag.title = mine && mp.plays.length ? `このターンに使った区分: ${mp.plays.map((c) => CATEGORY[c].label).join('・')}` : '';
  }

  function addFeed(line) {
    feed.append(h('li', { class: `ev ${line.cls}` }, h('span', null, line.text), line.sub ? h('small', null, line.sub) : null));
    while (feed.children.length > 120) feed.firstChild.remove();
    feed.parentElement.scrollTop = feed.parentElement.scrollHeight;
  }

  function floatText(f) {
    const box = sides[f.p].querySelector('.floaters');
    const el = h('span', { class: `float ${f.kind}${f.crit ? ' crit' : ''}` }, f.text);
    box.append(el);
    sides[f.p].classList.add(f.kind === 'dmg' ? 'hurt' : 'healed');
    later(() => sides[f.p].classList.remove('hurt', 'healed'), 450);
    later(() => el.remove(), 1400);
  }

  function queueBanner(text, sub, kind) { bannerQueue.push({ text, sub, kind }); if (!bannerBusy) nextBanner(); }
  function nextBanner() {
    const b = bannerQueue.shift();
    if (!b) { bannerBusy = false; return; }
    bannerBusy = true;
    banner.className = `banner show ${b.kind}`;
    banner.replaceChildren(h('b', null, b.text), h('small', null, b.sub));
    later(() => { banner.className = 'banner'; later(nextBanner, 200); }, 1700);
  }

  // ---------- 手札 ----------
  const cmpTile = (a, b) => CAT_ORDER.indexOf(a.cat) - CAT_ORDER.indexOf(b.cat) || b.r - a.r || a.cost - b.cost;

  function headEl(cat) {
    return h('h3', { class: 'grid-head', 'data-cat': cat },
      h('i', null, CATEGORY[cat].short), h('b', null, CATEGORY[cat].label), h('small', null, CATEGORY_HINT[cat]), h('span', { class: 'n' }));
  }

  function rebuildTray(p) {
    tiles.clear();
    const nodes = [];
    let last = null;
    for (const c of p.deck.map((id) => CARD_MAP.get(id)).sort(cmpTile)) {
      if (c.cat !== last) { heads[c.cat] = headEl(c.cat); nodes.push(heads[c.cat]); last = c.cat; }
      const t = tileEl(c, onTile);
      tiles.set(c.id, t);
      nodes.push(t);
    }
    grid.replaceChildren(...nodes);
  }

  function refreshTray(view) {
    const p = view.players[me];
    const sig = p.deck.join(',');
    if (sig !== deckSig) { deckSig = sig; rebuildTray(p); }
    const mine = view.active === me && view.phase === 'battle';
    const oppElem = view.players[opp].el;
    const visible = { atk: 0, def: 0, heal: 0, spc: 0 };
    for (const [id, t] of tiles) {
      const c = CARD_MAP.get(id);
      const used = p.used.includes(id);
      const chk = !used && mine ? canPlay(view, me, c) : { ok: true };
      const locked = mine && !used && !chk.ok;
      const rel = c.cat === 'atk' && oppElem && !used ? relation(oppElem, c.el) : null;
      t.classList.toggle('used', used);
      t.classList.toggle('locked', locked);
      t.classList.toggle('sel', id === selected);
      t.dataset.rel = !locked && rel ? rel : '';
      t.querySelector('.tile-rel').textContent = locked ? shortReason(chk.reason) : rel ? RELATION_LABEL[rel] : '';
      t.hidden = tab === 'used' ? !used : used || (tab !== 'all' && c.cat !== tab);
      if (!t.hidden) visible[c.cat]++;
    }
    for (const [cat, hd] of Object.entries(heads)) {
      hd.hidden = tab === 'used' || !(tab === 'all' || tab === cat) || visible[cat] === 0;
      hd.querySelector('.n').textContent = `${visible[cat]}枚`;
    }
    const left = unusedIds(p);
    const cnt = (c) => left.filter((id) => CARD_MAP.get(id).cat === c).length;
    tabsEl.replaceChildren(...[['all', '未使用', left.length], ...CAT_ORDER.map((c) => [c, CATEGORY[c].label, cnt(c)]), ['used', '使用済み', p.used.length]].map(([k, label, n]) =>
      h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === k), class: `tab${tab === k ? ' on' : ''}`, onClick: () => { tab = k; refreshTray(session.view); } }, label, h('small', null, n))));
    grid.classList.toggle('waiting', !mine);
  }

  function onTile(card) {
    selected = selected === card.id ? null : card.id;
    renderDock(session.view);
    refreshTray(session.view);
  }

  function renderDock(view) {
    const p = view.players[me];
    const mine = view.active === me && view.phase === 'battle';
    endBtn.disabled = !mine;
    const sw = mine ? canSwap(view, me) : { ok: false };
    swapBtn.hidden = !sw.ok;
    if (selected && (p.used.includes(selected) || !p.deck.includes(selected))) selected = null;
    pick.style.removeProperty('--el');
    if (!selected) {
      playBtn.hidden = true;
      pick.className = 'pick idle';
      pick.removeAttribute('data-cat');
      const msg = view.phase === 'over' ? h('span', null, '対戦が終わりました')
        : mine ? h('span', null, sw.ok ? '攻撃カードがなくなりました。「カードを入れ替え」で補充できます' : 'カードをタップして選んでください')
          : h('span', { class: 'waiting-msg' }, session.kind === 'cpu' ? '相手が考えています' : '相手のターンです', h('span', { class: 'think' }, h('i'), h('i'), h('i')));
      pick.replaceChildren(msg);
      return;
    }
    const c = CARD_MAP.get(selected);
    const chk = mine ? canPlay(view, me, c) : { ok: false, reason: '相手のターンです。いまは選んで確認だけできます' };
    const rel = c.cat === 'atk' ? relation(view.players[opp].el, c.el) : null;
    const cost = cardCost(c);
    playBtn.hidden = false;
    playBtn.disabled = !chk.ok;
    playBtn.textContent = '使う';
    pick.className = 'pick sel';
    pick.style.setProperty('--el', ELEMENT_COLOR[c.el]);
    pick.dataset.cat = c.cat;
    const origin = originOf(c);
    pick.replaceChildren(...[
      h('div', { class: 'pick-head' },
        h('span', { class: 'pick-stamp' }, CATEGORY[c.cat].short), h('b', null, c.name), elChip(c.el), h('span', { class: 'stars' }, stars(c.r))),
      tokensEl(c, 'tok-list pick-fx'),
      h('p', { class: 'pick-desc' }, describeCard(c)),
      rel ? h('p', { class: `pick-rel rel-${rel}` }, REL_HINT[rel]) : null,
      !chk.ok ? h('p', { class: `pick-why${mine ? '' : ' note'}` }, chk.reason) : null,
      h('div', { class: 'pick-foot' },
        h('span', { class: `sp-preview${p.sp < cost ? ' short' : ''}` }, h('small', null, 'SP'), ` ${p.sp} → ${p.sp - cost}`),
        h('button', { type: 'button', class: 'linklike', onClick: () => showCardDetail(c) }, origin ? '元ネタを見る' : 'カード詳細')),
    ].filter(Boolean));
  }

  function playSelected() {
    if (!selected) return;
    const id = selected;
    selected = null;
    session.submit({ type: 'PLAY_CARD', cardId: id });
    navigator.vibrate?.(12);
  }

  function openSwap() {
    pickCard({
      title: 'カードを入れ替える', ids: swapCandidates(session.view, me), confirmLabel: 'これと入れ替える',
      note: '攻撃カードを使い切りました。デッキの使っていない1枚(ランダム)が外れ、選んだカードがデッキに入ります。',
      onPick: (takeId) => session.submit({ type: 'SWAP_CARD', takeId }),
    });
  }

  // ---------- 結果 ----------
  function showResult(view, reward) {
    const won = view.winner === me;
    resultModal = modal({
      title: won ? '勝利!' : '敗北…', dismissable: false, cls: `result ${won ? 'win' : 'lose'}`,
      body: h('div', { class: 'result-body' },
        h('div', { class: 'score' }, h('b', null, view.wins[me]), h('span', null, '-'), h('b', null, view.wins[opp])),
        h('p', { class: 'muted' }, `${view.players[me].name} vs ${view.players[opp].name}`),
        h('div', { class: 'reward-result' }, h('span', null, 'ゴールド獲得'), goldChip(`+${reward}`), h('small', null, `所持 ${ctx.data.gold.toLocaleString('ja-JP')}G`)),
        h('p', { class: 'muted small', id: 'rematch-note' }, '')),
      actions: [
        { label: 'もう一度', primary: true, keepOpen: true, onClick: () => { session.rematch(); if (session.kind !== 'cpu') { const n = document.getElementById('rematch-note'); if (n) n.textContent = '相手の返事を待っています…'; } } },
        { label: 'ショップへ', onClick: () => ctx.go('shop') },
        session.kind === 'cpu' ? { label: 'デッキを見直す', onClick: () => ctx.go('deck') } : null,
        { label: 'ホームへ', onClick: leaveToHome },
      ].filter(Boolean),
    });
  }
  function updateResult(ev) {
    const n = document.getElementById('rematch-note');
    if (n) n.textContent = ev.theirs && !ev.mine ? '相手が「もう一度」を選びました' : ev.mine && !ev.theirs ? '相手の返事を待っています…' : '';
  }

  if (session.view) render(session.view); // 部品の定義がそろってから最初の描画

  return () => {
    off();
    session.leave();
    timers.forEach(clearTimeout);
    statusModal?.close();
    resultModal?.close();
    ctx.onBack = null;
  };
}
