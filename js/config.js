// ルール定数。数値バランスを変えたいときはここを編集します。
export const RULES = {
  HP_MAX: 500,              // HP(固定値)
  SP_MAX: 200,              // SP(固定値)
  SP_REGEN: 20,             // 毎ターン回復するSP
  WINS_TO_MATCH: 3,         // 先に取ったほうが勝ちのラウンド数
  DECK_SIZE: 50,            // デッキ枚数(全200種から重複なしで50枚)
  PLAYS_PER_TURN: 2,        // 1ターンに使える枠(同じ区分は2枚使えない)
  TURN_LIMIT: 20,           // 1ラウンドの各プレイヤーのターン上限(超えたらHPの割合で判定)

  BASE_HIT: 0.95,           // 基本命中率
  BASE_CRIT: 0.10,          // 基本クリティカル率
  CRIT_MULT: 1.5,           // クリティカル倍率

  WEAK_MULT: 1.5,           // 弱点
  FRAGILE_WEAK_MULT: 2.0,   // フラジャイル中の弱点
  RESIST_MULT: 0.5,         // 耐性
  // 吸収: 受けるダメージ分回復 / 反射: そのまま相手に返す

  BURN_DAMAGE: 15,          // 炎上
  DUMMY_HP: 100,            // ダミーが肩代わりできる量
  SHOCK_SELF_HIT: -0.15,    // 感電中の自分の命中率
  SHOCK_ENEMY_HIT: 0.05,    // 感電中の相手に対する命中率ボーナス

  // バトル開始時系パッシブをラウンド開始ごとに付与するか(false なら最初のラウンドのみ)
  AUTO_PASSIVE_EVERY_ROUND: true,
  LAST_STAND_RATIO: 0.2,    // 背水の陣の発動ライン
  LAST_STAND_TURNS: 2,
};

// ゴールドとショップ。数値はここで調整できます(カードごとの値段を変えたいときは data/shop.js の PRICE_OVERRIDE)。
export const ECONOMY = {
  // 対戦が終わったときにもらえるゴールド。オンライン対戦の勝ちが一番多い
  REWARD: { cpu: { win: 100, lose: 25 }, online: { win: 250, lose: 40 } },
  // ショップの値段(レア度ごと)。強いカードほど高い
  PRICE: { 1: 60, 2: 120, 3: 250, 4: 500, 5: 1000, 6: 2000 },
};
