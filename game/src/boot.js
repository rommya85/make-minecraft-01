// Ember Spire — boot. One job: build the renderer, sky and lights, start the
// session, stage ?shot= scenes and expose the small test hooks used to play it
// in a headless browser. All wiring, no rules; those live in session.js.
import * as THREE from 'three';
import { DEFAULT_SEED } from './tuning.js';
import { paintSky, paintClouds } from './paint.js';
import { Controls } from './controls.js';
import { Hud } from './interface.js';
import { Soundscape } from './sound.js';
import { Session } from './session.js';
import { stageScene } from './scenes.js';

const params = new URLSearchParams(location.search);
const parsed = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(parsed) ? parsed : DEFAULT_SEED;
const shot = params.get('shot');
const FOV_DEGREES = 58;

const canvas = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = paintSky();
scene.fog = new THREE.Fog(0xc3b295, 100, 330);

const sky = new THREE.HemisphereLight(0xfff0d6, 0x4a3324, 1.35);
scene.add(sky);
const sun = new THREE.DirectionalLight(0xffd9a6, 1.75);
sun.position.set(52, 76, 28);
scene.add(sun);

// Drifting blocky clouds: three boxes each, far above the spire.
const cloudTexture = paintClouds();
const clouds = [];
const cloudGroup = new THREE.Group();
for (let i = 0; i < 12; i += 1) {
  const puff = new THREE.Group();
  const blocks = 2 + (i % 3);
  for (let b = 0; b < blocks; b += 1) {
    const size = 4 + ((i * 7 + b * 3) % 5);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size * 0.55),
      new THREE.MeshBasicMaterial({
        map: cloudTexture,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        fog: false,
      }),
    );
    mesh.position.set(b * size * 0.55 - blocks * 0.8, 0, (b % 2) * 1.5);
    mesh.rotation.x = -Math.PI / 2;
    puff.add(mesh);
  }
  puff.position.set(-70 + (i * 17) % 140, 38 + (i % 3) * 3, -60 + (i * 23) % 120);
  cloudGroup.add(puff);
  clouds.push(puff);
}
scene.add(cloudGroup);

const camera = new THREE.PerspectiveCamera(FOV_DEGREES, window.innerWidth / window.innerHeight, 0.1, 520);
const controls = new Controls(canvas);
const hud = new Hud();
const sound = new Soundscape();
const session = new Session({ seed, scene, camera, renderer, controls, hud, sound });

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Title: any click on the card or the canvas drops into the island.
hud.start.addEventListener('click', (event) => {
  event.stopPropagation();
  session.start();
});
hud.title.addEventListener('click', () => session.start());
canvas.addEventListener('pointerdown', () => {
  if (session.mode === 'title') session.start();
});
hud.pause.addEventListener('click', () => session.pause());

// Development hooks, used by tools/playtest.mjs and tools/shots.mjs.
window.__session = session;
window.render_game_to_text = () => session.describe();
window.advanceTime = (ms) => session.advance(ms);
window.__test = {
  state: () => session.state(),
  teleport: (x, y, z) => {
    session.hero.body.x = x;
    session.hero.body.y = y;
    session.hero.body.z = z;
    session.hero.vx = 0;
    session.hero.vy = 0;
    session.hero.vz = 0;
    session.hero.pose(false);
    session.orbit.first = true;
  },
  setOre: (n) => {
    session.ore = n;
    session.stock[6] = n;
  },
  setLavaY: (y) => {
    session.sea.setLevel(y);
    session.mesher.flush();
    return session.state();
  },
  aim: (x, y, z) => session.aimAt(x, y, z),
};

if (shot) stageScene(session, shot);

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const puff of clouds) {
    puff.position.x += dt * 0.55;
    if (puff.position.x > 82) puff.position.x = -82;
  }
  session.frame(dt);
  if (shot) {
    window.__shotFrames = (window.__shotFrames ?? 0) + 1;
    if (window.__shotFrames >= 3) window.__shotReady = true;
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.__ready = true;
