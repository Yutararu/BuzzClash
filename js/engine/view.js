// 相手に見せてよい情報だけの state を作る(ホストが相手へ送る用)。
// 隠す: 相手のデッキ内容・未使用カード・パッシブ・乱数。見せる: 使用済みカード・HP・SP・属性・状態。
export function viewFor(state, me) {
  const v = structuredClone(state);
  delete v.rng;
  const o = v.players[1 - me];
  o.deckSize = o.deck.length;
  o.deck = null;
  o.owned = null;
  if (v.phase !== 'over') o.passive = null;
  return v;
}
