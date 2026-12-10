// 「画面の見方」ダイアログ。実際の部品を使って説明するので、見た目と説明がずれない。
import { h } from '../dom.js';
import { modal } from '../overlay.js';
import { CARDS } from '../../data/cards.js';
import { tileEl } from './card.js';
import { RULES } from '../../config.js';

export function showHelp() {
  const sample = CARDS.find((c) => c.cat === 'atk' && c.r === 4) || CARDS[0];
  const tile = tileEl(sample, () => {});
  tile.classList.add('demo');
  const row = (k, v) => h('li', null, h('b', null, k), h('span', null, v));
  modal({
    title: '画面の見方', cls: 'help',
    body: h('div', { class: 'help-body' },
      h('h3', null, '1ターンの流れ'),
      h('ol', { class: 'steps' },
        h('li', null, h('b', null, 'カードをタップして選ぶ'), h('small', null, '下の詳細に効果と元ネタが出ます')),
        h('li', null, h('b', null, '「使う」を押す'), h('small', null, `1ターンに${RULES.PLAYS_PER_TURN}枚まで。同じ区分(攻+攻など)は使えません`)),
        h('li', null, h('b', null, '「ターン終了」を押す'), h('small', null, `毎ターン、SPが${RULES.SP_REGEN}回復します`))),
      h('h3', null, 'カードの見方'),
      h('div', { class: 'demo-wrap' }, tile),
      h('ul', { class: 'legend' },
        row('左上の丸', '区分。攻=攻撃 / 守=防御 / 治=回復 / 特=特殊'),
        row('太い数字', 'ダメージ・軽減・回復の大きさ'),
        row('「自分」「相手」の札', 'バフ・デバフ。T=効果が続くターン数'),
        row('右下の SP', 'カードを使うのに必要なSP'),
        row('色の帯と属性', 'そのカードの属性。使うと自分の属性になります'),
        row('緑の枠 / 赤の枠', '相手の今の属性に対して、弱点を突ける / 吸収・反射されて危険')),
      h('h3', null, 'パネルの見方'),
      h('ul', { class: 'legend' },
        row('HP / SP', `HPが0になるとそのラウンドは負け。SPはカードを使うと減ります(最大${RULES.SP_MAX})`),
        row('属性ボタン', '押すと、その属性の弱点・耐性・吸収・反射が見られます'),
        row('小さな札', '緑=バフ 赤=デバフ 青=防御カードの軽減 黄=パッシブ。数字は残りターン。押すと説明が出ます'),
        row('○○○', `ラウンドの獲得数。${RULES.WINS_TO_MATCH}つ取ると勝ちです`))),
    actions: [{ label: 'とじる', primary: true }],
  });
}
