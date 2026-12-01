// Deterministic screenshot states for EMBER RUSH. The page reads ?shot=start |
// ?shot=play | ?shot=end (with &seed=N) and renders one exact, repeatable
// frame: the title screen, mid-play with a live HUD, or the game-over screen
// with a final score. Nothing here runs during normal play.
import { CONFIG } from './config.js';
import { World } from './world.js';

// A fixed-step simulation: 60 frames a second, no wall clock, no input.
function simulate(world, frames, steer) {
  const input = {
    steering: () => steer(world),
    mouseDown: false,
    mouseX: 0,
    mouseY: 0,
  };
  const silent = { collect: () => {}, hit: () => {}, waveClear: () => {}, nearMiss: () => {}, star: () => {}, powerUp: () => {}, gameOver: () => {} };
  for (let i = 0; i < frames && !world.gameOver; i++) {
    world.update(1000 / 60, input, silent);
  }
  return world;
}

// The title screen: a fresh world with a few embers already drifting.
export function shotStart(seed) {
  const world = new World(seed);
  // Seed the sky so the title is never empty.
  for (let i = 0; i < 5; i++) world.spawnEmber();
  for (let i = 0; i < 90; i++) world.updateTitle(1000 / 60);
  return { world, mode: 'title' };
}

// Mid-play: the autopilot harvests for seven seconds, then keeps going until
// the sky is busy (at least 3 embers and 2 shards on screen), so the frame
// shows a real score, a live combo, falling embers and shards, and the wave
// counter — a game in full flight, not an empty sky.
export function shotPlay(seed) {
  const world = new World(seed);
  simulate(world, 420, (w) => w.autopilot());
  let extra = 0;
  while (extra < 180 && (world.embers.length < 3 || world.shards.length < 2) && !world.gameOver) {
    simulate(world, 30, (w) => w.autopilot());
    extra += 30;
  }
  return { world, mode: 'playing' };
}

// Game over: the comet never moves, so the shards take all three lives and
// the frame shows GAME OVER with the final score the run earned.
export function shotEnd(seed) {
  const world = new World(seed);
  // Give the run a score first, then let it die: collect a few embers with
  // the autopilot, then stand still until the shards finish the job.
  simulate(world, 240, (w) => w.autopilot());
  const scoreBeforeDeath = world.score;
  simulate(world, 60 * 40, () => ({ x: 0, y: 0 }));
  if (!world.gameOver) {
    // A stubborn seed: force the ending rather than ship a fake one.
    world.lives = 0;
    world.gameOver = true;
  }
  world.score = Math.max(world.score, scoreBeforeDeath);
  return { world, mode: 'gameover' };
}

// Parse ?shot=…&seed=… from the page URL. Null when this is a normal play.
export function readShotParams() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot !== 'start' && shot !== 'play' && shot !== 'end') return null;
  const seed = Number(params.get('seed') ?? '1') || 1;
  return { shot, seed };
}

export { CONFIG };
