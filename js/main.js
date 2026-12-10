// 起動と画面の切り替え。
import { loadData, saveData } from './store/storage.js';
import { BRAND } from './brand.js';
import * as home from './ui/screens/home.js';
import * as deck from './ui/screens/deck.js';
import * as cpu from './ui/screens/cpu.js';
import * as lobby from './ui/screens/lobby.js';
import * as battle from './ui/screens/battle.js';
import * as rules from './ui/screens/rules.js';
import * as origins from './ui/screens/origins.js';
import * as shop from './ui/screens/shop.js';

export const APP_VERSION = '1.3.1';
document.title = BRAND.name;
const screens = { home, deck, cpu, lobby, battle, rules, origins, shop };
const app = document.getElementById('app');
let cleanup = null;
let current = null;

const ctx = {
  data: loadData(),
  save() { saveData(this.data); },
  go,
  version: APP_VERSION,
  installPrompt: null,
  onBack: null, // 画面ごとの「戻る」処理(対戦中は確認ダイアログ)
};

function go(name, params = {}, { push = true } = {}) {
  if (!screens[name]) name = 'home';
  cleanup?.();
  ctx.onBack = null;
  app.replaceChildren();
  current = name;
  if (push && name !== 'home') history.pushState({ screen: name }, '');
  cleanup = screens[name].mount(app, ctx, params) || null;
  window.scrollTo(0, 0);
}

window.addEventListener('popstate', () => {
  if (ctx.onBack) { history.pushState({ screen: current }, ''); ctx.onBack(); return; }
  go('home', {}, { push: false });
});

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  ctx.installPrompt = e;
  if (current === 'home') go('home', {}, { push: false });
});
window.addEventListener('appinstalled', () => { ctx.installPrompt = null; });

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

go('home', {}, { push: false });
