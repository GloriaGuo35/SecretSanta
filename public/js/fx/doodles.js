// Little festive drawings for the camera effects. Each one is drawn centred on
// (0, 0) and about `s` pixels tall, with a soft outline so it reads on video.

const RED = '#e2403f';
const GOLD = '#f2c14e';
const GOLD_DARK = '#c48a1f';
const GREEN = '#3f9a63';
const CREAM = '#fff8ea';

function outlined(ctx, s, fill, stroke = '#00000055') {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, s * 0.045);
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

const DRAW = {
  heart(ctx, s, color = RED) {
    const r = s / 2;
    ctx.beginPath();
    ctx.moveTo(0, r * 0.85);
    ctx.bezierCurveTo(-r * 1.4, -r * 0.1, -r * 0.7, -r * 1.05, 0, -r * 0.4);
    ctx.bezierCurveTo(r * 0.7, -r * 1.05, r * 1.4, -r * 0.1, 0, r * 0.85);
    outlined(ctx, s, color);
    ctx.beginPath();
    ctx.ellipse(-r * 0.45, -r * 0.35, r * 0.16, r * 0.1, -0.6, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff88';
    ctx.fill();
  },

  note(ctx, s, color = RED) {
    const r = s / 2;
    ctx.lineWidth = s * 0.09;
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.2, r * 0.55);
    ctx.lineTo(-r * 0.2, -r * 0.75);
    ctx.lineTo(r * 0.7, -r * 0.95);
    ctx.lineTo(r * 0.7, r * 0.35);
    ctx.stroke();
    ctx.beginPath();
    ctx.lineWidth = s * 0.12;
    ctx.moveTo(-r * 0.2, -r * 0.7);
    ctx.lineTo(r * 0.7, -r * 0.9);
    ctx.stroke();
    for (const [x, y] of [[-r * 0.45, r * 0.6], [r * 0.45, r * 0.4]]) {
      ctx.beginPath();
      ctx.ellipse(x, y, r * 0.3, r * 0.22, -0.4, 0, Math.PI * 2);
      outlined(ctx, s, color);
    }
  },

  bell(ctx, s) {
    const r = s / 2;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.8);
    ctx.bezierCurveTo(-r * 0.6, -r * 0.8, -r * 0.6, -r * 0.1, -r * 0.65, r * 0.35);
    ctx.lineTo(-r * 0.85, r * 0.6);
    ctx.lineTo(r * 0.85, r * 0.6);
    ctx.lineTo(r * 0.65, r * 0.35);
    ctx.bezierCurveTo(r * 0.6, -r * 0.1, r * 0.6, -r * 0.8, 0, -r * 0.8);
    outlined(ctx, s, GOLD, GOLD_DARK);
    ctx.beginPath();
    ctx.arc(0, r * 0.72, r * 0.16, 0, Math.PI * 2);
    outlined(ctx, s, GOLD_DARK, '#00000033');
    ctx.beginPath();
    ctx.moveTo(-r * 0.3, -r * 0.5);
    ctx.quadraticCurveTo(-r * 0.4, 0, -r * 0.45, r * 0.3);
    ctx.lineWidth = s * 0.06;
    ctx.strokeStyle = '#ffffff99';
    ctx.lineCap = 'round';
    ctx.stroke();
    // bow
    ctx.fillStyle = RED;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * r * 0.28, -r * 0.88, r * 0.26, r * 0.14, side * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  },

  snowflake(ctx, s, color = '#ffffff') {
    const r = s / 2;
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(2, s * 0.08);
    ctx.shadowColor = '#00000055';
    ctx.shadowBlur = s * 0.12;
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -r);
      ctx.moveTo(0, -r * 0.55);
      ctx.lineTo(-r * 0.25, -r * 0.78);
      ctx.moveTo(0, -r * 0.55);
      ctx.lineTo(r * 0.25, -r * 0.78);
      ctx.stroke();
      ctx.restore();
    }
    ctx.shadowBlur = 0;
  },

  sparkle(ctx, s, color = GOLD) {
    const r = s / 2;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.lineTo(Math.cos(a + Math.PI / 4) * r * 0.22, Math.sin(a + Math.PI / 4) * r * 0.22);
    }
    ctx.closePath();
    outlined(ctx, s, color, '#00000033');
  },

  star(ctx, s, color = GOLD) {
    const r = s / 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.45 : r;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    outlined(ctx, s, color, GOLD_DARK);
  },

  glass(ctx, s) {
    const r = s / 2;
    // a champagne flute with bubbles
    ctx.beginPath();
    ctx.moveTo(-r * 0.32, -r);
    ctx.lineTo(r * 0.32, -r);
    ctx.quadraticCurveTo(r * 0.36, -r * 0.05, 0, r * 0.15);
    ctx.quadraticCurveTo(-r * 0.36, -r * 0.05, -r * 0.32, -r);
    outlined(ctx, s, '#ffffffaa', '#ffffff');
    ctx.beginPath();
    ctx.moveTo(-r * 0.3, -r * 0.6);
    ctx.lineTo(r * 0.3, -r * 0.6);
    ctx.quadraticCurveTo(r * 0.3, -r * 0.05, 0, r * 0.1);
    ctx.quadraticCurveTo(-r * 0.3, -r * 0.05, -r * 0.3, -r * 0.6);
    ctx.fillStyle = GOLD;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = s * 0.05;
    ctx.beginPath();
    ctx.moveTo(0, r * 0.15);
    ctx.lineTo(0, r * 0.85);
    ctx.moveTo(-r * 0.3, r * 0.9);
    ctx.lineTo(r * 0.3, r * 0.9);
    ctx.stroke();
    ctx.fillStyle = '#ffffffcc';
    for (const [x, y, b] of [[-0.1, -0.35, 0.05], [0.1, -0.2, 0.04], [0, -0.48, 0.035]]) {
      ctx.beginPath();
      ctx.arc(x * r, y * r, b * r * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  },

  bauble(ctx, s, color = RED) {
    const r = s / 2;
    ctx.fillStyle = GOLD;
    ctx.fillRect(-r * 0.18, -r * 0.95, r * 0.36, r * 0.3);
    ctx.beginPath();
    ctx.arc(0, r * 0.1, r * 0.78, 0, Math.PI * 2);
    outlined(ctx, s, color, '#00000044');
    ctx.beginPath();
    ctx.ellipse(-r * 0.3, -r * 0.18, r * 0.2, r * 0.13, -0.6, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff88';
    ctx.fill();
  },
};

export const doodleNames = Object.keys(DRAW);

export function drawDoodle(ctx, name, x, y, size, { rotate = 0, alpha = 1, color } = {}) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.rotate(rotate);
  (DRAW[name] ?? DRAW.sparkle)(ctx, size, color);
  ctx.restore();
}

/** A sprig of mistletoe on a red ribbon, hanging down to (0, 0). */
export function drawMistletoe(ctx, size) {
  const r = size / 2;
  ctx.save();
  // leaves
  const leaf = (angle, length) => {
    ctx.save();
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(length * 0.35, length * 0.25, 0, length);
    ctx.quadraticCurveTo(-length * 0.35, length * 0.25, 0, 0);
    outlined(ctx, size, GREEN, '#1f5a37');
    ctx.restore();
  };
  leaf(-0.9, r * 1.1);
  leaf(0.9, r * 1.1);
  leaf(-0.35, r * 1.25);
  leaf(0.35, r * 1.25);
  // white berries
  for (const [x, y] of [[0, r * 0.18], [-r * 0.17, r * 0.3], [r * 0.17, r * 0.3]]) {
    ctx.beginPath();
    ctx.arc(x, y, r * 0.13, 0, Math.PI * 2);
    outlined(ctx, size, CREAM, '#00000044');
  }
  // bow
  ctx.fillStyle = RED;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * r * 0.3, -r * 0.1, r * 0.3, r * 0.16, side * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, -r * 0.08, r * 0.1, 0, Math.PI * 2);
  ctx.fillStyle = '#b02a2c';
  ctx.fill();
  ctx.restore();
}

