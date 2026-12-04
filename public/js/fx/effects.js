// Festive effects drawn over the camera picture: particles, lettering, snow,
// the mistletoe, a painted tree to decorate, and the hold-to-trigger rings.
// Everything is in display pixels (the mirrored picture people see).

import { drawDoodle, drawMistletoe, drawPaintedTree, TREE_SLOTS } from '/js/fx/doodles.js';

const SCRIPT = '"Snell Roundhand", "Segoe Script", "Apple Chancery", "Brush Script MT", "Lucida Handwriting", cursive';
const HAND = '"Chalkboard SE", "Segoe Print", "Comic Sans MS", "Marker Felt", cursive';
const EMOJI = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
const RAIN = ['🎄', '🎁', '⛄', '❄️', '⭐', '🦌', '🍪', '🔔', '🧦', '🎅'];
const ORNAMENT_COLORS = ['#e2403f', '#f2c14e', '#5fa8e8', '#f6f0df', '#b05cc9', '#ff8a5c'];
const LYRICS = ['jin', 'gle', 'bells', 'jin', 'gle', 'bells', 'jin', 'gle', 'all', 'the', 'way'];

const rand = (a, b) => a + Math.random() * (b - a);
const pick = list => list[Math.floor(Math.random() * list.length)];
const clamp01 = v => Math.max(0, Math.min(1, v));
const easeOut = t => 1 - (1 - t) ** 3;

export class Effects {
  constructor(width, height) {
    this.resize(width, height);
    this.particles = [];
    this.timed = [];
    this.rain = [];
    this.snow = [];
    this.snowBoostUntil = 0;
    this.swirl = null;
    this.tree = null;
    this.mistletoe = null;
    this.lyric = 0;
    this.face = null; // largest face box, so lettering stays off it
    for (let i = 0; i < 26; i++) this.snow.push(this.flake(true));
  }

  resize(width, height) {
    this.W = width;
    this.H = height;
    this.k = width / 640;
  }

  flake(anywhere = false) {
    return { x: Math.random() * this.W, y: anywhere ? Math.random() * this.H : -6, r: rand(1.2, 3) * this.k, vy: rand(22, 55), ph: rand(0, 6.28), extra: false };
  }

  // ---------- building blocks ----------

  burst(x, y, names, count, { speed = 150, lift = 110, size = [26, 36], life = 1800, gravity = 50, color } = {}) {
    const now = performance.now();
    for (let i = 0; i < count; i++) {
      const angle = rand(0, Math.PI * 2);
      const v = rand(0.4, 1) * speed * this.k;
      this.particles.push({
        kind: 'doodle', name: pick(names), color, x, y,
        vx: Math.cos(angle) * v, vy: Math.sin(angle) * v * 0.6 - lift * this.k, gravity: gravity * this.k,
        rotate: rand(-0.4, 0.4), spin: rand(-1, 1), size: rand(...size) * this.k,
        born: now + i * 55, life: life + rand(0, 400),
      });
    }
  }

  word(x, y, text, size = 40) {
    this.particles.push({
      kind: 'word', text, x, y: y - 30 * this.k, vx: rand(-8, 8) * this.k, vy: -28 * this.k, gravity: 0,
      rotate: rand(-0.12, 0.08), spin: 0, size: size * this.k, born: performance.now(), life: 1700,
    });
  }

  sparkles(x, y, count = 4, spread = 60) {
    const now = performance.now();
    for (let i = 0; i < count; i++) {
      this.particles.push({
        kind: 'doodle', name: 'sparkle', x: x + rand(-spread, spread) * this.k, y: y + rand(-spread, spread) * 0.7 * this.k,
        vx: 0, vy: -12 * this.k, gravity: 0, rotate: rand(-0.3, 0.3), spin: 0, size: rand(16, 26) * this.k,
        born: now + rand(0, 240), life: 1000,
      });
    }
  }

  // A spot for big lettering that keeps clear of the face.
  letteringSpot() {
    const { W, H } = this;
    const w = W * 0.62;
    const h = H * 0.3;
    const spots = [
      { x: (W - w) / 2, y: H * 0.64 },
      { x: W * 0.04, y: H * 0.05 },
      { x: W - w - W * 0.04, y: H * 0.05 },
      { x: (W - w) / 2, y: H * 0.04 },
    ].map(s => ({ ...s, w, h }));
    const f = this.face;
    if (!f) return spots[0];
    const overlap = s => Math.max(0, Math.min(s.x + s.w, f.x + f.w) - Math.max(s.x, f.x)) * Math.max(0, Math.min(s.y + s.h, f.y + f.h) - Math.max(s.y, f.y));
    return spots.reduce((best, s) => (overlap(s) < overlap(best) ? s : best));
  }

