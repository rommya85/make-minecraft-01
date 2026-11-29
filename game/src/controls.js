// Keyboard and mouse for the island: WASD walking, Space jumping, Shift sprinting,
// left-drag to orbit and left-hold to mine, right-click or F to place, 1-6 for the
// hotbar, E to light the Beacon, P/R/M for pause, restart and mute.
const DRAG_THRESHOLD = 5;
const HOLD_DELAY = 130;

export class Controls {
  constructor(canvas) {
    this.canvas = canvas;
    this.held = new Set();
    this.pressed = [];
    this.orbit = { x: 0, y: 0 };
    this.zoom = 0;
    this.places = 0;
    this.tapMine = false;
    this.leftDown = false;
    this.dragged = false;
    this.downAt = 0;
    this.downX = 0;
    this.downY = 0;

    window.addEventListener('keydown', (event) => {
      if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
      if (!event.repeat) this.pressed.push(event.code);
      this.held.add(event.code);
    });
    window.addEventListener('keyup', (event) => this.held.delete(event.code));
    window.addEventListener('blur', () => this.releaseAll());

    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    canvas.addEventListener('pointerdown', (event) => this.onPointerDown(event));
    window.addEventListener('pointermove', (event) => this.onPointerMove(event));
    window.addEventListener('pointerup', (event) => this.onPointerUp(event));
    canvas.addEventListener('wheel', (event) => {
      event.preventDefault();
      this.zoom += event.deltaY;
    }, { passive: false });
  }

  onPointerDown(event) {
    if (event.button === 2) {
      this.places += 1;
      event.preventDefault();
      return;
    }
    if (event.button !== 0) return;
    this.leftDown = true;
    this.dragged = false;
    this.downAt = performance.now();
    this.downX = event.clientX;
    this.downY = event.clientY;
    this.canvas.setPointerCapture?.(event.pointerId);
  }

  onPointerMove(event) {
    if (!this.leftDown) return;
    const dx = event.movementX ?? 0;
    const dy = event.movementY ?? 0;
    if (Math.abs(event.clientX - this.downX) + Math.abs(event.clientY - this.downY) > DRAG_THRESHOLD) this.dragged = true;
    if (this.dragged) {
      this.orbit.x += dx;
      this.orbit.y += dy;
    }
  }

  onPointerUp(event) {
    if (event.button !== 0 || !this.leftDown) return;
    this.leftDown = false;
    if (!this.dragged && performance.now() - this.downAt < 240) this.tapMine = true;
  }

  releaseAll() {
    this.held.clear();
    this.leftDown = false;
    this.dragged = false;
  }

  /** Walking wish in local axes: forward is +1 toward where the camera looks. */
  axes() {
    const forward = (this.held.has('KeyW') || this.held.has('ArrowUp') ? 1 : 0)
      - (this.held.has('KeyS') || this.held.has('ArrowDown') ? 1 : 0);
    const strafe = (this.held.has('KeyD') || this.held.has('ArrowRight') ? 1 : 0)
      - (this.held.has('KeyA') || this.held.has('ArrowLeft') ? 1 : 0);
    return { forward, strafe };
  }

  get jump() {
    return this.held.has('Space');
  }

  get sprint() {
    return this.held.has('ShiftLeft') || this.held.has('ShiftRight');
  }

  /** Mining begins after a short still hold, so a camera drag never digs. */
  get mining() {
    return this.leftDown && !this.dragged && performance.now() - this.downAt >= HOLD_DELAY;
  }

  takeTapMine() {
    const tap = this.tapMine;
    this.tapMine = false;
    return tap;
  }

  takeActions() {
    const actions = this.pressed;
    this.pressed = [];
    return actions;
  }

  takeOrbit() {
    const delta = { x: this.orbit.x, y: this.orbit.y };
    this.orbit.x = 0;
    this.orbit.y = 0;
    return delta;
  }

  takeZoom() {
    const delta = this.zoom;
    this.zoom = 0;
    return delta;
  }

  takePlaces() {
    const count = this.places;
    this.places = 0;
    return count;
  }

  releaseHold() {
    this.leftDown = false;
    this.dragged = false;
  }
}
