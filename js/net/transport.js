// 通信の土台。PeerJS(WebRTC)を使い、「通信ID」でホストとゲストを結ぶ。
// ホストが自分で決めた合言葉でルームを作り、ゲストが同じ合言葉を入力すると繋がる。
// 同じインターフェース(send/close と onOpen/onMessage/onClose/onError)を持つ偽物に差し替えれば、テストもできる。

import { BRAND } from '../brand.js';

export const ID_PREFIX = BRAND.peerPrefix;
export const ID_RULE = '3〜20文字の英数字・ハイフン・アンダースコア(先頭と末尾は英数字)';

export function normalizeRoomId(raw) {
  return String(raw || '').trim().toLowerCase();
}

export function validateRoomId(raw) {
  const id = normalizeRoomId(raw);
  return /^[a-z0-9][a-z0-9_-]{1,18}[a-z0-9]$/.test(id) ? { ok: true, id } : { ok: false, message: `通信IDは${ID_RULE}にしてください` };
}

export function randomRoomId() {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let s = '';
  for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

const PEER_SRC = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';

function loadPeerJs() {
  if (globalThis.Peer) return Promise.resolve(globalThis.Peer);
  return new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = PEER_SRC;
    el.onload = () => (globalThis.Peer ? resolve(globalThis.Peer) : reject(new Error('PeerJS')));
    el.onerror = () => reject(new Error('PeerJS'));
    document.head.appendChild(el);
  });
}

/** ルーム(ホスト側 / ゲスト側)。handlers: onStatus, onOpen, onMessage, onClose, onError */
export function createRoom(role, roomId, handlers) {
  let peer = null;
  let conn = null;
  let closed = false;
  const room = {
    role,
    get connected() { return !!(conn && conn.open); },
    send(msg) { if (conn && conn.open) conn.send(msg); },
    close() {
      closed = true;
      try { conn?.close(); } catch { /* noop */ }
      try { peer?.destroy(); } catch { /* noop */ }
    },
  };

  const bind = (c) => {
    conn = c;
    c.on('open', () => handlers.onOpen?.());
    c.on('data', (d) => handlers.onMessage?.(d));
    c.on('close', () => { if (conn === c && !closed) handlers.onClose?.(); });
    c.on('error', () => handlers.onError?.('通信エラーが発生しました'));
  };

  loadPeerJs().then((Peer) => {
    if (closed) return;
    const fullId = ID_PREFIX + roomId;
    if (role === 'host') {
      peer = new Peer(fullId);
      peer.on('open', () => handlers.onStatus?.('waiting'));
      peer.on('connection', (c) => {
        if (conn && conn.open) { c.on('open', () => { c.send({ t: 'busy' }); setTimeout(() => c.close(), 300); }); return; }
        bind(c);
      });
    } else {
      peer = new Peer();
      peer.on('open', () => {
        handlers.onStatus?.('connecting');
        bind(peer.connect(fullId, { reliable: true }));
        setTimeout(() => { if (!closed && !(conn && conn.open)) handlers.onError?.('相手に繋がりません。IDが合っているか、ホストが待機中か確認してください'); }, 15000);
      });
    }
    peer.on('disconnected', () => { try { peer.reconnect(); } catch { /* noop */ } });
    peer.on('error', (err) => {
      const t = err?.type;
      if (t === 'unavailable-id') handlers.onError?.('そのIDはすでに使われています。別のIDにしてください');
      else if (t === 'peer-unavailable') handlers.onError?.('その通信IDのルームが見つかりません。ホストが待機中か確認してください');
      else if (t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'socket-closed') handlers.onError?.('通信サーバーに接続できません。ネットワークを確認してください');
      else handlers.onError?.('通信エラー: ' + (t || '不明'));
    });
  }).catch(() => handlers.onError?.('通信ライブラリを読み込めません。オンラインで一度開いてから、もう一度試してください'));

  return room;
}
