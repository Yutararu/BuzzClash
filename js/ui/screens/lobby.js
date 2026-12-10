// オンライン対戦のロビー。通信IDをホストとゲストで同じものにすると繋がる。
import { h, segmented } from '../dom.js';
import { toast } from '../overlay.js';
import { validateRoomId, randomRoomId, ID_RULE } from '../../net/transport.js';
import { OnlineHost, OnlineGuest } from '../../session/onlineSession.js';
import { deckIsReady } from '../../store/storage.js';
import { cleanName } from '../../session/base.js';
import { PASSIVES } from '../../data/effects.js';
import { BRAND } from '../../brand.js';
import { ECONOMY } from '../../config.js';
import { goldChip } from '../components/gold.js';

export function mount(root, ctx) {
  let mode = 'host';
  let session = null;
  let off = null;
  let handedOff = false;
  const wrap = h('main', { class: 'screen lobby' });

  const profile = ctx.data.profile;
  const nameInput = h('input', { class: 'input', maxlength: '12', value: profile.name, placeholder: '例: たろう', autocomplete: 'nickname' });
  const idInput = h('input', { class: 'input mono', maxlength: '20', value: profile.roomId, placeholder: '例: taro-room', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false' });
  const err = h('p', { class: 'warn-text', role: 'alert' });

  function cleanup() { off?.(); if (!handedOff) session?.leave(); }

  function backToForm() { off?.(); session?.leave(); session = null; draw(); }

  function begin() {
    err.textContent = '';
    const d = ctx.data.decks[ctx.data.activeDeck];
    const v = validateRoomId(idInput.value);
    if (!v.ok) { err.textContent = v.message; idInput.focus(); return; }
    if (!deckIsReady(d, ctx.data.owned)) { err.textContent = 'デッキが50枚になっていません。先にデッキ編成をしてください'; return; }
    ctx.data.profile = { ...ctx.data.profile, name: cleanName(nameInput.value, ''), roomId: v.id };
    ctx.save();
    const info = { name: cleanName(nameInput.value, mode === 'host' ? 'ホスト' : 'ゲスト'), deck: d.cards, passive: d.passive, owned: ctx.data.owned, roomId: v.id };
    session = mode === 'host' ? new OnlineHost(info) : new OnlineGuest(info);
    off = session.on((ev) => {
      if (ev.type === 'ready') { handedOff = true; off?.(); ctx.go('battle', { session }, { push: false }); }
      else if (ev.type === 'status') drawWaiting(v.id, ev);
    });
    drawWaiting(v.id, { status: session.status });
  }

  function drawWaiting(id, ev) {
    const host = mode === 'host';
    const s = ev.status;
    let title = '';
    let sub = '';
    if (s === 'error') { title = '繋がりませんでした'; sub = ev.message; }
    else if (s === 'disconnected') { title = '接続が切れました'; sub = ev.message || ''; }
    else if (host && (s === 'waiting' || s === 'ok')) { title = '相手を待っています'; sub = 'この通信IDを相手に伝えて、「ルームに入る」から入力してもらってください'; }
    else if (s === 'connected') { title = '接続できました'; sub = '対戦を準備しています…'; }
    else { title = host ? 'ルームを準備しています…' : `「${id}」に接続しています…`; sub = ''; }
    wrap.replaceChildren(
      h('header', { class: 'bar-top' }, h('h1', null, host ? 'ルームを作る' : 'ルームに入る')),
      h('section', { class: `panel waiting${s === 'error' ? ' is-error' : ''}` },
        h('div', { class: 'room-id', 'aria-label': '通信ID' }, id),
        h('h2', null, title), h('p', { class: s === 'error' ? 'warn-text' : 'muted' }, sub),
        s !== 'error' && s !== 'disconnected' ? h('div', { class: 'dots', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')) : null,
        h('div', { class: 'btn-row' },
          host && s !== 'error' ? h('button', { type: 'button', class: 'btn', onClick: async () => {
            try { await navigator.clipboard.writeText(id); toast('通信IDをコピーしました'); } catch { toast('コピーできませんでした。IDを直接伝えてください'); }
          } }, 'IDをコピー') : null,
          host && navigator.share && s !== 'error' ? h('button', { type: 'button', class: 'btn', onClick: () => navigator.share({ title: BRAND.name, text: `${BRAND.name}で対戦しよう! 通信ID: ${id}` }).catch(() => {}) }, '共有') : null,
          h('button', { type: 'button', class: 'btn', onClick: backToForm }, s === 'error' || s === 'disconnected' ? 'もどる' : 'やめる'))));
  }

  function draw() {
    const d = ctx.data.decks[ctx.data.activeDeck];
    const ok = deckIsReady(d, ctx.data.owned);
    wrap.replaceChildren(
      h('header', { class: 'bar-top' },
        h('button', { type: 'button', class: 'back', onClick: () => ctx.go('home', {}, { push: false }) }, '‹ もどる'),
        h('h1', null, 'オンライン対戦')),
      h('section', { class: 'panel' },
        segmented([{ value: 'host', label: 'ルームを作る' }, { value: 'guest', label: 'ルームに入る' }], mode, (v) => { mode = v; hintEl.textContent = hintText(); goBtn.textContent = v === 'host' ? 'ルームを作って待つ' : 'ルームに入る'; }),
        hintEl,
        h('label', { class: 'field' }, h('span', null, 'ニックネーム'), nameInput),
        h('label', { class: 'field' }, h('span', null, '通信ID(ホストとゲストで同じものを入力)'),
          h('div', { class: 'id-row' }, idInput, h('button', { type: 'button', class: 'btn small', onClick: () => { idInput.value = randomRoomId(); } }, 'ランダム')),
          h('small', { class: 'muted' }, ID_RULE)),
        err,
        !navigator.onLine ? h('p', { class: 'warn-text' }, 'オフラインです。オンライン対戦にはネットワーク接続が必要です') : null),
      h('section', { class: 'panel' },
        h('h2', null, '使うデッキ'),
        h('div', { class: 'slot-tabs' }, ctx.data.decks.map((x, i) => h('button', {
          type: 'button', class: `slot${i === ctx.data.activeDeck ? ' on' : ''}`, onClick: () => { ctx.data.activeDeck = i; ctx.save(); draw(); },
        }, h('b', null, x.name), h('small', null, deckIsReady(x, ctx.data.owned) ? '50枚 OK' : `${x.cards.length}/50枚`)))),
        h('p', { class: 'muted small' }, d.passive ? `パッシブ: ${PASSIVES[d.passive].name}` : 'パッシブ: なし'),
        h('div', { class: 'reward-line' }, h('span', null, 'オンラインの勝ち'), goldChip(ECONOMY.REWARD.online.win), h('span', null, '負け'), goldChip(ECONOMY.REWARD.online.lose)),
        ok ? null : h('p', { class: 'warn-text' }, 'このデッキは50枚になっていません', h('button', { type: 'button', class: 'linklike', onClick: () => ctx.go('deck') }, 'デッキ編成へ'))),
      goBtn);
    hintEl.textContent = hintText();
    goBtn.textContent = mode === 'host' ? 'ルームを作って待つ' : 'ルームに入る';
  }
  const hintText = () => (mode === 'host'
    ? 'あなたが決めた通信IDでルームを作ります。同じIDを友達に伝えてください。'
    : '友達(ホスト)から教えてもらった通信IDを入力してください。');
  const hintEl = h('p', { class: 'muted small' });
  const goBtn = h('button', { type: 'button', class: 'btn primary big', onClick: begin }, 'ルームを作って待つ');

  root.append(wrap);
  draw();
  return cleanup;
}
