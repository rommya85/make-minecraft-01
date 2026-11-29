// Ember Spire — the HUD and the four cards. One job: read a small snapshot of
// the game and write it to the page: objective and ore count, the ember sea's
// level and its countdown, timer and score, the belt, the dig ring, and the
// title, pause, win and lose screens.
import { BLOCK_LOOK, GOAL_ORE, HOTBAR, SEA } from './tuning.js';

const CLOCK = (seconds) => {
  const whole = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(whole / 60)).padStart(2, '0')}:${String(whole % 60).padStart(2, '0')}`;
};

export class Hud {
  constructor() {
    this.root = document.getElementById('hud');
    this.goal = document.getElementById('goal');
    this.sea = document.getElementById('sea-panel');
    this.seaBar = document.getElementById('sea-bar');
    this.seaText = document.getElementById('sea-text');
    this.scorePanel = document.getElementById('score-panel');
    this.hearts = document.getElementById('hearts');
    this.belt = document.getElementById('belt');
    this.dig = document.getElementById('dig-ring');
    this.noteBox = document.getElementById('note');
    this.start = document.getElementById('startButton');
    this.title = document.getElementById('title-screen');
    this.pause = document.getElementById('pause-screen');
    this.win = document.getElementById('winCard');
    this.lose = document.getElementById('loseCard');
    this.winScore = document.getElementById('win-score');
    this.winDetail = document.getElementById('win-detail');
    this.loseTitle = document.getElementById('lose-title');
    this.loseScore = document.getElementById('lose-score');
    this.loseDetail = document.getElementById('lose-detail');
    this.slots = [];
    this.cache = {};
    this.noteLeft = 0;
    this.drawBelt();
    this.drawHearts();
  }

  drawBelt() {
    this.belt.textContent = '';
    HOTBAR.forEach((id, index) => {
      const look = BLOCK_LOOK[id];
      const slot = document.createElement('div');
      slot.className = 'slot';
      slot.title = look.name;
      const swatch = document.createElement('i');
      swatch.className = 'sw';
      swatch.style.background = look.colour;
      const name = document.createElement('span');
      name.className = 'nm';
      name.textContent = look.name;
      const key = document.createElement('span');
      key.className = 'no';
      key.textContent = String(index + 1);
      const count = document.createElement('span');
      count.className = 'ct';
      slot.append(swatch, name, key, count);
      this.belt.appendChild(slot);
      this.slots.push({ slot, count });
    });
  }

  drawHearts() {
    this.hearts.textContent = '';
    for (let i = 0; i < 3; i += 1) {
      const heart = document.createElement('span');
      heart.className = 'heart';
      heart.textContent = '♥';
      this.hearts.appendChild(heart);
    }
  }

  /** Show exactly one overlay, or none while playing. */
  setMode(mode) {
    const map = { title: this.title, paused: this.pause, won: this.win, lost: this.lose };
    for (const [name, card] of Object.entries(map)) card.hidden = name !== mode;
    this.root.classList.toggle('off', mode === 'title');
    document.body.dataset.mode = mode;
  }

  note(text, seconds = 2.4) {
    this.noteBox.textContent = text;
    this.noteLeft = seconds;
  }

  update(dt, view) {
    if (this.noteLeft > 0) {
      this.noteLeft -= dt;
      if (this.noteLeft <= 0) this.noteBox.textContent = '';
    }

    const oreLine = `Ember Ore <b>${view.ore}/${GOAL_ORE}</b>`;
    const beaconLine = view.beaconLit
      ? '<b class="lit">Beacon lit</b>'
      : 'Summit Beacon <b>unlit</b>';
    const goalLine = `Outbuild the ember sea · ${oreLine} · ${beaconLine}`;
    if (this.cache.goal !== goalLine) {
      this.goal.innerHTML = goalLine;
      this.cache.goal = goalLine;
    }

    const warning = view.untilRise <= SEA.WARN;
    const riseLine = warning
      ? `EMBER SEA RISES IN ${Math.ceil(view.untilRise)}…`
      : `EMBER SEA at y ${view.level} · rises in ${Math.ceil(view.untilRise)}s`;
    if (this.cache.sea !== riseLine) {
      this.seaText.textContent = riseLine;
      this.cache.sea = riseLine;
    }
    this.sea.classList.toggle('alarm', warning);
    const progress = Math.max(0, Math.min(1, 1 - view.untilRise / SEA.EVERY));
    this.seaBar.style.width = `${(progress * 100).toFixed(1)}%`;

    const clockLine = `${CLOCK(view.time)} · ${view.score} pts`;
    if (this.cache.score !== clockLine) {
      this.scorePanel.innerHTML = `<span class="big">${view.score}</span><br>${CLOCK(view.time)} survived`;
      this.cache.score = clockLine;
    }

    HOTBAR.forEach((id, index) => {
      const entry = this.slots[index];
      const count = view.stock[id] ?? 0;
      if (entry.count.textContent !== String(count)) entry.count.textContent = String(count);
      entry.slot.classList.toggle('sel', index === view.selected);
      entry.slot.classList.toggle('empty', count <= 0);
    });

    if (view.dig > 0) {
      this.dig.style.display = 'block';
      this.dig.style.setProperty('--p', `${Math.round(view.dig * 100)}%`);
    } else {
      this.dig.style.display = 'none';
    }
  }

  showWin(score, rows) {
    this.winScore.textContent = `${score} pts`;
    this.winDetail.innerHTML = rows.map(([label, value]) => `<span>${label}</span><b>${value}</b>`).join('<br>');
  }

  showLose(reason, score, rows) {
    this.loseTitle.textContent = reason;
    this.loseScore.textContent = `${score} pts`;
    this.loseDetail.innerHTML = rows.map(([label, value]) => `<span>${label}</span><b>${value}</b>`).join('<br>');
  }
}
