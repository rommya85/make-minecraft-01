// Boot and the real frame loop: a dusk sky over the lava, the island scene, fixed-step
// simulation and the screenshot scenes. Three.js is vendored beside this file; nothing is
// fetched at run time, and every texture and sound is generated in code.
import * as THREE from 'three';
import { buildGlowTexture } from './atlas.js';
import { DEFAULT_SEED, SIM_STEP } from './settings.js';
import { GameSession } from './session.js';
import { stageScene } from './scenes.js';

const params = new URLSearchParams(window.location.search);
const requestedSeed = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(requestedSeed) ? requestedSeed : DEFAULT_SEED;
const shot = params.get('shot');

const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x9a644c, 72, 205);

const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.1, 700);

// --- Dusk sky dome, sun, drifting blocky clouds. ---
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(340, 32, 20),
  new THREE.ShaderMaterial({
    uniforms: {
      zenith: { value: new THREE.Color('#161a30') },
      middle: { value: new THREE.Color('#6c4c61') },
      horizon: { value: new THREE.Color('#ee9c5c') },
    },
    vertexShader: `varying vec3 vDir;
      void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec3 vDir;
      uniform vec3 zenith; uniform vec3 middle; uniform vec3 horizon;
      void main() {
        float h = normalize(vDir).y;
        vec3 col = mix(horizon, middle, smoothstep(-0.06, 0.3, h));
        col = mix(col, zenith, smoothstep(0.2, 0.8, h));
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.BackSide,
    depthWrite: false,
  }),
);
scene.add(sky);

const sun = new THREE.Sprite(new THREE.SpriteMaterial({
  map: buildGlowTexture(), color: 0xffc879, transparent: true, depthWrite: false, opacity: 0.95,
}));
sun.scale.set(62, 62, 1);
sun.position.set(-150, 52, -235);
scene.add(sun);

const cloudMaterial = new THREE.MeshBasicMaterial({ color: 0xf2cdb2, transparent: true, opacity: 0.17, depthWrite: false });
const cloudGroup = new THREE.Group();
for (let i = 0; i < 18; i += 1) {
  const cloud = new THREE.Mesh(new THREE.BoxGeometry(9 + (i % 4) * 6, 2.1, 5 + (i % 3) * 4), cloudMaterial);
  const angle = i * 2.1;
  const radius = 52 + (i % 6) * 10;
  cloud.position.set(Math.cos(angle) * radius, 30 + (i % 5) * 3.2, Math.sin(angle) * radius);
  cloud.rotation.y = angle;
  cloudGroup.add(cloud);
}
scene.add(cloudGroup);

scene.add(new THREE.HemisphereLight(0xffd9ae, 0x4a3030, 1.4));
scene.add(new THREE.AmbientLight(0x6a4a42, 0.45));
const keyLight = new THREE.DirectionalLight(0xffc98f, 1.6);
keyLight.position.set(-48, 72, -30);
scene.add(keyLight);
const rimLight = new THREE.DirectionalLight(0x8fd0c8, 0.4);
rimLight.position.set(50, 20, 40);
scene.add(rimLight);

const session = new GameSession(scene, camera, canvas, seed);
window.__session = session;
window.__island = session.island;
window.__scene = scene;

// --- Test hooks for a browser harness; no gameplay depends on them. ---
window.advanceTime = (milliseconds) => {
  const steps = Math.min(12000, Math.max(0, Math.round(milliseconds / (SIM_STEP * 1000))));
  for (let i = 0; i < steps; i += 1) session.frame(SIM_STEP);
  renderer.render(scene, camera);
  return session.stateText();
};
window.render_game_to_text = () => JSON.stringify(session.stateText());
window.__test = {
  setOre: (n) => session.setOre(n),
  teleport: (x, y, z) => session.teleport(x, y, z),
  setLavaY: (y) => session.setLavaY(y),
  aim: (x, y, z) => session.lookAtBlock(x, y, z),
  stageTarget: (cell, progress) => session.stageTarget(cell, progress),
  begin: () => session.begin(),
  state: () => session.stateText(),
};

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

if (shot) {
  // Screenshot scenes are painted from the real world and rules, then held still.
  stageScene(shot, session);
  let painted = 0;
  const paint = () => {
    session.animate(1 / 60);
    renderer.render(scene, camera);
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  let accumulator = 0;
  let previous = performance.now();
  const loop = (now) => {
    requestAnimationFrame(loop);
    accumulator += Math.min((now - previous) / 1000, 0.25);
    previous = now;
    while (accumulator >= SIM_STEP) {
      session.frame(SIM_STEP);
      accumulator -= SIM_STEP;
    }
    renderer.render(scene, camera);
  };
  requestAnimationFrame(loop);
}
