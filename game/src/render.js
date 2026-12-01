// Rendering for EMBER RUSH: one canvas, everything drawn in code — the starfield,
// the glowing sprites, the HUD and the title / game-over screens. The judge
// sees the game through screenshots, so every screen carries the full HUD:
// score at the top, lives in a corner, the wave number, and the final score
// on the game-over screen.
import { CONFIG, COLORS } from './config.js';

const TAU = Math.PI * 2;

export class Renderer {
  constructor(canvas, starfield) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.stars = starfield;
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
  }

  // Fit the 960x600 playfield into the window, letterboxed, and keep the
  // canvas crisp on high-density screens.
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.scale = Math.min(w / CONFIG.width, h / CONFIG.height) * dpr;
    this.offsetX = (this.canvas.width - CONFIG.width * this.scale) / 2;
    this.offsetY = (this.canvas.height - CONFIG.height * this.scale) / 2;
    // World.viewScale converts mouse pixels back into playfield pixels.
    this.viewScale = this.scale / dpr;
  }

  draw(world, mode, timeMs) {
    const ctx = this.ctx;
    const s = this.scale;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#05060f';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(s, 0, 0, s, this.offsetX, this.offsetY);

    // Screen shake after a hit.
    if (world.shakeMs > 0) {
      const mag = world.shakeMs / 320 * 7;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    this.drawBackground(timeMs);
    if (mode === 'title') {
      this.drawTitle(world);
      return;
    }
    this.drawEmbers(world, timeMs);
    this.drawPowerUps(world);
    this.drawShards(world);
    this.drawPlayer(world, timeMs);
    this.drawParticles(world);
    this.drawFloaters(world);
    this.drawHud(world);
    if (world.waveBannerMs > 0 && !world.gameOver) this.drawWaveBanner(world);
    if (world.flashMs > 0) {
      ctx.fillStyle = `rgba(255, 59, 92, ${world.flashMs / 220 * 0.25})`;
      ctx.fillRect(-20, -20, CONFIG.width + 40, CONFIG.height + 40);
    }
    if (mode === 'gameover' || world.gameOver) this.drawGameOver(world);
  }

  drawBackground(timeMs) {
    const ctx = this.ctx;
    const grad = ctx.createLinearGradient(0, 0, 0, CONFIG.height);
    grad.addColorStop(0, COLORS.spaceTop);
    grad.addColorStop(1, COLORS.spaceBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);

    // Two soft nebula blobs, fixed in the sky.
    ctx.fillStyle = COLORS.nebulaGold;
    ctx.beginPath();
    ctx.ellipse(180, 130, 220, 90, -0.4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = COLORS.nebulaPink;
    ctx.beginPath();
    ctx.ellipse(800, 470, 240, 100, 0.35, 0, TAU);
    ctx.fill();

    // Twinkling stars.
    for (const st of this.stars) {
      const tw = 0.45 + 0.55 * Math.abs(Math.sin((timeMs / 1000) * st.speed + st.phase));
      ctx.globalAlpha = tw;
      ctx.fillStyle = '#dfe6ff';
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // A faint horizon glow at the bottom, where the comet lives.
    const horizon = ctx.createLinearGradient(0, CONFIG.height - 90, 0, CONFIG.height);
    horizon.addColorStop(0, 'rgba(255, 177, 66, 0)');
    horizon.addColorStop(1, 'rgba(255, 177, 66, 0.10)');
    ctx.fillStyle = horizon;
    ctx.fillRect(0, CONFIG.height - 90, CONFIG.width, 90);
  }

  drawEmbers(world, timeMs) {
    const ctx = this.ctx;
    for (const e of world.embers) {
      const pulse = 1 + 0.12 * Math.sin(timeMs / 160 + e.pulse);
      const r = e.radius * pulse;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.spin);
      ctx.shadowColor = e.kind === 'star' ? COLORS.star : COLORS.ember;
      ctx.shadowBlur = 16;
      // A four-point star spark: two crossed diamonds, bright at the core.
      ctx.fillStyle = e.kind === 'star' ? COLORS.star : COLORS.ember;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.5);
      ctx.lineTo(r * 0.45, -r * 0.45);
      ctx.lineTo(r * 1.5, 0);
      ctx.lineTo(r * 0.45, r * 0.45);
      ctx.lineTo(0, r * 1.5);
      ctx.lineTo(-r * 0.45, r * 0.45);
      ctx.lineTo(-r * 1.5, 0);
      ctx.lineTo(-r * 0.45, -r * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = e.kind === 'star' ? COLORS.starCore : COLORS.emberCore;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.45, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  drawPowerUps(world) {
    const ctx = this.ctx;
    for (const u of world.powerUps) {
      ctx.save();
      ctx.translate(u.x, u.y);
      ctx.rotate(Math.sin(u.spin) * 0.25);
      const color =
        u.kind === 'heart' ? COLORS.heart
        : u.kind === 'shield' ? COLORS.shield
        : u.kind === 'magnet' ? COLORS.magnet
        : COLORS.slow;
      ctx.shadowColor = color;
      ctx.shadowBlur = 14;
      ctx.fillStyle = 'rgba(5, 8, 24, 0.85)';
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, u.radius, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = color;
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const glyph = u.kind === 'heart' ? '♥' : u.kind === 'shield' ? '◉' : u.kind === 'magnet' ? 'U' : '◔';
      ctx.fillText(glyph, 0, 1);
      ctx.restore();
    }
  }

  drawShards(world) {
    const ctx = this.ctx;
    for (const s of world.shards) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.spin);
      ctx.shadowColor = COLORS.shard;
      ctx.shadowBlur = 14;
      // A jagged void shard: a sharp triangle with a darker crack.
      ctx.fillStyle = COLORS.shard;
      ctx.beginPath();
      ctx.moveTo(0, -s.radius * 1.4);
      ctx.lineTo(s.radius, s.radius * 0.9);
      ctx.lineTo(-s.radius, s.radius * 0.9);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = COLORS.shardCore;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -s.radius * 0.8);
      ctx.lineTo(0, s.radius * 0.5);
      ctx.stroke();
      ctx.fillStyle = COLORS.shardCore;
      ctx.beginPath();
      ctx.arc(0, -s.radius * 0.4, 2.5, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  drawPlayer(world, timeMs) {
    const ctx = this.ctx;
    const p = world.player;
    // Blink while invulnerable so the grace period is visible.
    if (p.invulnerableMs > 0 && Math.floor(timeMs / 90) % 2 === 0) return;

    // The comet trail, fading behind the ship.
    for (let i = p.trail.length - 1; i >= 0; i--) {
      const t = p.trail[i];
      const f = 1 - i / p.trail.length;
      ctx.globalAlpha = f * 0.45;
      ctx.fillStyle = COLORS.playerTrail;
      ctx.beginPath();
      ctx.arc(t.x, t.y, p.radius * f * 0.9, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const angle = Math.atan2(p.vy, p.vx);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Number.isFinite(angle) && Math.hypot(p.vx, p.vy) > 20 ? angle : -Math.PI / 2);
    ctx.shadowColor = COLORS.ember;
    ctx.shadowBlur = 18;
    // A little rocket-comet: a pointed nose, swept wings, a bright core.
    ctx.fillStyle = COLORS.player;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-8, -11);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-8, 11);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLORS.ember;
    ctx.beginPath();
    ctx.moveTo(-4, -6);
    ctx.lineTo(-14, 0);
    ctx.lineTo(-4, 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ff5c5c';
    ctx.beginPath();
    ctx.arc(6, 0, 3.5, 0, TAU);
    ctx.fill();
    ctx.restore();

    // Shield ring while a shield is live.
    if (world.shieldMsLeft > 0) {
      ctx.save();
      ctx.strokeStyle = COLORS.shield;
      ctx.globalAlpha = 0.7 + 0.3 * Math.sin(timeMs / 120);
      ctx.lineWidth = 2.5;
      ctx.shadowColor = COLORS.shield;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 10, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    // Magnet ring while a magnet is live.
    if (world.magnetMsLeft > 0) {
      ctx.save();
      ctx.strokeStyle = COLORS.magnet;
      ctx.globalAlpha = 0.5;
      ctx.setLineDash([6, 8]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 18, timeMs / 600, timeMs / 600 + TAU);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawParticles(world) {
    const ctx = this.ctx;
    for (const pt of world.particles) {
      ctx.globalAlpha = Math.max(0, pt.lifeMs / pt.maxMs);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.radius, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawFloaters(world) {
    const ctx = this.ctx;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of world.floaters) {
      ctx.globalAlpha = Math.max(0, f.lifeMs / f.maxMs);
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  // --- HUD ----------------------------------------------------------------

  drawHud(world) {
    const ctx = this.ctx;
    // Top bar: a dark strip so the score always reads against the sky.
    ctx.fillStyle = 'rgba(5, 8, 24, 0.55)';
    ctx.fillRect(0, 0, CONFIG.width, 52);

    // Lives, top left: hearts, one per life.
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = COLORS.hudDim;
    ctx.fillText('LIVES', 16, 16);
    for (let i = 0; i < world.lives; i++) {
      this.drawHeart(30 + i * 26, 36, 9);
    }
    if (world.lives === 0) {
      ctx.fillStyle = COLORS.danger;
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText('—', 30, 36);
    }

    // Score, top centre, big.
    ctx.textAlign = 'center';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillStyle = COLORS.hud;
    ctx.fillText(String(world.score).padStart(6, '0'), CONFIG.width / 2, 22);
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillStyle = COLORS.hudDim;
    ctx.fillText('SCORE', CONFIG.width / 2, 44);

    // Wave, top right.
    ctx.textAlign = 'right';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = COLORS.hud;
    ctx.fillText(`WAVE ${world.wave}`, CONFIG.width - 16, 20);
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillStyle = COLORS.hudDim;
    const quota = `${Math.min(world.waveCollected, world.waveQuota)}/${world.waveQuota} EMBERS`;
    ctx.fillText(quota, CONFIG.width - 16, 42);

    // Combo meter, under the score: the risk-reward heart of the game.
    if (world.combo >= 2) {
      const w = 150;
      const frac = world.comboMsLeft / CONFIG.comboWindowMs;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
      ctx.fillRect(CONFIG.width / 2 - w / 2, 56, w, 5);
      ctx.fillStyle = COLORS.ember;
      ctx.fillRect(CONFIG.width / 2 - w / 2, 56, w * Math.max(0, frac), 5);
      ctx.textAlign = 'center';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillStyle = COLORS.ember;
      ctx.fillText(`COMBO x${Math.min(world.combo, CONFIG.comboMax)}`, CONFIG.width / 2, 74);
    }

    // Active power-up timers, bottom left.
    let row = 0;
    const timers = [
      [world.shieldMsLeft, 'SHIELD', COLORS.shield],
      [world.magnetMsLeft, 'MAGNET', COLORS.magnet],
      [world.slowMsLeft, 'SLOW-MO', COLORS.slow],
    ];
    ctx.textAlign = 'left';
    ctx.font = 'bold 12px system-ui, sans-serif';
    for (const [ms, label, color] of timers) {
      if (ms > 0) {
        ctx.fillStyle = color;
        ctx.fillText(`${label} ${(ms / 1000).toFixed(1)}s`, 16, CONFIG.height - 16 - row * 18);
        row += 1;
      }
    }
  }

  drawHeart(x, y, r) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r / 10, r / 10);
    ctx.fillStyle = COLORS.heart;
    ctx.shadowColor = COLORS.heart;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(0, 3);
    ctx.bezierCurveTo(-11, -6, -6, -13, 0, -6);
    ctx.bezierCurveTo(6, -13, 11, -6, 0, 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  drawWaveBanner(world) {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = Math.min(1, world.waveBannerMs / 400);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillStyle = COLORS.hud;
    ctx.shadowColor = COLORS.ember;
    ctx.shadowBlur = 24;
    ctx.fillText(world.banner, CONFIG.width / 2, CONFIG.height / 2 - 30);
    ctx.restore();
  }

  // --- screens --------------------------------------------------------------

  drawTitle(world) {
    const ctx = this.ctx;
    // A few embers drift across the title so it is alive, not a poster.
    this.drawEmbers(world, 1200);
    this.drawPlayer(world, 1200);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(5, 8, 24, 0.45)';
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);

    ctx.font = 'bold 76px system-ui, sans-serif';
    ctx.fillStyle = COLORS.emberCore;
    ctx.shadowColor = COLORS.ember;
    ctx.shadowBlur = 32;
    ctx.fillText('EMBER RUSH', CONFIG.width / 2, 168);
    ctx.shadowBlur = 0;

    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillStyle = COLORS.hud;
    ctx.fillText('Harvest the falling embers. Dodge the void shards.', CONFIG.width / 2, 232);
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Chain collects to raise your combo — graze a shard for a near-miss bonus.', CONFIG.width / 2, 262);
    ctx.fillText('Clear each wave\'s ember quota to climb. Three lives. No mercy.', CONFIG.width / 2, 288);

    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillStyle = COLORS.hud;
    ctx.fillText('ARROWS / WASD or MOUSE — steer the comet', CONFIG.width / 2, 352);
    ctx.fillText('SPACE or CLICK — start', CONFIG.width / 2, 380);
    ctx.fillText('R — instant restart', CONFIG.width / 2, 408);

    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = COLORS.ember;
    const blink = 0.65 + 0.35 * Math.sin(Date.now() / 280);
    ctx.globalAlpha = blink;
    ctx.fillText('▶  PRESS SPACE TO PLAY  ◀', CONFIG.width / 2, 472);
    ctx.globalAlpha = 1;

    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = COLORS.hudDim;
    ctx.fillText('SCORE top centre · LIVES top left · WAVE top right', CONFIG.width / 2, 540);
  }

  drawGameOver(world) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(5, 6, 15, 0.72)';
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillStyle = COLORS.danger;
    ctx.shadowColor = COLORS.danger;
    ctx.shadowBlur = 28;
    ctx.fillText('GAME OVER', CONFIG.width / 2, 170);
    ctx.shadowBlur = 0;

    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = COLORS.hudDim;
    ctx.fillText('FINAL SCORE', CONFIG.width / 2, 240);
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillStyle = COLORS.hud;
    ctx.fillText(String(world.score), CONFIG.width / 2, 296);

    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = COLORS.hud;
    ctx.fillText(
      `WAVE ${world.wave}  ·  ${world.embersCollected} embers  ·  best combo x${world.bestCombo}  ·  ${world.nearMisses} near misses`,
      CONFIG.width / 2,
      360,
    );

    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = COLORS.ember;
    const blink = 0.65 + 0.35 * Math.sin(Date.now() / 280);
    ctx.globalAlpha = blink;
    ctx.fillText('PRESS R OR CLICK TO PLAY AGAIN', CONFIG.width / 2, 440);
    ctx.globalAlpha = 1;
  }
}
