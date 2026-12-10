// バフ・デバフ・状態異常の定義(BTCGバフ・デバフ・パッシブ集)と、カード説明文の自動生成。
// atk: 自分の与ダメージ倍率 {g:対象グループ, v}  /  take: 自分が受けるダメージ倍率 {g, v}
// hit: 命中率の増減 / crit: クリティカル率の増減 / 他は専用フラグ
const ALL = 'all';
const mk = (name, kind, desc, extra = {}) => ({ name, kind, desc, ...extra });

export const STATUS = {
  // ---- バフ ----
  charge:        mk('チャージ', 'buff', '物理ダメージ+30%', { atk: { g: 'phys', v: 0.3 } }),
  enecharge:     mk('エネチャージ', 'buff', '魔法ダメージ+30%', { atk: { g: 'magic', v: 0.3 } }),
  conceptcharge: mk('コンセプトチャージ', 'buff', '音波・時間ダメージ+30%', { atk: { g: 'concept', v: 0.3 } }),
  mentalcharge:  mk('メンタルチャージ', 'buff', '気力・精神ダメージ+30%', { atk: { g: 'mental', v: 0.3 } }),
  elementcharge: mk('エレメントチャージ', 'buff', '元素ダメージ+30%', { atk: { g: 'element', v: 0.3 } }),
  heatup:        mk('ヒートアップ', 'buff', '与ダメージ+25%', { atk: { g: ALL, v: 0.25 } }),
  focus:         mk('集中', 'buff', 'クリティカル率+25%', { crit: 0.25 }),
  pierce:        mk('貫通', 'buff', '耐性を無視(吸収・反射は不可)', { pierce: true }),
  shield:        mk('シールド', 'buff', '物理被ダメージ-30%', { take: { g: 'phys', v: -0.3 } }),
  eneshield:     mk('エネシールド', 'buff', '魔法被ダメージ-30%', { take: { g: 'magic', v: -0.3 } }),
  conceptshield: mk('コンセプトシールド', 'buff', '音波・時間被ダメージ-30%', { take: { g: 'concept', v: -0.3 } }),
  mentalshield:  mk('メンタルシールド', 'buff', '気力・精神被ダメージ-30%', { take: { g: 'mental', v: -0.3 } }),
  elementshield: mk('エレメントシールド', 'buff', '元素被ダメージ-30%', { take: { g: 'element', v: -0.3 } }),
  protection:    mk('プロテクション', 'buff', '被ダメージ-25%', { take: { g: ALL, v: -0.25 } }),
  dummy:         mk('ダミー', 'buff', 'ダメージを100まで肩代わり', { dummy: true }),
  invisible:     mk('透明', 'buff', 'ダメージを無効化', { invisible: true }),
  counter:       mk('カウンタ', 'buff', '受ける攻撃を反射', { counter: 1 }),
  highcounter:   mk('ハイカウンタ', 'buff', '受ける攻撃を1.5倍で反射', { counter: 1.5 }),
  resist:        mk('レジスト', 'buff', 'かかっているデバフをすべて消す', { instant: true }),
  // ---- デバフ ----
  break:         mk('ブレイク', 'debuff', '物理ダメージ-30%', { atk: { g: 'phys', v: -0.3 } }),
  enebreak:      mk('エネブレイク', 'debuff', '魔法ダメージ-30%', { atk: { g: 'magic', v: -0.3 } }),
  conceptbreak:  mk('コンセプトブレイク', 'debuff', '音波・時間ダメージ-30%', { atk: { g: 'concept', v: -0.3 } }),
  mentalbreak:   mk('メンタルブレイク', 'debuff', '気力・精神ダメージ-30%', { atk: { g: 'mental', v: -0.3 } }),
  elementbreak:  mk('エレメントブレイク', 'debuff', '元素ダメージ-30%', { atk: { g: 'element', v: -0.3 } }),
  heatdown:      mk('ヒートダウン', 'debuff', '与ダメージ-25%', { atk: { g: ALL, v: -0.25 } }),
  confuse:       mk('錯乱', 'debuff', 'クリティカル率-10%', { crit: -0.1 }),
  expose:        mk('エクスポーズ', 'debuff', '物理被ダメージ+30%', { take: { g: 'phys', v: 0.3 } }),
  eneexpose:     mk('エネエクスポーズ', 'debuff', '魔法被ダメージ+30%', { take: { g: 'magic', v: 0.3 } }),
  conceptexpose: mk('コンセプトエクスポーズ', 'debuff', '音波・時間被ダメージ+30%', { take: { g: 'concept', v: 0.3 } }),
  mentalexpose:  mk('メンタルエクスポーズ', 'debuff', '気力・精神被ダメージ+30%', { take: { g: 'mental', v: 0.3 } }),
  elementexpose: mk('エレメントエクスポーズ', 'debuff', '元素被ダメージ+30%', { take: { g: 'element', v: 0.3 } }),
  vulnerable:    mk('ヴァルネラブル', 'debuff', '被ダメージ+25%', { take: { g: ALL, v: 0.25 } }),
  misread:       mk('ミスリード', 'debuff', '命中率-25%', { hit: -0.25 }),
  fragile:       mk('フラジャイル', 'debuff', '弱点で受けるダメージが2倍', { fragile: true }),
  dispel:        mk('ディスペル', 'debuff', '相手のバフをすべて消す', { instant: true }),
  burn:          mk('炎上', 'debuff', '毎ターン15ダメージ(2〜3ターン)', { dot: 15, rand: [2, 3] }),
  freeze:        mk('氷結', 'debuff', '攻撃できない / 物理被ダメージ+25%', { noAttack: true, take: { g: 'phys', v: 0.25 } }),
  shock:         mk('感電', 'debuff', '命中率-15%・相手の攻撃が当たりやすい(2〜3ターン)', { shock: true, rand: [2, 3] }),
};

