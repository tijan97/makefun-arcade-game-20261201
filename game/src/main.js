// EMBER RUSH — entry point. Owns the canvas, the frame loop and the state
// machine (title → playing → game over), and hands the world, the renderer
// and the input to each other. A ?shot=… URL renders one frozen frame for
// screenshots instead of starting the loop.
import { CONFIG } from './config.js';
import { makeStarfield } from './random.js';
import { Input } from './input.js';
import { AudioEngine } from './audio.js';
import { World } from './world.js';
import { Renderer } from './render.js';
import { readShotParams, shotStart, shotPlay, shotEnd } from './shots.js';

const canvas = document.getElementById('game');
const audio = new AudioEngine();
const input = new Input(canvas);

function seedFromUrl() {
  const seed = Number(new URLSearchParams(window.location.search).get('seed') ?? '0');
  return seed > 0 ? seed : (Math.random() * 0xffffffff) >>> 0;
}

const starfield = makeStarfield(seedFromUrl(), CONFIG.width, CONFIG.height);
const renderer = new Renderer(canvas, starfield);
renderer.resize();
window.addEventListener('resize', () => renderer.resize());

// --- screenshot mode: one deterministic frame, no loop ----------------------
const shot = readShotParams();
if (shot) {
  const built = shot.shot === 'start' ? shotStart(shot.seed) : shot.shot === 'play' ? shotPlay(shot.seed) : shotEnd(shot.seed);
  // The world needs its view scale for mouse steering; screenshots never steer.
  built.world.viewScale = renderer.viewScale;
  document.title = `EMBER RUSH — ${shot.shot}`;
  // Redraw the same frozen frame every frame: a headless screenshot may
  // capture any presented frame, and a single synchronous draw during module
  // evaluation can land before the first presented one. The state never
  // advances, so every frame is the same deterministic render.
  const repaint = () => {
    renderer.draw(built.world, built.mode, 1200);
    requestAnimationFrame(repaint);
  };
  requestAnimationFrame(repaint);
} else {
  // --- live play ------------------------------------------------------------
  let world = new World(seedFromUrl());
  let mode = 'title';
  let lastMs = performance.now();

  function startGame() {
    world = new World((Math.random() * 0xffffffff) >>> 0);
    world.viewScale = renderer.viewScale;
    world.waveBannerMs = 1800;
    mode = 'playing';
    audio.ensure();
    audio.startMusic();
  }

  function frame(nowMs) {
    const dtMs = Math.min(50, nowMs - lastMs);
    lastMs = nowMs;
    world.viewScale = renderer.viewScale;

    if (mode === 'title') {
      // Idle drift behind the title: embers float down, nothing can hit.
      world.updateTitle(dtMs);
      if (input.wasPressed(' ') || input.wasPressed('enter') || input.mouseClicked) {
        startGame();
      }
    } else if (mode === 'playing') {
      const beforeLives = world.lives;
      const beforeWave = world.wave;
      const beforeCombo = world.combo;
      world.update(dtMs, input, audio);
      if (world.lives < beforeLives) audio.hit();
      if (world.wave > beforeWave) audio.waveClear();
      if (world.combo > beforeCombo) audio.collect(world.combo);
      if (world.gameOver) {
        mode = 'gameover';
        audio.gameOver();
      }
    } else if (mode === 'gameover') {
      world.update(dtMs, input, audio);
      if (input.wasPressed('r') || input.wasPressed(' ') || input.wasPressed('enter') || input.mouseClicked) {
        startGame();
      }
    }

    // R restarts instantly from anywhere, even mid-wave.
    if (input.wasPressed('r') && mode !== 'title') startGame();

    renderer.draw(world, mode, nowMs);
    input.endFrame();
    requestAnimationFrame(frame);
  }

  // First gesture unlocks audio; the music starts with the first game.
  window.addEventListener('pointerdown', () => audio.ensure(), { once: true });
  window.addEventListener('keydown', () => audio.ensure(), { once: true });
  requestAnimationFrame(frame);
}
