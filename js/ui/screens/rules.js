// ルール説明・属性相性表・効果一覧。データから生成するので、数値を変えても表示が追従する。
import { h, segmented } from '../dom.js';
import { RULES, ECONOMY } from '../../config.js';
import { STATUS, STATUS_ICON, PASSIVES } from '../../data/effects.js';
import { elementTable } from '../components/elementInfo.js';

export function mount(root, ctx) {
  let tab = 'rules';
  const body = h('div', { class: 'rules-body' });
  const R = RULES;
  const li = (...x) => h('li', null, ...x);

  const pages = {
    rules: () => h('div', { class: 'prose' },
      h('h2', null, '勝ち方'),
      h('p', null, `HPを0にするとラウンドを1つ獲得。先に${R.WINS_TO_MATCH}ラウンド取った人の勝ちです。ラウンドごとにHPとSPは全回復しますが、使ったカードは戻りません。`),
      h('h2', null, 'HPとSP'),
      h('ul', null,
        li(`HPは${R.HP_MAX}。0になるとそのラウンドは負けです。`),
        li(`SP(Strategy Point)は最大${R.SP_MAX}。カードを使うたびに減り、自分のターンの始まりに${R.SP_REGEN}回復します。`)),
      h('h2', null, '1ターンにできること'),
      h('ul', null,
        li('カードは1ターンに2枚まで。ただし、同じ区分(攻+攻など)は使えません。'),
        li('山札はありません。デッキの50枚から、使っていないカードならいつでも好きなものを使えます。'),
        li('攻撃カードを使い切ったときだけ、デッキの使っていない1枚(ランダム)と、持っているカードのうちデッキに入っていない1枚を入れ替えられます(カード1枚分の枠を使います)。')),
      h('h2', null, 'カードの区分'),
      h('ul', null,
        li(h('b', null, '攻'), ' … 指定した属性のダメージを与えます。使うと自分の属性がその属性に変わります。'),
        li(h('b', null, '守'), ' … 相手の次のターンの攻撃を軽減します。'),
        li(h('b', null, '治'), ' … 自分のHPを回復します。'),
        li(h('b', null, '特'), ' … バフ・デバフなどで、次のターンの大ダメージを狙います。')),
      h('h2', null, '属性'),
      h('p', null, 'プレイヤーの属性は、最後に使ったカードの属性です(最初は無属性)。攻撃を受けるとき、自分の属性との相性で結果が変わります。'),
      h('ul', null,
        li(`弱点: ダメージ${R.WEAK_MULT}倍`), li(`耐性: ダメージ${R.RESIST_MULT}倍`),
        li('吸収: ダメージを受けず、その分HPが回復'), li('反射: ダメージを受けず、そのまま相手に返る')),
      h('h2', null, 'ゴールドとショップ'),
      h('ul', null,
        li('最初は「基本デッキ」の50枚だけを持っていて、そのままデッキになります。'),
        li(`対戦が終わるともらえます。CPU戦は勝ち${ECONOMY.REWARD.cpu.win}G・負け${ECONOMY.REWARD.cpu.lose}G、オンライン対戦は勝ち${ECONOMY.REWARD.online.win}G・負け${ECONOMY.REWARD.online.lose}Gです。`),
        li('ショップで、持っていないカードをゴールドで買えます。強い(レア度の高い)カードほど高くなります。'),
        li('CPUは、あなたと同じデッキ・パッシブで戦います。買ったカードは、デッキ編成で入れ替えて使います。')),
      h('h2', null, 'ターンの数え方'),
      h('p', null, `自分への「1ターン」の効果は、今のターンと次の自分のターンまで続きます。相手への「1ターン」の効果は、相手の次のターンが終わるまでです。1ラウンドがお互い${R.TURN_LIMIT}ターンを超えたときは、HPの割合が高い方がそのラウンドを獲得します。`),
      h('h2', null, 'ダメージの計算'),
      h('p', null, `命中(基本${Math.round(R.BASE_HIT * 100)}%) → バフ・パッシブ → クリティカル(基本${Math.round(R.BASE_CRIT * 100)}%で${R.CRIT_MULT}倍) → 属性相性 → 相手の防御系の効果 → 防御カードの軽減 の順で計算します。`)),
    el: () => h('div', null, h('p', { class: 'muted' }, '防御側の属性ごとに、どの属性で攻撃すると何が起きるか。名前の色は属性の色です。'), elementTable()),
    fx: () => h('div', { class: 'prose' },
      ['buff', 'debuff'].map((kind) => h('div', null,
        h('h2', null, kind === 'buff' ? 'バフ(自分を強くする)' : 'デバフ(相手を弱くする)'),
        h('ul', { class: 'fx-list' }, Object.entries(STATUS).filter(([, s]) => s.kind === kind).map(([id, s]) =>
          h('li', null, h('span', { class: `fx-icon ${kind}` }, STATUS_ICON[id]), h('b', null, s.name), h('small', null, s.desc)))))),
      h('h2', null, 'パッシブ(バトル前に1つ)'),
      h('ul', { class: 'fx-list' }, Object.values(PASSIVES).map((p) => h('li', null, h('span', { class: 'fx-icon pas' }, '常'), h('b', null, p.name), h('small', null, p.desc)))),
      R.AUTO_PASSIVE_EVERY_ROUND ? h('p', { class: 'muted small' }, '「オート」系はラウンドの始まりごとに付与されます。') : null),
  };
  const draw = () => body.replaceChildren(pages[tab]());
  root.append(h('main', { class: 'screen rules' },
    h('header', { class: 'bar-top' },
      h('button', { type: 'button', class: 'back', onClick: () => ctx.go('home', {}, { push: false }) }, '‹ もどる'),
      h('h1', null, 'ルール・相性表')),
    segmented([{ value: 'rules', label: '遊び方' }, { value: 'el', label: '属性相性' }, { value: 'fx', label: '効果一覧' }], tab, (v) => { tab = v; draw(); }),
    body));
  draw();
}
