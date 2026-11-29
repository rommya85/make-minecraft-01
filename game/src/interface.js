// The game's voice: HUD panels, hotbar, hearts, mining ring, toasts and the title, pause,
// win and lose cards. Sessions tell it what changed; it only writes the DOM and shows one
// card at a time.
import { BLOCKS, GOAL, HOTBAR, MAX_HEARTS } from './settings.js';

const pad = (value) => String(value).padStart(2, '0');

export function clockText(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  return `${pad(Math.floor(whole / 60))}:${pad(whole % 60)}`;
}

function scoreRows(summary) {
  return [
    ['Highest ground', `×${summary.height} → ${summary.heightScore}`],
    ['Ember Ore', `${summary.ore} → ${summary.emberScore}`],
    ['Blocks placed', `${summary.placed} → ${summary.placeScore}`],
    ['Survived', `${clockText(summary.time)} → ${summary.timeScore}`],
    ['Beacon bonus', summary.won ? `${summary.bonus}` : '—'],
  ];
}

function fillSheet(table, summary) {
  const rows = scoreRows(summary).map(([label, value]) => `<tr><td>${label}</td><td>${value}</td></tr>`).join('');
  table.innerHTML = `${rows}<tr class="total"><td>Total</td><td>${summary.total} pts</td></tr>`;
}

export class Interface {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.hud = document.getElementById('hud');
    this.overlay = document.getElementById('overlay');
    this.cards = {
      title: document.getElementById('titleCard'),
      pause: document.getElementById('pauseCard'),
      win: document.getElementById('winCard'),
      lose: document.getElementById('loseCard'),
    };
    this.oreCount = document.getElementById('oreCount');
    this.orePips = document.getElementById('orePips');
    this.lavaPanel = document.getElementById('lavaPanel');
    this.lavaLevel = document.getElementById('lavaLevel');
    this.riseIn = document.getElementById('riseIn');
    this.lavaFill = document.getElementById('lavaFill');
    this.clock = document.getElementById('clock');
    this.scoreLine = document.getElementById('scoreLine');
    this.hearts = document.getElementById('hearts');
    this.hotbar = document.getElementById('hotbar');
    this.mineRing = document.getElementById('mineRing');
    this.toastEl = document.getElementById('toast');
    this.winSheet = document.getElementById('winSheet');
    this.loseSheet = document.getElementById('loseSheet');
    this.loseTitle = document.getElementById('loseTitle');
    this.loseReason = document.getElementById('loseReason');
    this.winSub = document.getElementById('winSub');
    this.slots = [];
    this.toastTimer = 0;
    this.cache = {};

    for (let i = 0; i < GOAL.ember; i += 1) this.orePips.appendChild(document.createElement('i'));
    this.buildHotbar();
    this.hearts.textContent = '♥ '.repeat(MAX_HEARTS).trim();

