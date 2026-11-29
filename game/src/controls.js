// Ember Spire — keyboard and mouse. One job: turn raw events into a small,
// frame-friendly intent object (move, jump, mine, place, orbit, zoom, pause)
// without ever grabbing pointer lock, so the game stays easy to test.
import { HOTBAR } from './tuning.js';

export class Controls {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.left = false;
    this.right = false;
    this.dragX = 0;
    this.dragY = 0;
    this.zoomDelta = 0;
    this.placeWanted = false;
    this.interactWanted = false;
    this.pauseWanted = false;
    this.restartWanted = false;
    this.muteWanted = false;
    this.slotWanted = -1;
    this.selected = 0;
    this.pointer = null;

    window.addEventListener('keydown', (event) => this.onKey(event, true));
    window.addEventListener('keyup', (event) => this.onKey(event, false));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.left = false;
    });

    canvas.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      canvas.focus?.();
      this.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
      if (event.button === 0) this.left = true;
      if (event.button === 2) {
        this.right = true;
        this.placeWanted = true;
      }
    });

    window.addEventListener('pointermove', (event) => {
      if (!this.pointer || event.pointerId !== this.pointer.id) return;
      const dx = event.clientX - this.pointer.x;
      const dy = event.clientY - this.pointer.y;
      this.dragX += dx;
      this.dragY += dy;
      this.pointer.x = event.clientX;
      this.pointer.y = event.clientY;
    });

    window.addEventListener('pointerup', (event) => {
      if (event.button === 0) this.left = false;
      if (event.button === 2) this.right = false;
      if (this.pointer && event.pointerId === this.pointer.id) this.pointer = null;
    });

    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    canvas.addEventListener('wheel', (event) => {
      event.preventDefault();
      this.zoomDelta += event.deltaY;
    }, { passive: false });
  }

  onKey(event, down) {
    const code = event.code;
    if (code === 'Space' || code.startsWith('Arrow')) event.preventDefault();
    if (down) {
      if (this.keys.has(code)) return; // ignore key repeat for one-shot actions
      this.keys.add(code);
      if (code === 'KeyE') this.interactWanted = true;
      if (code === 'KeyF') this.placeWanted = true;
      if (code === 'KeyP' || code === 'Escape') this.pauseWanted = true;
      if (code === 'KeyR') this.restartWanted = true;
      if (code === 'KeyM') this.muteWanted = true;
      const digit = /^Digit([1-6])$/.exec(code);
      if (digit) {
        this.selected = Number(digit[1]) - 1;
        this.slotWanted = this.selected;
      }
    } else {
      this.keys.delete(code);
    }
  }

  held(code) {
    return this.keys.has(code);
  }

  /** Horizontal wish direction in world space, from the camera's yaw. */
  intent(yaw) {
    const ahead = (this.held('KeyW') || this.held('ArrowUp') ? 1 : 0) - (this.held('KeyS') || this.held('ArrowDown') ? 1 : 0);
    const side = (this.held('KeyD') || this.held('ArrowRight') ? 1 : 0) - (this.held('KeyA') || this.held('ArrowLeft') ? 1 : 0);
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    let x = fx * ahead + rx * side;
    let z = fz * ahead + rz * side;
    const length = Math.hypot(x, z);
    if (length > 1) {
      x /= length;
      z /= length;
    }
    return { x, z };
  }

  get jump() {
    return this.held('Space');
  }

  get sprint() {
    return this.held('ShiftLeft') || this.held('ShiftRight');
  }

  block() {
    return HOTBAR[this.selected] ?? HOTBAR[0];
  }

  /** Pull the frame's pointer motion and clear it. */
  takeLook() {
    const out = { x: this.dragX, y: this.dragY };
    this.dragX = 0;
    this.dragY = 0;
    return out;
  }

  takeZoom() {
    const out = this.zoomDelta;
    this.zoomDelta = 0;
    return out;
  }

  takePlace() {
    const out = this.placeWanted;
    this.placeWanted = false;
    return out;
  }

  takeInteract() {
    const out = this.interactWanted;
    this.interactWanted = false;
    return out;
  }

  takePause() {
    const out = this.pauseWanted;
    this.pauseWanted = false;
    return out;
  }

  takeRestart() {
    const out = this.restartWanted;
    this.restartWanted = false;
    return out;
  }

  takeMute() {
    const out = this.muteWanted;
    this.muteWanted = false;
    return out;
  }
}
