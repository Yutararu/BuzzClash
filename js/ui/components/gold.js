// ゴールド表示(金色の丸いGマーク + 数字)
import { h } from '../dom.js';

const fmt = (n) => (typeof n === 'number' ? n.toLocaleString('ja-JP') : String(n)); // '+100' のような文字列もそのまま出せる
export const goldChip = (n, cls = '') => h('span', { class: `gold ${cls}`, 'aria-label': `${n}ゴールド` }, h('i', { 'aria-hidden': 'true' }, 'G'), fmt(n));