    document.getElementById('startButton').addEventListener('click', () => callbacks.onStart?.());
    document.getElementById('resumeButton').addEventListener('click', () => callbacks.onResume?.());
    document.getElementById('againButton').addEventListener('click', () => callbacks.onStart?.());
    document.getElementById('retryButton').addEventListener('click', () => callbacks.onStart?.());
    // Clicking the backdrop of a screen also starts or resumes, as the hint promises.
    this.overlay.addEventListener('click', (event) => {
      if (event.target.closest('button')) return;
      if (!this.cards.pause.hidden) callbacks.onResume?.();
      else if (!this.cards.title.hidden || !this.cards.win.hidden || !this.cards.lose.hidden) callbacks.onStart?.();
    });
  }

  buildHotbar() {
    for (let i = 0; i < HOTBAR.length; i += 1) {
      const id = HOTBAR[i];
      const slot = document.createElement('div');
      slot.className = 'slot';
      slot.innerHTML = `<span class="key">${i + 1}</span><span class="swatch"></span><span class="count">0</span><span class="name">${BLOCKS[id].label}</span>`;
      slot.querySelector('.swatch').style.background = `linear-gradient(155deg, ${BLOCKS[id].color}, rgba(0,0,0,.45))`;
      this.hotbar.appendChild(slot);
      this.slots.push({ element: slot, count: slot.querySelector('.count') });
    }
  }

  /** Show one screen: title, pause, win, lose, or none while playing. */
  showScreen(screen) {
    const playing = screen === 'play';
    this.overlay.classList.toggle('off', playing);
    this.hud.classList.toggle('off', screen === 'title');
    for (const [name, card] of Object.entries(this.cards)) card.hidden = name !== screen;
  }

  /** Place one card at the side so the island stays visible, used for screenshots. */
  layoutCard(name, enabled) {
    this.overlay.classList.toggle('cinematic', enabled);
    for (const [key, card] of Object.entries(this.cards)) card.classList.toggle('cinematic', enabled && key === name);
  }

  update(view) {
    if (view.time !== undefined) this.setText('clock', clockText(view.time));
    if (view.score !== undefined) this.setText('score', `${view.score} pts`);
    if (view.ore !== undefined) this.setText('ore', String(view.ore));
    if (view.level !== undefined) this.setText('lava', `y ${view.level > 0 ? '+' : ''}${view.level}`);
    if (view.rise !== undefined) {
      const seconds = Math.max(0, Math.ceil(view.rise));
      this.setText('rise', view.warning ? `LAVA RISES IN ${seconds}` : `rises in ${seconds}s`);
    }
    if (view.warning !== undefined) this.lavaPanel.classList.toggle('warn', view.warning);
    if (view.fill !== undefined) this.lavaFill.style.width = `${Math.max(0, Math.min(100, view.fill))}%`;
    if (view.ore !== undefined) {
      [...this.orePips.children].forEach((pip, index) => pip.classList.toggle('full', index < view.ore));
    }
    if (view.slot !== undefined) {
      this.slots.forEach((slot, index) => slot.element.classList.toggle('sel', index === view.slot));
    }
    if (view.stock) {
      this.slots.forEach((slot, index) => {
        const count = view.stock[HOTBAR[index]] ?? 0;
        if (this.cache[`stock${index}`] !== count) {
          slot.count.textContent = String(count);
          this.cache[`stock${index}`] = count;
        }
      });
    }
    if (view.mining !== undefined) {
      const percent = Math.round(view.mining * 100);
      if (this.cache.mining !== percent) {
        this.mineRing.style.setProperty('--p', String(percent));
        this.mineRing.classList.toggle('on', percent > 0);
        this.cache.mining = percent;
      }
    }
    if (view.hearts !== undefined) {
      this.hearts.textContent = `${'♥ '.repeat(view.hearts)}${'♡ '.repeat(MAX_HEARTS - view.hearts)}`.trim();
    }
  }

  setText(key, value) {
    if (this.cache[key] === value) return;
    this.cache[key] = value;
    if (key === 'clock') this.clock.textContent = value;
    else if (key === 'score') this.scoreLine.textContent = value;
    else if (key === 'ore') this.oreCount.textContent = value;
    else if (key === 'lava') this.lavaLevel.textContent = value;
    else if (key === 'rise') this.riseIn.textContent = value;
  }

  toast(text, seconds = 2.6) {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('on');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('on'), seconds * 1000);
  }

  showWin(summary) {
    fillSheet(this.winSheet, summary);
    this.winSub.textContent = `Beacon lit in ${clockText(summary.time)} · ${summary.ore} ember cut from a drowning island.`;
    this.showScreen('win');
  }

  showLose(reason, summary) {
    if (reason === 'beacon') {
      this.loseTitle.textContent = 'THE BEACON IS DROWNED';
      this.loseReason.textContent = 'The lava reached the summit platform before the Beacon was lit.';
    } else if (reason === 'fall') {
      this.loseTitle.textContent = 'LOST TO THE VOID';
      this.loseReason.textContent = 'You fell past the island into the ember sea.';
    } else {
      this.loseTitle.textContent = 'THE LAVA TOOK YOU';
      this.loseReason.textContent = 'You touched the rising sea. Should have built higher.';
    }
    fillSheet(this.loseSheet, summary);
    this.showScreen('lose');
  }
}