  lettering(line1, line2, duration = 4200) {
    const spot = this.letteringSpot();
    this.timed.push({
      start: performance.now(), duration, draw: (ctx, t) => {
        const size = spot.h * 0.42;
        const alpha = 1 - clamp01((t - duration + 600) / 600);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.font = `italic 700 ${size}px ${SCRIPT}`;
        ctx.lineJoin = 'round';
        [[line1, 0], [line2, 1]].forEach(([text, i]) => {
          if (!text) return;
          const reveal = easeOut(clamp01((t - i * 450) / 1100));
          const x = spot.x + spot.w / 2 + (i ? spot.w * 0.06 : -spot.w * 0.06);
          const y = spot.y + size * (1 + i * 1.02);
          const width = ctx.measureText(text).width;
          ctx.save();
          ctx.beginPath();
          ctx.rect(x - width / 2 - 10, y - size * 1.3, (width + 20) * reveal, size * 1.8);
          ctx.clip();
          ctx.lineWidth = size * 0.16;
          ctx.strokeStyle = '#7d1b20';
          ctx.strokeText(text, x, y);
          ctx.fillStyle = '#fff6e6';
          ctx.fillText(text, x, y);
          ctx.restore();
        });
        ctx.restore();
      },
    });
  }

  // ---------- gestures ----------

  tap(finger, x, y) {
    if (this.hangOrnament()) return;
    if (finger === 'tapIndex') {
      this.word(x, y, LYRICS[this.lyric++ % LYRICS.length]);
      this.burst(x, y, ['note'], 1, { speed: 50, lift: 90, size: [28, 34] });
    } else if (finger === 'tapMiddle') {
      this.word(x, y, 'ding!');
      this.burst(x, y, ['bell'], 1, { speed: 70, lift: 100, size: [34, 40] });
      this.sparkles(x, y, 4, 70);
    } else if (finger === 'tapRing') {
      this.burst(x, y, ['snowflake'], 5, { speed: 210, lift: 40, size: [20, 32], gravity: 18, life: 2100 });
      this.snowBoostUntil = Math.max(this.snowBoostUntil, performance.now() + 1500);
    } else if (finger === 'tapPinky') {
      this.burst(x, y, ['heart'], 4, { speed: 70, lift: 150, size: [22, 32], gravity: -10, life: 1900 });
    }
  }

  heart(x, y) {
    this.burst(x, y, ['heart', 'heart', 'sparkle'], 8, { speed: 240, lift: 160, size: [22, 34], gravity: 40, life: 2000 });
    this.lettering('Merry', 'Christmas');
  }

  palms() {
    const now = performance.now();
    for (let i = 0; i < 40; i++) {
      this.rain.push({ glyph: pick(RAIN), x: rand(0, this.W), y: -rand(20, this.H * 0.9), vy: rand(120, 260) * this.k, size: rand(18, 46) * this.k, rotate: rand(-0.5, 0.5), spin: rand(-1.5, 1.5), born: now });
    }
    this.lettering('Happy', 'Holidays');
  }

  cheers(x, y) {
    const k = this.k;
    const top = Math.max(60 * k, y - 120 * k);
    this.timed.push({
      start: performance.now(), duration: 2100, draw: (ctx, t) => {
        const clink = Math.sin(clamp01(t / 600) * Math.PI) * 0.14;
        ctx.save();
        ctx.globalAlpha = 1 - clamp01((t - 1600) / 500);
        ctx.translate(x, top - (t / 1000) * 12 * k);
        drawDoodle(ctx, 'glass', -16 * k, 0, 46 * k, { rotate: 0.32 - clink });
        drawDoodle(ctx, 'glass', 16 * k, 0, 46 * k, { rotate: -0.32 + clink });
        ctx.font = `700 ${34 * k}px ${HAND}`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 5 * k;
        ctx.strokeStyle = '#7d1b20';
        ctx.strokeText('cheers!', 0, 56 * k);
        ctx.fillStyle = '#fff6e6';
        ctx.fillText('cheers!', 0, 56 * k);
        ctx.restore();
      },
    });
    this.sparkles(x, top, 3, 40);
  }