// 表示用の短いアイコン文字(絵文字を使わず、ひと目で区別できる1〜2文字)
export const STATUS_ICON = {
  charge: '力', enecharge: '魔', conceptcharge: '概', mentalcharge: '心', elementcharge: '元', heatup: '熱', focus: '集',
  pierce: '貫', shield: '盾', eneshield: '魔盾', conceptshield: '概盾', mentalshield: '心盾', elementshield: '元盾',
  protection: '守', dummy: '偽', invisible: '透', counter: '返', highcounter: '返+', resist: '解',
  break: '崩', enebreak: '魔崩', conceptbreak: '概崩', mentalbreak: '心崩', elementbreak: '元崩', heatdown: '冷',
  confuse: '乱', expose: '裂', eneexpose: '魔裂', conceptexpose: '概裂', mentalexpose: '心裂', elementexpose: '元裂',
  vulnerable: '弱', misread: '迷', fragile: '脆', dispel: '散', burn: '炎', freeze: '凍', shock: '電',
};

// パッシブ(バトル前に1つセット)
export const PASSIVES = {
  booster:      { name: 'ブースタ', desc: '攻撃力+10%', atk: 0.1 },
  hibooster:    { name: 'ハイブースタ', desc: '攻撃力+20%', atk: 0.2 },
  superbooster: { name: 'スーパーブースタ', desc: '攻撃力+30%', atk: 0.3 },
  block:        { name: 'ブロック', desc: '防御力+10%(被ダメージ-10%)', def: 0.1 },
  hiblock:      { name: 'ハイブロック', desc: '防御力+20%(被ダメージ-20%)', def: 0.2 },
  superblock:   { name: 'スーパーブロック', desc: '防御力+30%(被ダメージ-30%)', def: 0.3 },
  autoheatup:   { name: 'オートヒートアップ', desc: 'バトル開始時に1ターンのヒートアップ', auto: [['heatup', 1]] },
  autoprotect:  { name: 'オートプロテクション', desc: 'バトル開始時に1ターンのプロテクション', auto: [['protection', 1]] },
  autocounter:  { name: 'オートカウンタ', desc: 'バトル開始時に1ターンのカウンタ', auto: [['counter', 1]] },
  autohicounter:{ name: 'オートハイカウンタ', desc: 'バトル開始時に1ターンのハイカウンタ', auto: [['highcounter', 1]] },
  pursuit:      { name: '追撃の心得', desc: '相手がデバフ状態のとき与ダメージ+20%', pursuit: 0.2 },
  laststand:    { name: '背水の陣', desc: 'HPが20%を下回ると自動でヒートアップ+プロテクション', laststand: true },
};

