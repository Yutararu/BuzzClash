// ショップの値段と、対戦の報酬。
import { ECONOMY } from '../config.js';

/** カードごとに値段を決めたいときはここに {'c012': 300} の形で書く(レア度の基本価格より優先) */
export const PRICE_OVERRIDE = {};

export const priceOf = (card) => PRICE_OVERRIDE[card.id] ?? ECONOMY.PRICE[card.r];

/** kind: 'cpu' | 'host' | 'guest'(オンラインは host/guest どちらも online 扱い) */
export const rewardFor = (kind, won) => ECONOMY.REWARD[kind === 'cpu' ? 'cpu' : 'online'][won ? 'win' : 'lose'];