  kiss(x, y, dir = { x: 0, y: 0 }) {
    const k = this.k;
    this.timed.push({
      start: performance.now(), duration: 1400, draw: (ctx, t) => {
        const p = clamp01(t / 1400);
        const grow = 0.35 + 3.4 * p * p;
        ctx.save();
        ctx.globalAlpha = 1 - p ** 3;
        ctx.translate(x + dir.x * 300 * k * p, y + dir.y * 200 * k * p - 90 * k * p);
        ctx.rotate(-0.25 + Math.sin(p * 6) * 0.08);
        ctx.font = `${44 * k * grow}px ${EMOJI}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('💋', 0, 0);
        ctx.restore();
      },
    });
    this.burst(x, y, ['heart'], 5, { speed: 160, lift: 140, size: [18, 30], gravity: -20, life: 1700 });
  }

  // Returns true when it newly appears (rather than moving an existing one).
  hangMistletoe(x, seconds = 10) {
    const now = performance.now();
    if (this.mistletoeUp(now)) {
      this.mistletoe.x = x;
      this.mistletoe.until = now + seconds * 1000;
      return false;
    }
    this.mistletoe = { x, at: now, until: now + seconds * 1000, caught: false };
    return true;
  }

  mistletoeUp(now = performance.now()) {
    return Boolean(this.mistletoe && now < this.mistletoe.until);
  }

  caught(x, y) {
    if (this.mistletoe) this.mistletoe.caught = true;
    this.burst(x, y, ['heart', 'heart', 'sparkle'], 12, { speed: 300, lift: 170, size: [22, 36], gravity: 40, life: 2200 });
    this.lettering('Caught under', 'the mistletoe!');
  }

  snowGlobe() {
    const now = performance.now();
    this.swirl = { start: now, until: now + 2800 };
    for (let i = 0; i < 220; i++) this.snow.push({ ...this.flake(true), extra: true });
  }

  // The painted tree appears beside you; finger taps hang ornaments on it.
  showTree(seconds = 22) {
    const now = performance.now();
    const height = this.H * 0.62;
    const f = this.face;
    const faceX = f ? f.x + f.w / 2 : this.W / 2;
    const x = faceX > this.W / 2 ? this.W * 0.22 : this.W * 0.78;
    this.tree = { x, base: this.H * 0.94, height, start: now, until: now + seconds * 1000, hung: [] };
    return true;
  }

  treeActive(now = performance.now()) {
    return Boolean(this.tree && now < this.tree.until - 600);
  }

  hangOrnament() {
    const tree = this.tree;
    if (!this.treeActive() || tree.hung.length >= TREE_SLOTS.length) return false;
    const i = tree.hung.length;
    const [sx, sy] = TREE_SLOTS[(i * 5) % TREE_SLOTS.length];
    tree.hung.push({ sx, sy, color: ORNAMENT_COLORS[i % ORNAMENT_COLORS.length], kind: i % 4 === 3 ? 'star' : 'bauble', born: performance.now() });
    tree.until = Math.max(tree.until, performance.now() + 6000);
    return true;
  }

  /** Wipe everything but the gentle background snow (between photo-booth shots). */
  clear() {
    this.particles = [];
    this.timed = [];
    this.rain = [];
    this.tree = null;
    this.mistletoe = null;
    this.swirl = null;
    this.snow = this.snow.filter(f => !f.extra);
  }

  // ---------- animation ----------

  update(dt, now = performance.now()) {
    const seconds = Math.min(dt, 100) / 1000;
    for (const p of this.particles) {
      if (now < p.born) continue;
      p.vy += p.gravity * seconds;
      p.x += p.vx * seconds;
      p.y += p.vy * seconds;
      p.rotate += p.spin * seconds;
    }
    this.particles = this.particles.filter(p => now - p.born < p.life);
    this.timed = this.timed.filter(e => now - e.start < e.duration);
    for (const r of this.rain) {
      r.y += r.vy * seconds;
      r.rotate += r.spin * seconds;
    }
    this.rain = this.rain.filter(r => r.y < this.H + 60 * this.k);

    const boost = now < this.snowBoostUntil ? 2.4 : 1;
    const swirling = this.swirl && now < this.swirl.until;
    const strength = swirling ? 1 - (now - this.swirl.start) / (this.swirl.until - this.swirl.start) : 0;
    for (const f of this.snow) {
      if (swirling) {
        const dx = f.x - this.W / 2;
        const dy = f.y - this.H / 2;
        f.x += (-dy * 1.6 * strength + Math.sin(now / 300 + f.ph) * 20) * seconds;
        f.y += (dx * 1.6 * strength + f.vy * 0.4) * seconds;
      } else {
        f.y += f.vy * boost * this.k * seconds;
        f.x += Math.sin(now / 900 + f.ph) * 10 * this.k * seconds;
      }
      if (f.y > this.H + 6 || f.x < -20 || f.x > this.W + 20) {
        if (f.extra) f.dead = true;
        else Object.assign(f, this.flake(false));
      }
    }
    this.snow = this.snow.filter(f => !f.dead);
    if (this.mistletoe && now > this.mistletoe.until + 800) this.mistletoe = null;
    if (this.tree && now > this.tree.until) this.tree = null;
  }

  draw(ctx, now = performance.now()) {
    const k = this.k;
    ctx.save();
    ctx.fillStyle = '#ffffff';
    for (const f of this.snow) {
      ctx.globalAlpha = f.extra ? 0.9 : 0.7;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (this.tree) {
      const tree = this.tree;
      const t = now - tree.start;
      const fade = 1 - clamp01((now - (tree.until - 600)) / 600);
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(tree.x, tree.base);
      drawPaintedTree(ctx, tree.height, easeOut(clamp01(t / 1200)));
      for (const o of tree.hung) {
        const drop = easeOut(clamp01((now - o.born) / 450));
        const ox = o.sx * tree.height;
        const oy = o.sy * tree.height - (1 - drop) * 30 * k;
        drawDoodle(ctx, o.kind, ox, oy, (o.kind === 'star' ? 26 : 22) * k, { color: o.kind === 'star' ? undefined : o.color, alpha: drop });
      }
      ctx.restore();
    }

    if (this.mistletoe) {
      const m = this.mistletoe;
      const drop = easeOut(clamp01((now - m.at) / 700));
      const leave = now > m.until ? clamp01((now - m.until) / 800) : 0;
      const length = this.H * 0.2 * drop * (1 - leave);
      ctx.save();
      ctx.translate(m.x, 0);
      ctx.rotate(Math.sin(now / 700) * 0.06);
      ctx.strokeStyle = '#c3343a';
      ctx.lineWidth = 3 * k;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, length);
      ctx.stroke();
      ctx.translate(0, length);
      drawMistletoe(ctx, 70 * k);
      ctx.restore();
    }

    for (const r of this.rain) {
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.rotate(r.rotate);
      ctx.font = `${r.size}px ${EMOJI}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(r.glyph, 0, 0);
      ctx.restore();
    }

    for (const p of this.particles) {
      if (now < p.born) continue;
      const age = (now - p.born) / p.life;
      const alpha = age < 0.08 ? age / 0.08 : 1 - clamp01((age - 0.7) / 0.3);
      if (p.kind === 'word') {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotate);
        ctx.font = `700 ${p.size}px ${HAND}`;
        ctx.textAlign = 'center';
        ctx.lineJoin = 'round';
        ctx.lineWidth = p.size * 0.14;
        ctx.strokeStyle = '#7d1b20';
        ctx.strokeText(p.text, 0, 0);
        ctx.fillStyle = '#fff6e6';
        ctx.fillText(p.text, 0, 0);
        ctx.restore();
      } else {
        const pop = age < 0.1 ? 0.6 + age * 4 : 1;
        drawDoodle(ctx, p.name, p.x, p.y, p.size * pop, { rotate: p.rotate, alpha, color: p.color });
      }
    }

    for (const e of this.timed) e.draw(ctx, now - e.start);
  }

  /** Progress rings for hold-to-trigger poses. Never part of a photo. */
  drawHolding(ctx, holding) {
    const k = this.k;
    for (const h of holding) {
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.lineWidth = 6 * k;
      ctx.strokeStyle = '#ffffff44';
      ctx.beginPath();
      ctx.arc(0, 0, 38 * k, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#f2c14e';
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 38 * k, -Math.PI / 2, -Math.PI / 2 + h.progress * Math.PI * 2);
      ctx.stroke();
      ctx.font = `600 ${14 * k}px -apple-system, "Segoe UI", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#10241fcc';
      const width = ctx.measureText(h.label).width + 16 * k;
      ctx.fillRect(-width / 2, 48 * k, width, 22 * k);
      ctx.fillStyle = '#fff';
      ctx.fillText(h.label, 0, 64 * k);
      ctx.restore();
    }
  }
}
