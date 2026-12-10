// オンライン(P2P)対戦のセッション。ホストが「正」のゲーム state を持ち、ゲストは行動だけを送る。
// ゲストへは viewFor() で隠し情報(ホストのデッキなど)を除いた state を送る。
import { createMatch, applyAction, RuleError } from '../engine/rules.js';
import { viewFor } from '../engine/view.js';
import { validateDeck, validPassive } from '../engine/deck.js';
import { CARD_MAP } from '../data/cards.js';
import { newSeed } from '../engine/rng.js';
import { createRoom } from '../net/transport.js';
import { Session, sanitizeAction, cleanName } from './base.js';

const PROTOCOL = 2; // 2: hello に所持カード(owned)が加わった。古いバージョンとは対戦できない

export class OnlineHost extends Session {
  /** makeRoom は通信層(テストでは偽物)を差し替えるための引数 */
  constructor({ name, deck, passive, owned, roomId }, makeRoom = createRoom) {
    super();
    this.kind = 'host';
    this.me = 0;
    this.mine = { name, deck, passive, owned };
    this.guest = null;
    this.guestToken = null;
    this.state = null;
    this.wants = { host: false, guest: false };
    this.room = makeRoom('host', roomId, {
      onStatus: (s) => this.setStatus(s === 'waiting' ? 'waiting' : s),
      onOpen: () => this.setStatus('connected'),
      onMessage: (m) => this.onMessage(m),
      onClose: () => this.setStatus('disconnected', '相手との接続が切れました'),
      onError: (msg) => this.setStatus('error', msg),
    });
  }

  onMessage(m) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hello') return this.onHello(m);
    if (m.t === 'bye') { this.setStatus('disconnected', '相手が退出しました'); return; }
    if (!this.state) return;
    if (m.t === 'action') {
      const action = sanitizeAction(m.action, 1);
      if (!action) return;
      try {
        this.state = applyAction(this.state, action);
        this.broadcast();
      } catch (e) {
        if (e instanceof RuleError) this.room.send({ t: 'reject', reason: e.message, view: viewFor(this.state, 1) });
        else throw e;
      }
    } else if (m.t === 'rematch') {
      this.wants.guest = true;
      this.maybeRematch();
    }
  }

  onHello(m) {
    if (m.v !== PROTOCOL) { this.room.send({ t: 'reject', fatal: true, reason: 'アプリのバージョンが違います。両方とも最新に更新してください' }); return; }
    if (this.state && this.state.phase === 'battle') {
      // 対戦中の再接続: 同じ合言葉トークンの人だけ復帰できる
      if (m.token !== this.guestToken) { this.room.send({ t: 'reject', fatal: true, reason: 'このルームはすでに対戦中です' }); return; }
      this.setStatus('connected');
      this.room.send({ t: 'start', me: 1, view: viewFor(this.state, 1) });
      return;
    }
    const ownedOk = Array.isArray(m.owned) && m.owned.length <= CARD_MAP.size && m.owned.every((id) => CARD_MAP.has(id));
    if (!ownedOk || !validateDeck(m.deck, m.owned).ok || !validPassive(m.passive)) { this.room.send({ t: 'reject', fatal: true, reason: '相手のデッキが不正です' }); return; }
    this.guest = { name: cleanName(m.name, 'ゲスト'), deck: m.deck, passive: m.passive || null, owned: m.owned };
    this.guestToken = String(m.token || '');
    this.startMatch();
  }

  startMatch() {
    this.wants = { host: false, guest: false };
    this.state = createMatch({ players: [this.mine, this.guest], seed: newSeed() });
    this.view = viewFor(this.state, 0);
    this.emit({ type: 'ready' });
    this.room.send({ t: 'start', me: 1, view: viewFor(this.state, 1) });
    this.emit({ type: 'view', view: this.view });
  }

  broadcast() {
    this.view = viewFor(this.state, 0);
    this.emit({ type: 'view', view: this.view });
    this.room.send({ t: 'state', view: viewFor(this.state, 1) });
  }

  submit(action) {
    if (!this.state) return;
    try {
      this.state = applyAction(this.state, { ...action, player: 0 });
      this.broadcast();
    } catch (e) {
      if (e instanceof RuleError) this.emit({ type: 'rejected', reason: e.message });
      else throw e;
    }
  }

  rematch() {
    this.wants.host = true;
    this.emit({ type: 'rematch', mine: true, theirs: this.wants.guest });
    this.maybeRematch();
  }

  maybeRematch() {
    this.emit({ type: 'rematch', mine: this.wants.host, theirs: this.wants.guest });
    if (this.wants.host && this.wants.guest && this.guest) this.startMatch();
  }

  leave() { try { this.room.send({ t: 'bye' }); } catch { /* noop */ } this.room.close(); this.listeners.clear(); }
}

export class OnlineGuest extends Session {
  constructor({ name, deck, passive, owned, roomId }, makeRoom = createRoom) {
    super();
    this.kind = 'guest';
    this.me = 1;
    this.mine = { name, deck, passive, owned };
    this.roomId = roomId;
    this.makeRoom = makeRoom;
    this.token = Math.random().toString(36).slice(2) + Date.now().toString(36);
    this.wants = { mine: false, theirs: false };
    this.connect();
  }

  connect() {
    this.room?.close();
    this.setStatus('connecting');
    this.room = this.makeRoom('guest', this.roomId, {
      onStatus: (s) => this.setStatus(s),
      onOpen: () => this.room.send({ t: 'hello', v: PROTOCOL, name: this.mine.name, deck: this.mine.deck, passive: this.mine.passive, owned: this.mine.owned, token: this.token }),
      onMessage: (m) => this.onMessage(m),
      onClose: () => this.setStatus('disconnected', 'ホストとの接続が切れました'),
      onError: (msg) => this.setStatus('error', msg),
    });
  }

  onMessage(m) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'busy') { this.setStatus('error', 'このルームには、すでに別の相手がいます'); return; }
    if (m.t === 'reject') {
      if (m.fatal) this.setStatus('error', m.reason);
      else { if (m.view) this.setView(m.view); this.emit({ type: 'rejected', reason: m.reason }); }
      return;
    }
    if (m.t === 'bye') { this.setStatus('disconnected', '相手が退出しました'); return; }
    if (m.t === 'start') {
      this.wants = { mine: false, theirs: false };
      this.me = m.me;
      this.setView(m.view);
      this.setStatus('connected');
      this.emit({ type: 'ready' });
    } else if (m.t === 'state') {
      this.setView(m.view);
    }
  }

  setView(view) { this.view = view; this.emit({ type: 'view', view }); }

  submit(action) {
    if (this.status !== 'connected') return;
    this.room.send({ t: 'action', action: { type: action.type, cardId: action.cardId, takeId: action.takeId } });
  }

  rematch() {
    this.wants.mine = true;
    this.room.send({ t: 'rematch' });
    this.emit({ type: 'rematch', mine: true, theirs: false });
  }

  reconnect() { this.connect(); }
  leave() { try { this.room.send({ t: 'bye' }); } catch { /* noop */ } this.room.close(); this.listeners.clear(); }
}
