// アプリの名前まわりの設定。名前を変えるときは、まずここを書き換えます。
// (index.html / manifest.webmanifest / sw.js / package.json にも名前があるので、README の「名前を変えるとき」を参照)
export const BRAND = {
  name: 'BUZZ CLASH',            // 正式名(タイトル・共有メッセージ)
  kana: 'バズクラッシュ',          // 読み
  logo: 'BUZZ',                  // ホームの大きなロゴ文字
  tagline: '流行語カードバトル',   // ロゴの下の一言
  peerPrefix: 'buzz-',           // 通信IDの前につける文字(他のアプリのIDとぶつからないように)
  storageKey: 'buzzclash.v1',    // 端末内の保存データの名前
  legacyStorageKeys: ['btcg.v1'], // 前の名前で保存されたデータがあれば引き継ぐ
};
