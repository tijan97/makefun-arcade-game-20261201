// The world of EMBER RUSH: one class holds every entity, wave and rule.
// The player is a comet that harvests falling embers and dodges void shards.
// Collect fast to build a combo multiplier; let a shard graze you for a
// near-miss bonus; survive the wave's ember quota to clear it and climb.
import { CONFIG } from './config.js';
import { makeRng, range, rangeInt, pick } from './random.js';

const TAU = Math.PI * 2;

export class World {
  constructor(seed) {
    this.rng = makeRng(seed);
    this.reset(seed);
  }

  reset(seed) {
    this.rng = makeRng(seed);
    this.timeMs = 0;
    this.score = 0;
    this.lives = CONFIG.startLives;
    this.wave = 1;
    this.combo = 0;
    this.comboMsLeft = 0;
    this.bestCombo = 0;
    this.embersCollected = 0;
    this.waveCollected = 0;
    this.waveMs = 0;
    this.shardsDodged = 0;
    this.nearMisses = 0;
    this.gameOver = false;
    this.waveBannerMs = 0;
    this.flashMs = 0; // red flash after a hit
    this.shakeMs = 0;
    this.slowMsLeft = 0;
    this.shieldMsLeft = 0;
    this.magnetMsLeft = 0;
    this.emberTimerMs = 500;
    this.shardTimerMs = 1800;
    this.patternTimerMs = 9000;
    this.player = {
      x: CONFIG.width / 2,
      y: CONFIG.height - 90,
      vx: 0,
      vy: 0,
      radius: CONFIG.playerRadius,
      invulnerableMs: 0,
      trail: [],
    };
    this.embers = [];
    this.shards = [];
    this.powerUps = [];
    this.particles = [];
    this.floaters = []; // floating "+100" score popups
    this.banner = `WAVE ${this.wave}`;
  }

  get waveQuota() {
    return CONFIG.emberQuotaBase + (this.wave - 1) * CONFIG.emberQuotaPerWave;
  }

  get comboMultiplier() {
    return Math.max(1, this.combo);
  }

  // --- spawning -----------------------------------------------------------

  spawnEmber(kind) {
    const roll = this.rng();
    const type = kind ?? (roll < 0.09 ? 'star' : roll < 0.16 ? 'power' : 'ember');
    const x = range(this.rng, 30, CONFIG.width - 30);
    if (type === 'power') {
      this.powerUps.push({
        x,
        y: -20,
        vy: range(this.rng, 60, 90),
        kind: pick(this.rng, ['shield', 'magnet', 'slow', 'heart']),
        spin: this.rng() * TAU,
        radius: 15,
      });
      return;
    }
    this.embers.push({
      x,
      y: -20,
      vy: range(this.rng, CONFIG.emberFallMin, CONFIG.emberFallMax),
      vx: range(this.rng, -14, 14),
      kind: type,
      radius: type === 'star' ? 12 : 10,
      spin: this.rng() * TAU,
      pulse: this.rng() * TAU,
    });
  }

