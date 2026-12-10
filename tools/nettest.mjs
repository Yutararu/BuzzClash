// オンライン対戦の通信プロトコルをメモリ上でテスト(ネットワーク不要)。 node tools/nettest.mjs
import assert from 'node:assert/strict';
import { OnlineHost, OnlineGuest } from '../js/session/onlineSession.js';
import { getLegalActions } from '../js/engine/rules.js';
import { randomDeck, randomPassive } from '../js/engine/deck.js';
import { CARDS } from '../js/data/cards.js';
const ALL = CARDS.map((c) => c.id);

function hub() {
  let host = null, guest = null;
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const make = (role, id, h) => {
    const r = { role, h, open: false, send(m) { const o = role === 'host' ? guest : host; if (o && this.open) queueMicrotask(() => o.h.onMessage(clone(m))); }, close() { this.open = false; } };
    if (role === 'host') { host = r; queueMicrotask(() => h.onStatus('waiting')); }
    else { guest = r; queueMicrotask(() => { h.onStatus('connecting'); host.open = true; r.open = true; host.h.onOpen(); h.onOpen(); }); }
    return r;
  };
  return { make, drop() { host.h.onClose(); guest.h.onClose(); } };
}

const rs = { rng: 5, log: [] };
const H = hub();
const mkHost = () => new OnlineHost({ name: 'ホスト', deck: randomDeck(rs), passive: randomPassive(rs), owned: ALL, roomId: 'test-room' }, H.make);
const host = mkHost();
const guest = new OnlineGuest({ name: 'ゲスト', deck: randomDeck(rs), passive: null, owned: ALL, roomId: 'test-room' }, H.make);
await new Promise((r) => setTimeout(r, 10));
assert.ok(host.state, '対戦が開始される');
assert.equal(guest.view.players[0].deck, null, 'ゲストにはホストのデッキが見えない');
assert.equal(guest.view.players[0].passive, null, '相手のパッシブは隠れている');
assert.equal(host.view.players[1].deck, null, 'ホストにもゲストのデッキは見えない');
assert.ok(guest.view.players[1].deck.length === 50, '自分のデッキは見える');

let rejected = 0;
guest.on((e) => { if (e.type === 'rejected') rejected++; });
// 不正な行動(相手のターンに出す / 持っていないカード)は拒否される
const notMine = host.state.active === 0 ? guest : host;
notMine.submit({ type: 'END_TURN' });
await new Promise((r) => setTimeout(r, 5));

const bot = (s) => {
  const me = s.me;
  const v = s.view;
  if (v.phase !== 'battle' || v.active !== me) return;
  const acts = getLegalActions(v, me).filter((a) => a.type === 'PLAY_CARD');
  const pick = acts.length && Math.random() < 0.8 ? acts[Math.floor(Math.random() * acts.length)] : { type: 'END_TURN' };
  s.submit(pick);
};
let steps = 0;
while (host.state.phase === 'battle' && steps++ < 5000) {
  bot(host); await Promise.resolve(); bot(guest); await new Promise((r) => setTimeout(r, 0));
}
assert.equal(host.state.phase, 'over', '対戦が終わる');
assert.equal(guest.view.phase, 'over');
assert.equal(guest.view.winner, host.state.winner);
assert.deepEqual(guest.view.wins, host.state.wins);
assert.equal(guest.view.players[0].passive, host.state.players[0].passive, '終了後はパッシブが公開される');
console.log('OK: 対戦完走', 'ラウンド', host.state.round, '勝者', host.state.winner, '/ 拒否', rejected);

// 再戦: 両者が押すと始まる
host.rematch();
await new Promise((r) => setTimeout(r, 5));
assert.equal(host.state.phase, 'over', '片方だけでは始まらない');
guest.rematch();
await new Promise((r) => setTimeout(r, 5));
assert.equal(host.state.phase, 'battle');
assert.equal(guest.view.round, 1);
console.log('OK: 再戦');

// 切断 → 同じゲストが復帰して続きから
let st = null;
guest.on((e) => { if (e.type === 'status') st = e.status; });
H.drop();
assert.equal(st, 'disconnected');
const round = guest.view.round;
guest.reconnect();
await new Promise((r) => setTimeout(r, 10));
assert.equal(guest.status, 'connected');
assert.equal(guest.view.round, round, '続きから再開');
console.log('OK: 再接続');

// 不正なデッキは弾かれる
const H2 = hub();
const h2 = new OnlineHost({ name: 'a', deck: randomDeck(rs), passive: null, owned: ALL, roomId: 'x1y' }, H2.make);
const g2 = new OnlineGuest({ name: 'b', deck: ['c001', 'c001'], passive: null, owned: ALL, roomId: 'x1y' }, H2.make);
let err = null;
g2.on((e) => { if (e.type === 'status' && e.status === 'error') err = e.message; });
await new Promise((r) => setTimeout(r, 10));
assert.ok(err, '不正デッキは拒否');
console.log('OK: 不正デッキ拒否:', err);

// 持っていないカードをデッキに入れた申告は弾かれる
const H3 = hub();
const deck3 = randomDeck(rs);
const h3 = new OnlineHost({ name: 'a', deck: randomDeck(rs), passive: null, owned: ALL, roomId: 'x2y' }, H3.make);
const g3 = new OnlineGuest({ name: 'b', deck: deck3, passive: null, owned: deck3.slice(1), roomId: 'x2y' }, H3.make); // 所持が1枚足りない
let err3 = null;
g3.on((e) => { if (e.type === 'status' && e.status === 'error') err3 = e.message; });
await new Promise((r) => setTimeout(r, 10));
assert.ok(err3 && !h3.state, '所持していないカードを使うデッキは拒否');
console.log('OK: 未所持カードのデッキ拒否');
// 入れ替えの候補は「持っているカードのうち、デッキにないもの」だけ
const H4 = hub();
const deck4 = randomDeck(rs);
const extra = ALL.filter((id) => !deck4.includes(id)).slice(0, 3);
const h4 = new OnlineHost({ name: 'a', deck: randomDeck(rs), passive: null, owned: ALL, roomId: 'x3y' }, H4.make);
const g4 = new OnlineGuest({ name: 'b', deck: deck4, passive: null, owned: [...deck4, ...extra], roomId: 'x3y' }, H4.make);
await new Promise((r) => setTimeout(r, 10));
const { swapCandidates } = await import('../js/engine/rules.js');
assert.deepEqual(swapCandidates(h4.state, 1).sort(), extra.sort(), '候補は持ちカードのうちデッキ外だけ');
assert.equal(g4.view.players[0].owned, null, '相手の所持カードは見えない');
console.log('OK: 入れ替え候補は所持カードのみ');
host.leave(); guest.leave(); h2.leave(); g2.leave(); h3.leave(); g3.leave(); h4.leave(); g4.leave();
