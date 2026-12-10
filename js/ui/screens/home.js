import { h } from '../dom.js';
import { deckIsReady } from '../../store/storage.js';
import { toast } from '../overlay.js';
import { BRAND } from '../../brand.js';
import { goldChip } from '../components/gold.js';

export function mount(root, ctx) {
  const d = ctx.data.decks[ctx.data.activeDeck];
  const ready = deckIsReady(d, ctx.data.owned);
  const item = (label, sub, to, primary) => h('button', {
    type: 'button', class: `menu-item${primary ? ' primary' : ''}`, onClick: () => ctx.go(to),
  }, h('b', null, label), h('small', null, sub));

  root.append(h('main', { class: 'screen home' },
    h('div', { class: 'hero' },
      h('h1', { class: 'logo' }, h('span', null, BRAND.logo)),
      h('p', { class: 'tagline' }, BRAND.tagline)),
    h('div', { class: 'deck-status' + (ready ? '' : ' warn') },
      ready ? `使用中: ${d.name}(50枚)` : `使用中: ${d.name} は ${d.cards.length}/50枚。デッキを仕上げよう`,
      h('span', { class: 'wallet' }, '所持', goldChip(ctx.data.gold))),
    h('nav', { class: 'menu', 'aria-label': 'メニュー' },
      item('CPUと対戦', '3ラウンド先取のひとり用', 'cpu', true),
      item('オンライン対戦', '通信IDを決めて友達と1対1', 'lobby'),
      item('デッキ編成', '持っているカードから50枚を選ぶ', 'deck'),
      item('ショップ', 'ゴールドでカードを買う', 'shop'),
      item('ルール・相性表', '遊び方、属性の強弱、効果の一覧', 'rules'),
      item('元ネタ表', '流行語カードの由来を調べる', 'origins')),
    h('footer', { class: 'home-foot' },
      ctx.installPrompt ? h('button', {
        type: 'button', class: 'btn small', onClick: async () => {
          ctx.installPrompt.prompt();
          await ctx.installPrompt.userChoice.catch(() => {});
          ctx.installPrompt = null;
        },
      }, 'ホーム画面に追加') : null,
      h('span', { class: 'ver' }, `v${ctx.version}`))));
  if (!ready) setTimeout(() => toast('デッキが50枚になると対戦できます'), 400);
}
