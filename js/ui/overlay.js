// トースト(一瞬だけ出るメッセージ)とモーダル(ダイアログ)。
import { h } from './dom.js';

let toastTimer = null;
export function toast(msg) {
  let el = document.getElementById('toast');
  if (!el) { el = h('div', { id: 'toast', role: 'status', 'aria-live': 'polite' }); document.body.append(el); }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

/** modal({title, body, actions:[{label, primary, onClick}], dismissable}) → { close } */
export function modal({ title, body, actions = [], dismissable = true, wide = false, cls = '' }) {
  const prevFocus = document.activeElement;
  const close = () => {
    back.remove();
    document.removeEventListener('keydown', onKey);
    prevFocus?.focus?.();
  };
  const onKey = (e) => { if (e.key === 'Escape' && dismissable) close(); };
  const btns = actions.map((a) => h('button', {
    type: 'button', class: `btn${a.primary ? ' primary' : ''}${a.danger ? ' danger' : ''}`,
    onClick: () => { if (a.onClick) a.onClick(); if (a.keepOpen !== true) close(); },
  }, a.label));
  const box = h('div', { class: `modal-box${wide ? ' wide' : ''} ${cls}`, role: 'dialog', 'aria-modal': 'true' },
    title ? h('h2', { class: 'modal-title' }, title) : null,
    h('div', { class: 'modal-body' }, body),
    btns.length ? h('div', { class: 'modal-actions' }, btns) : null);
  const back = h('div', { class: 'modal-back', onClick: (e) => { if (e.target === back && dismissable) close(); } }, box);
  document.body.append(back);
  document.addEventListener('keydown', onKey);
  (btns.find((b) => b.classList.contains('primary')) || btns[0] || box).focus?.({ preventScroll: true });
  box.scrollTop = 0;
  return { close, box };
}