export const CATEGORY = {
  atk:  { label: '攻撃', short: '攻' },
  def:  { label: '防御', short: '守' },
  heal: { label: '回復', short: '治' },
  spc:  { label: '特殊', short: '特' },
};
export const CAT_ORDER = ['atk', 'def', 'heal', 'spc'];

const TARGET = { self: '自身', enemy: '相手' };

/** カードの効果文を構造データから作る */
export function describeFx(fx) {
  if (fx.k === 'dmg') return null; // 属性込みで describeCard が作る
  if (fx.k === 'guard') return `相手の次ターンの攻撃を${fx.n}減らす。`;
  if (fx.k === 'heal') return `自身のHPを${fx.n}回復する。`;
  if (fx.k === 'status') {
    const st = STATUS[fx.id];
    if (fx.id === 'resist') return '自身のデバフをすべて消す。';
    if (fx.id === 'dispel') return '相手のバフをすべて消す。';
    if (fx.id === 'dummy') return '自身にダミー(ダメージ100を肩代わり)を召喚する。';
    if (st.rand) return `${TARGET[fx.to]}を${st.name}状態にする(${st.rand[0]}〜${st.rand[1]}ターン)。`;
    return fx.to === 'enemy'
      ? `相手を${fx.t}ターン${st.name}状態にする。`
      : `自身に${fx.t}ターン${st.name}を付与する。`;
  }
  return '';
}

export function describeCard(card) {
  const parts = [];
  for (const fx of card.fx) {
    if (fx.k === 'dmg') parts.push(`相手に${card.el}属性で${fx.n}ダメージ与える。`);
    else {
      const t = describeFx(fx);
      if (t) parts.push(fx.k === 'status' && card.cat === 'atk' ? `さらに${t}` : t);
    }
  }
  return parts.join('');
}

/** カードタイルや一覧に出す短い効果表示。 num: 数値つき(ダメージ/軽減/回復)、self/enemy: バフ・デバフ */
export function fxTokens(card) {
  const out = [];
  for (const fx of card.fx) {
    if (fx.k === 'dmg') out.push({ kind: 'num', n: fx.n, unit: 'ダメージ' });
    else if (fx.k === 'guard') out.push({ kind: 'num', n: fx.n, unit: '軽減' });
    else if (fx.k === 'heal') out.push({ kind: 'num', n: fx.n, unit: '回復' });
    else if (fx.k === 'status') {
      const st = STATUS[fx.id];
      const text = fx.id === 'resist' ? 'デバフ解除' : fx.id === 'dispel' ? 'バフ解除' : st.name;
      const t = fx.t ? `${fx.t}T` : st.rand ? `${st.rand[0]}〜${st.rand[1]}T` : '';
      out.push({ kind: fx.to === 'self' ? 'self' : 'enemy', who: fx.to === 'self' ? '自分' : '相手', text, t });
    }
  }
  return out;
}

export const CATEGORY_HINT = {
  atk: '相手にダメージ。使うと自分の属性がその属性に変わる',
  def: '相手の次の攻撃を軽減する',
  heal: '自分のHPを回復する',
  spc: 'バフ・デバフなどの特殊効果',
};
