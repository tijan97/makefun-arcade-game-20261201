// EMBER RUSH — tuning constants. One place for every number the game balances on,
// so the feel (speed, risk, reward) can be tuned without touching the logic.
export const CONFIG = {
  // Logical playfield. The canvas scales this to fit the window.
  width: 960,
  height: 600,

  // Player comet.
  playerRadius: 14,
  playerSpeed: 360, // px per second at full tilt
  playerAccel: 2800, // px per second squared; answers in the same frame
  playerFriction: 6.5, // per second, exponential damping

  // Lives and scoring.
  startLives: 3,
  maxLives: 5,
  emberValue: 100, // times the combo multiplier
  starValue: 250, // rare cyan ember, also times the combo
  nearMissValue: 25, // a void shard that whips past without touching you
  nearMissRadius: 34, // how close a shard must pass to count as a near miss
  comboWindowMs: 2500, // collect again inside this window to keep the combo alive
  comboMax: 8,
  invulnerableMs: 1600, // blinking grace after a hit

  // Waves.
  emberQuotaBase: 8, // embers to collect to clear wave 1
  emberQuotaPerWave: 2, // extra embers per later wave
  waveTimeLimitMs: 32000, // a wave also ends on the clock, so it can never stall
  waveClearBonus: 500, // times the wave number

  // Falling things (speeds in px per second).
  emberFallMin: 55,
  emberFallMax: 110,
  shardFallMin: 150,
  shardFallPerWave: 14,
  shardSpawnMinMs: 1400, // fastest the rain can get
  shardSpawnBaseMs: 2400,
  shardSpawnPerWaveMs: 130,

  // Power-ups.
  powerUpChance: 0.09, // chance a fallen ember is a power-up instead
  shieldMs: 8000,
  magnetMs: 5000,
  slowMs: 4000,
};

// The game's signature palette: deep space, hot ember gold, cold void red.
export const COLORS = {
  spaceTop: '#0b1030',
  spaceBottom: '#1a0b2e',
  nebulaGold: 'rgba(255, 176, 66, 0.10)',
  nebulaPink: 'rgba(255, 92, 168, 0.08)',
  ember: '#ffb142',
  emberCore: '#ffe9a8',
  star: '#4de3ff',
  starCore: '#d8fbff',
  shard: '#ff3b5c',
  shardCore: '#ff8fa3',
  heart: '#ff5c8a',
  shield: '#59d8ff',
  magnet: '#b388ff',
  slow: '#7dffb0',
  player: '#fff3c4',
  playerTrail: 'rgba(255, 177, 66, 0.55)',
  hud: '#f4f6ff',
  hudDim: 'rgba(244, 246, 255, 0.55)',
  danger: '#ff3b5c',
};
