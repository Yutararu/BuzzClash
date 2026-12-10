// 小さなDOM組み立て補助。文字は必ず textContent 経由で入れる(カード名などに記号が入っても安全)。
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'style' && typeof v === 'object') {
      for (const [sk, sv] of Object.entries(v)) (sk.startsWith('--') ? el.style.setProperty(sk, sv) : (el.style[sk] = sv));
    } else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function segmented(options, value, onChange, cls = '') {
  const wrap = h('div', { class: `seg ${cls}`, role: 'group' });
  const draw = (v) => {
    wrap.replaceChildren(...options.map((o) => h('button', {
      type: 'button', class: `seg-btn${o.value === v ? ' on' : ''}`, 'aria-pressed': String(o.value === v),
      onClick: () => { draw(o.value); onChange(o.value); },
    }, o.label)));
  };
  draw(value);
  return wrap;
}
