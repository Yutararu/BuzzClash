// CPU対戦のセッション。ゲームの state はここ(自分の端末)だけが持つ。
import { createMatch, applyAction, RuleError } from '../engine/rules.js';
import { viewFor } from '../engine/view.js';
import { newSeed } from '../engine/rng.js';
import { CpuPlayer, CPU_LEVELS } from '../players/cpu.js';
import { Session } from './base.js';

const CPU_NAMES = { easy: 'CPU(やさしい)', normal: 'CPU(ふつう)', hard: 'CPU(つよい)' };

export class LocalSession extends Session {
  constructor({ name, deck, passive, owned, level }) {
    super();
    this.kind = 'cpu';
    this.me = 0;
    this.mine = { name, deck, passive, owned };
    this.level = CPU_LEVELS[level] ? level : 'normal';
    this.timer = null;
    this.dead = false;
    this.start();
  }

  start() {
    // CPUは、あなたと同じデッキ・パッシブ・持ちカードで戦う(カードの強さで差がつかない)
    const cpu = { name: CPU_NAMES[this.level], deck: this.mine.deck.slice(), passive: this.mine.passive, owned: (this.mine.owned || this.mine.deck).slice() };
    this.state = createMatch({ players: [this.mine, cpu], seed: newSeed() });
    this.cpu = new CpuPlayer(this.level, newSeed());
    this.view = viewFor(this.state, 0);
    this.emit({ type: 'view', view: this.view });
    this.pump(1100);
  }

  push() {
    this.view = viewFor(this.state, 0);
    this.emit({ type: 'view', view: this.view });
  }

  submit(action) {
    if (this.dead || !this.state) return;
    try {
      this.state = applyAction(this.state, { ...action, player: 0 });
    } catch (e) {
      if (e instanceof RuleError) { this.emit({ type: 'rejected', reason: e.message }); return; }
      throw e;
    }
    this.push();
    this.pump(action.type === 'END_TURN' ? 900 : 600);
  }

  /** 相手(CPU)のターンなら、少し間を置いて1手ずつ指す */
  pump(delay) {
    clearTimeout(this.timer);
    if (this.dead || this.state.phase !== 'battle' || this.state.active !== 1) return;
    this.timer = setTimeout(() => {
      if (this.dead) return;
      const before = this.state.round;
      const a = this.cpu.next(this.state, 1);
      this.state = applyAction(this.state, a);
      this.push();
      const roundChanged = this.state.round !== before || this.state.phase === 'over';
      this.pump(roundChanged ? 2600 : a.type === 'END_TURN' ? 500 : 900);
    }, delay);
  }

  rematch() { this.start(); }
  leave() { this.dead = true; clearTimeout(this.timer); this.listeners.clear(); }
}
