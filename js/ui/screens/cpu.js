// CPU対戦の準備: デッキと強さを選ぶ。
import { h, segmented } from '../dom.js';
import { PASSIVES } from '../../data/effects.js';
import { CPU_LEVELS } from '../../players/cpu.js';
import { LocalSession } from '../../session/localSession.js';
import { deckIsReady } from '../../store/storage.js';
import { cleanName } from '../../session/base.js';
import { ECONOMY } from '../../config.js';
import { goldChip } from '../components/gold.js';

export function mount(root, ctx) {
  const desc = { easy: 'ほぼランダムに指す。まずは操作に慣れたい人向け', normal: 'ダメージや相性を見て、無駄の少ない手を選ぶ', hard: '2枚の組み合わせと、相手の返しまで読んで動く' };
  const deckBox = h('div', { class: 'slot-tabs' });
  const levelNote = h('p', { class: 'muted small' }, desc[ctx.data.cpuLevel]);
  const startBtn = h('button', { type: 'button', class: 'btn primary big', onClick: start }, '対戦をはじめる');
  const warn = h('p', { class: 'warn-text' });

  function drawDecks() {
    deckBox.replaceChildren(...ctx.data.decks.map((d, i) => h('button', {
      type: 'button', class: `slot${i === ctx.data.activeDeck ? ' on' : ''}`,
      onClick: () => { ctx.data.activeDeck = i; ctx.save(); drawDecks(); },
    }, h('b', null, d.name), h('small', null, deckIsReady(d, ctx.data.owned) ? '50枚 OK' : `${d.cards.length}/50枚`))));
    const d = ctx.data.decks[ctx.data.activeDeck];
    const ok = deckIsReady(d, ctx.data.owned);
    startBtn.disabled = !ok;
    warn.replaceChildren(...(ok ? [] : ['このデッキは50枚になっていません。', h('button', { type: 'button', class: 'linklike', onClick: () => ctx.go('deck') }, 'デッキ編成へ')]));
    passiveLine.textContent = d.passive ? `パッシブ: ${PASSIVES[d.passive].name}(${PASSIVES[d.passive].desc})` : 'パッシブ: なし(デッキ編成で選べます)';
  }
  const passiveLine = h('p', { class: 'muted small' });

  function start() {
    const d = ctx.data.decks[ctx.data.activeDeck];
    if (!deckIsReady(d, ctx.data.owned)) return;
    const session = new LocalSession({ name: cleanName(ctx.data.profile.name, 'あなた'), deck: d.cards, passive: d.passive, owned: ctx.data.owned, level: ctx.data.cpuLevel });
    ctx.go('battle', { session });
  }

  root.append(h('main', { class: 'screen setup' },
    h('header', { class: 'bar-top' },
      h('button', { type: 'button', class: 'back', onClick: () => ctx.go('home', {}, { push: false }) }, '‹ もどる'),
      h('h1', null, 'CPUと対戦')),
    h('section', { class: 'panel' },
      h('h2', null, '使うデッキ'), deckBox, passiveLine, warn),
    h('section', { class: 'panel' },
      h('h2', null, 'CPUの強さ'),
      segmented(Object.entries(CPU_LEVELS).map(([value, { label }]) => ({ value, label })), ctx.data.cpuLevel, (v) => { ctx.data.cpuLevel = v; ctx.save(); levelNote.textContent = desc[v]; }),
      levelNote),
    h('section', { class: 'panel' },
      h('h2', null, 'ルールと報酬'),
      h('p', { class: 'muted small' }, 'CPUは、あなたと同じデッキ・パッシブで戦います。'),
      h('div', { class: 'reward-line' }, h('span', null, '勝ち'), goldChip(ECONOMY.REWARD.cpu.win), h('span', null, '負け'), goldChip(ECONOMY.REWARD.cpu.lose))),
    startBtn));
  drawDecks();
}
