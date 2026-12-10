// 属性と相性表(BTCG攻撃属性集)。
// 各属性が「防御側」のとき: weak=弱点(ダメージ増) / resist=耐性(ダメージ減) / absorb=吸収(回復) / reflect=反射(相手に返す)
export const ELEMENT_TABLE = {
  火炎: { weak: '流水', resist: '氷結', absorb: '蒸気', reflect: '核熱' },
  流水: { weak: '電撃', resist: '火炎', absorb: '氷結', reflect: '疾風' },
  蒸気: { weak: '氷結', resist: '流水', absorb: '火炎', reflect: '疾風' },
  氷結: { weak: '火炎', resist: '蒸気', absorb: '流水', reflect: '魔法' },
  疾風: { weak: '電撃', resist: '蒸気', absorb: '音波', reflect: '物理' },
  電撃: { weak: '念動', resist: '疾風', absorb: '核熱', reflect: '魔法' },
  音波: { weak: '精神', resist: '物理', absorb: '疾風', reflect: '気力' },
  時間: { weak: '念動', resist: '魔法', absorb: '祝福', reflect: '呪怨' },
  念動: { weak: '時間', resist: '物理', absorb: '気力', reflect: '祝福' },
  核熱: { weak: '氷結', resist: '火炎', absorb: '物理', reflect: '電撃' },
  祝福: { weak: '呪怨', resist: '魔法', absorb: '精神', reflect: '念動' },
  呪怨: { weak: '祝福', resist: '念動', absorb: '精神', reflect: '魔法' },
  精神: { weak: '呪怨', resist: '祝福', absorb: '気力', reflect: '念動' },
  気力: { weak: '呪怨', resist: '精神', absorb: '魔法', reflect: '音波' },
  物理: { weak: '魔法', resist: '疾風', absorb: '気力', reflect: '核熱' },
  魔法: { weak: '物理', resist: '時間', absorb: '精神', reflect: '呪怨' },
};

export const ELEMENTS = Object.keys(ELEMENT_TABLE);

// バフ・デバフの対象グループ(チャージ/シールド等が効く属性の範囲)
export const GROUP_OF = {
  物理: 'phys', 魔法: 'magic', 音波: 'concept', 時間: 'concept', 気力: 'mental', 精神: 'mental',
  火炎: 'element', 流水: 'element', 蒸気: 'element', 氷結: 'element', 疾風: 'element', 電撃: 'element', 核熱: 'element',
  念動: 'other', 祝福: 'other', 呪怨: 'other',
};

// 表示用の色(付箋のマステ色など)
export const ELEMENT_COLOR = {
  火炎: '#ff6a3d', 流水: '#3b9cff', 蒸気: '#9fb8c7', 氷結: '#7fe3ff', 疾風: '#62dd94', 電撃: '#ffd53a',
  音波: '#b98aff', 時間: '#8c98d6', 念動: '#ff7bd0', 核熱: '#ff3d6e', 祝福: '#ffe99a', 呪怨: '#8b4bbd',
  精神: '#ff93b4', 気力: '#ffa94d', 物理: '#b7bcc2', 魔法: '#5870ff',
};

/** 防御側の属性 defEl に攻撃属性 atkEl が当たったときの関係: 'weak' | 'resist' | 'absorb' | 'reflect' | null */
export function relation(defEl, atkEl) {
  const t = defEl && ELEMENT_TABLE[defEl];
  if (!t) return null;
  if (t.absorb === atkEl) return 'absorb';
  if (t.reflect === atkEl) return 'reflect';
  if (t.weak === atkEl) return 'weak';
  if (t.resist === atkEl) return 'resist';
  return null;
}
export const RELATION_LABEL = { weak: '弱点', resist: '耐性', absorb: '吸収', reflect: '反射' };
