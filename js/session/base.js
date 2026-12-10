// 対戦セッションの共通部分。画面(battle.js)は「セッション」だけを見て動く。
//   session.me          … 自分のプレイヤー番号(0 or 1)
//   session.view        … 自分から見える state(相手のデッキなどは隠れている)
//   session.submit(a)   … 行動を送る  /  session.rematch() / session.leave()
//   session.on(fn)      … fn({type:'view'|'status'|'rejected'|'rematch'|'ready', ...})
export class Session {
  constructor() { this.listeners = new Set(); this.view = null; this.me = 0; this.status = 'ok'; }
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit(ev) { for (const fn of [...this.listeners]) fn(ev); }
  setStatus(status, message = '') { this.status = status; this.emit({ type: 'status', status, message }); }
  get opponentName() { return this.view ? this.view.players[1 - this.me].name : ''; }
  submit() {}
  rematch() {}
  leave() {}
}

/** 受け取った行動から、許可したフィールドだけを取り出す(通信相手の入力は信用しない) */
export function sanitizeAction(a, player) {
  if (!a || typeof a !== 'object') return null;
  if (a.type === 'PLAY_CARD' && typeof a.cardId === 'string') return { type: 'PLAY_CARD', player, cardId: a.cardId };
  if (a.type === 'SWAP_CARD' && typeof a.takeId === 'string') return { type: 'SWAP_CARD', player, takeId: a.takeId };
  if (a.type === 'END_TURN') return { type: 'END_TURN', player };
  return null;
}

export const cleanName = (n, fallback) => String(n || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 12) || fallback;