/** A painted Christmas tree, base centred at (0, 0), `height` tall, revealed bottom-up by `progress`. */
export function drawPaintedTree(ctx, height, progress = 1) {
  const h = height;
  ctx.save();
  ctx.beginPath();
  ctx.rect(-h, -h * Math.min(1, progress) * 1.05, h * 2, h * 1.2);
  ctx.clip();
  ctx.fillStyle = '#6b4630';
  ctx.fillRect(-h * 0.05, -h * 0.1, h * 0.1, h * 0.12);
  const tiers = [[0.08, 0.42, 0.38], [0.32, 0.66, 0.3], [0.55, 0.9, 0.21]];
  const greens = ['#2f7a4f', '#35875a', '#3c9463'];
  tiers.forEach(([bottom, top, half], i) => {
    ctx.beginPath();
    ctx.moveTo(-h * half, -h * bottom);
    ctx.quadraticCurveTo(0, -h * (bottom - 0.04), h * half, -h * bottom);
    ctx.lineTo(0, -h * top);
    ctx.closePath();
    ctx.fillStyle = greens[i];
    ctx.shadowColor = '#00000055';
    ctx.shadowBlur = h * 0.03;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.moveTo(0, -h * top);
    ctx.lineTo(h * half, -h * bottom);
    ctx.quadraticCurveTo(h * half * 0.5, -h * (bottom - 0.02), 0, -h * (bottom - 0.02));
    ctx.closePath();
    ctx.fillStyle = '#00000022';
    ctx.fill();
  });
  // a garland swoop on each tier
  ctx.strokeStyle = '#f2c14ecc';
  ctx.lineWidth = h * 0.012;
  tiers.forEach(([bottom, top, half]) => {
    const y = -h * (bottom + (top - bottom) * 0.35);
    const w = half * 0.62;
    ctx.beginPath();
    ctx.moveTo(-h * w, y - h * 0.03);
    ctx.quadraticCurveTo(0, y + h * 0.05, h * w, y - h * 0.03);
    ctx.stroke();
  });
  ctx.restore();
  if (progress > 0.95) {
    ctx.save();
    ctx.translate(0, -h * 0.92);
    DRAW.star(ctx, h * 0.13);
    ctx.restore();
  }
}

// Where ornaments can hang on the painted tree (fractions of its height, base at 0).
export const TREE_SLOTS = [
  [-0.22, -0.16], [0.18, -0.2], [0, -0.28], [-0.1, -0.12], [0.27, -0.13], [-0.28, -0.12],
  [-0.15, -0.4], [0.14, -0.43], [0.02, -0.52], [-0.2, -0.38], [0.21, -0.37],
  [-0.09, -0.64], [0.1, -0.66], [0, -0.76], [-0.13, -0.6], [0.14, -0.6],
];