  spawnShard(pattern) {
    const speed = CONFIG.shardFallMin + (this.wave - 1) * CONFIG.shardFallPerWave;
    const mk = (x, y, vx, vy) => ({
      x,
      y,
      vx,
      vy,
      radius: 13,
      spin: this.rng() * TAU,
      spinSpeed: range(this.rng, -3, 3),
      grazed: false,
      counted: false,
    });
    if (pattern === 'stream') {
      // A sweeping vertical column: readable, dodgeable, scary.
      const x = range(this.rng, 60, CONFIG.width - 60);
      for (let i = 0; i < 4; i++) {
        this.shards.push(mk(x + range(this.rng, -14, 14), -20 - i * 46, 0, speed * 1.15));
      }
      return;
    }
    if (pattern === 'aimed' && this.wave >= 3) {
      // One shard thrown at where the player is right now.
      const x = range(this.rng, 40, CONFIG.width - 40);
      const dx = this.player.x - x;
      const dy = this.player.y - -20;
      const len = Math.hypot(dx, dy) || 1;
      const v = speed * 1.35;
      this.shards.push(mk(x, -20, (dx / len) * v, (dy / len) * v));
      return;
    }
    if (pattern === 'spiral' && this.wave >= 5) {
      // A surge: a ring of shards blooming from the top centre.
      const cx = CONFIG.width / 2;
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i - 2.5) * 0.28;
        this.shards.push(mk(cx, -20, Math.cos(a) * speed * 0.9, Math.sin(a) * speed * 0.9 + speed * 0.4));
      }
      return;
    }
    // Plain rain.
    this.shards.push(mk(range(this.rng, 30, CONFIG.width - 30), -20, range(this.rng, -20, 20), range(this.rng, speed * 0.9, speed * 1.25)));
  }

  // --- per-frame update ---------------------------------------------------

  // Gentle drift behind the title screen: embers float down, nothing can
  // hurt the comet and nothing is scored. The title stays alive, not a poster.
  updateTitle(dtMs) {
    const dt = dtMs / 1000;
    this.timeMs += dtMs;
    this.emberTimerMs -= dtMs;
    if (this.emberTimerMs <= 0) {
      this.spawnEmber();
      this.emberTimerMs = 900;
    }
    for (let i = this.embers.length - 1; i >= 0; i--) {
      const e = this.embers[i];
      e.y += e.vy * dt;
      e.spin += dt * 2;
      if (e.y > CONFIG.height + 24) this.embers.splice(i, 1);
    }
    this.updateFx(dtMs);
  }

  update(dtMs, input, audio) {
    if (this.gameOver) {
      this.updateFx(dtMs);
      return;
    }
    const dt = dtMs / 1000;
    this.timeMs += dtMs;
    this.waveMs += dtMs;
    if (this.waveBannerMs > 0) this.waveBannerMs -= dtMs;
    if (this.flashMs > 0) this.flashMs -= dtMs;
    if (this.shakeMs > 0) this.shakeMs -= dtMs;
    if (this.slowMsLeft > 0) this.slowMsLeft -= dtMs;
    if (this.shieldMsLeft > 0) this.shieldMsLeft -= dtMs;
    if (this.magnetMsLeft > 0) this.magnetMsLeft -= dtMs;
    if (this.comboMsLeft > 0) {
      this.comboMsLeft -= dtMs;
      if (this.comboMsLeft <= 0) this.combo = 0;
    }

    const slow = this.slowMsLeft > 0 ? 0.55 : 1;
    this.updatePlayer(dt, input);
    this.updateSpawns(dtMs, slow);
    this.updateEmbers(dt * slow);
    this.updateShards(dt * slow);
    this.updatePowerUps(dt * slow);
    this.updateFx(dtMs);

    // Wave clear: quota met, or the clock ran out with at least one collect.
    if ((this.waveCollected >= this.waveQuota || this.waveMs >= CONFIG.waveTimeLimitMs) && this.waveCollected > 0) {
      this.clearWave(audio);
    }
  }

  updatePlayer(dt, input) {
    const p = this.player;
    if (p.invulnerableMs > 0) p.invulnerableMs -= dt * 1000;

    // Keyboard steering, or glide toward the mouse while it is held.
    const steer = input.steering();
    let ax = steer.x * CONFIG.playerAccel;
    let ay = steer.y * CONFIG.playerAccel;
    if (steer.x === 0 && steer.y === 0 && input.mouseDown) {
      const scale = this.viewScale ?? 1;
      const mx = input.mouseX / scale;
      const my = input.mouseY / scale;
      const dx = mx - p.x;
      const dy = my - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 6) {
        ax = (dx / dist) * CONFIG.playerAccel;
        ay = (dy / dist) * CONFIG.playerAccel;
      }
    }
    p.vx += ax * dt;
    p.vy += ay * dt;
    const damp = Math.exp(-CONFIG.playerFriction * dt);
    p.vx *= damp;
    p.vy *= damp;
    // Clamp to top speed so the comet never outruns its own trail.
    const speed = Math.hypot(p.vx, p.vy);
    if (speed > CONFIG.playerSpeed) {
      p.vx = (p.vx / speed) * CONFIG.playerSpeed;
      p.vy = (p.vy / speed) * CONFIG.playerSpeed;
    }
    p.x = Math.max(p.radius, Math.min(CONFIG.width - p.radius, p.x + p.vx * dt));
    p.y = Math.max(p.radius + 56, Math.min(CONFIG.height - p.radius - 8, p.y + p.vy * dt));

    p.trail.unshift({ x: p.x, y: p.y });
    if (p.trail.length > 14) p.trail.pop();
  }

  updateSpawns(dtMs, slow) {
    this.emberTimerMs -= dtMs;
    if (this.emberTimerMs <= 0) {
      this.spawnEmber();
      this.emberTimerMs = range(this.rng, 650, 1100);
    }
    this.shardTimerMs -= dtMs * slow;
    if (this.shardTimerMs <= 0) {
      this.spawnShard('rain');
      const interval = Math.max(
        CONFIG.shardSpawnMinMs,
        CONFIG.shardSpawnBaseMs - (this.wave - 1) * CONFIG.shardSpawnPerWaveMs,
      );
      this.shardTimerMs = range(this.rng, interval * 0.7, interval * 1.3);
    }
    this.patternTimerMs -= dtMs;
    if (this.patternTimerMs <= 0) {
      const patterns = ['stream'];
      if (this.wave >= 3) patterns.push('aimed');
      if (this.wave >= 5) patterns.push('spiral');
      this.spawnShard(pick(this.rng, patterns));
      this.patternTimerMs = range(this.rng, 7000, 11000);
    }
  }

  updateEmbers(dt) {
    const p = this.player;
    for (let i = this.embers.length - 1; i >= 0; i--) {
      const e = this.embers[i];
      // A live magnet bends nearby embers toward the comet.
      if (this.magnetMsLeft > 0) {
        const dx = p.x - e.x;
        const dy = p.y - e.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 260) {
          e.x += (dx / d) * 260 * dt;
          e.y += (dy / d) * 260 * dt;
        }
      }
      e.y += e.vy * dt;
      e.x += e.vx * dt + Math.sin((this.timeMs + e.pulse * 1000) / 500) * 12 * dt;
      e.spin += dt * 2;
      if (e.y > CONFIG.height + 24) {
        this.embers.splice(i, 1);
        continue;
      }
      const d = Math.hypot(p.x - e.x, p.y - e.y);
      if (d < p.radius + e.radius + 4) {
        this.collectEmber(e);
        this.embers.splice(i, 1);
      }
    }
  }

  collectEmber(e) {
    this.combo += 1;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.comboMsLeft = CONFIG.comboWindowMs;
    const mult = Math.min(this.combo, CONFIG.comboMax);
    const value = (e.kind === 'star' ? CONFIG.starValue : CONFIG.emberValue) * mult;
    this.score += value;
    this.embersCollected += 1;
    this.waveCollected += 1;
    this.addFloater(e.x, e.y - 14, `+${value}`, e.kind === 'star' ? '#4de3ff' : '#ffb142');
    this.burst(e.x, e.y, e.kind === 'star' ? '#4de3ff' : '#ffb142', 10);
    return value;
  }

  updateShards(dt) {
    const p = this.player;
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      s.y += s.vy * dt;
      s.x += s.vx * dt;
      s.spin += s.spinSpeed * dt;
      const d = Math.hypot(p.x - s.x, p.y - s.y);
      // A graze: the shard slips past inside the near-miss ring without touching.
      if (!s.grazed && !s.counted && d < CONFIG.nearMissRadius + s.radius && d >= p.radius + s.radius) {
        s.grazed = true;
      }
      if (s.grazed && !s.counted && s.y > p.y + 30) {
        s.counted = true;
        this.score += CONFIG.nearMissValue;
        this.nearMisses += 1;
        this.addFloater(p.x, p.y - 26, `CLOSE +${CONFIG.nearMissValue}`, '#ff8fa3');
      }
      if (s.y > CONFIG.height + 30 || s.x < -40 || s.x > CONFIG.width + 40) {
        this.shards.splice(i, 1);
        if (s.y > CONFIG.height) this.shardsDodged += 1;
        continue;
      }
      if (d < p.radius + s.radius - 2) {
        this.shards.splice(i, 1);
        this.hitShard(s);
      }
    }
  }

  hitShard(s) {
    const p = this.player;
    this.burst(s.x, s.y, '#ff3b5c', 18);
    this.burst(p.x, p.y, '#fff3c4', 12);
    if (p.invulnerableMs > 0) return; // grace period: the hit sparks but costs nothing
    if (this.shieldMsLeft > 0) {
      this.shieldMsLeft = 0;
      p.invulnerableMs = CONFIG.invulnerableMs;
      this.addFloater(p.x, p.y - 26, 'SHIELD!', '#59d8ff');
      return;
    }
    this.lives -= 1;
    this.combo = 0;
    this.comboMsLeft = 0;
    this.flashMs = 220;
    this.shakeMs = 320;
    p.invulnerableMs = CONFIG.invulnerableMs;
    if (this.lives <= 0) {
      this.lives = 0;
      this.gameOver = true;
    }
  }

  updatePowerUps(dt) {
    const p = this.player;
    for (let i = this.powerUps.length - 1; i >= 0; i--) {
      const u = this.powerUps[i];
      u.y += u.vy * dt;
      u.spin += dt * 3;
      if (u.y > CONFIG.height + 24) {
        this.powerUps.splice(i, 1);
        continue;
      }
      if (Math.hypot(p.x - u.x, p.y - u.y) < p.radius + u.radius + 4) {
        this.applyPowerUp(u);
        this.powerUps.splice(i, 1);
      }
    }
  }

  applyPowerUp(u) {
    if (u.kind === 'heart') {
      this.lives = Math.min(CONFIG.maxLives, this.lives + 1);
      this.addFloater(this.player.x, this.player.y - 26, '+1 LIFE', '#ff5c8a');
    } else if (u.kind === 'shield') {
      this.shieldMsLeft = CONFIG.shieldMs;
      this.addFloater(this.player.x, this.player.y - 26, 'SHIELD', '#59d8ff');
    } else if (u.kind === 'magnet') {
      this.magnetMsLeft = CONFIG.magnetMs;
      this.addFloater(this.player.x, this.player.y - 26, 'MAGNET', '#b388ff');
    } else {
      this.slowMsLeft = CONFIG.slowMs;
      this.addFloater(this.player.x, this.player.y - 26, 'SLOW-MO', '#7dffb0');
    }
    this.burst(u.x, u.y, '#ffffff', 8);
  }

  clearWave(audio) {
    const bonus = CONFIG.waveClearBonus * this.wave;
    this.score += bonus;
    this.addFloater(CONFIG.width / 2, CONFIG.height / 2 - 40, `WAVE ${this.wave} CLEAR  +${bonus}`, '#ffe9a8');
    if (audio) audio.waveClear();
    this.wave += 1;
    this.waveCollected = 0;
    this.waveMs = 0;
    this.waveBannerMs = 1800;
    this.banner = `WAVE ${this.wave}`;
    // Each new wave starts a little denser.
    this.shardTimerMs = Math.min(this.shardTimerMs, 900);
    this.patternTimerMs = Math.min(this.patternTimerMs, 5000);
  }

  // --- effects ------------------------------------------------------------

  burst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = this.rng() * TAU;
      const v = range(this.rng, 40, 220);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        lifeMs: rangeInt(this.rng, 250, 600),
        maxMs: 600,
        color,
        radius: range(this.rng, 2, 4.5),
      });
    }
  }

  addFloater(x, y, text, color) {
    this.floaters.push({ x, y, text, color, lifeMs: 1100, maxMs: 1100 });
  }

  updateFx(dtMs) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.lifeMs -= dtMs;
      pt.x += pt.vx * (dtMs / 1000);
      pt.y += pt.vy * (dtMs / 1000);
      if (pt.lifeMs <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.lifeMs -= dtMs;
      f.y -= 34 * (dtMs / 1000);
      if (f.lifeMs <= 0) this.floaters.splice(i, 1);
    }
  }

  // --- scripted play, for deterministic screenshots -----------------------
  // Steers the comet toward the nearest ember. Used only by ?shot=play.
  autopilot() {
    const p = this.player;
    let best = null;
    let bestD = Infinity;
    for (const e of this.embers) {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    if (!best) return { x: 0, y: 0 };
    const dx = best.x - p.x;
    const dy = best.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    return { x: dx / d, y: dy / d };
  }
}
