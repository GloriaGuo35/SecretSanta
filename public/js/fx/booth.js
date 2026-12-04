// Photo booth: pose themes and the printed photo strip.

export const BOOTH_THEMES = {
  classic: {
    name: 'Classic · 4 poses',
    title: 'Merry Christmas',
    countMs: 800,
    poses: [
      { cue: 'Wave hello!', caption: 'hello there' },
      { cue: 'Make a heart with your hands', caption: 'love you lots' },
      { cue: 'Your silliest face', caption: 'very serious' },
      { cue: 'Blow a kiss under the mistletoe', caption: 'under the mistletoe', mistletoe: true },
    ],
  },
  party: {
    name: 'Party · 6 poses',
    title: 'Happy Holidays',
    countMs: 650,
    poses: [
      { cue: 'Thumbs up!', caption: 'cheers!' },
      { cue: 'Look totally surprised', caption: 'no way!' },
      { cue: 'Point at the camera', caption: 'you!' },
      { cue: 'Shake your fist to make it snow', caption: 'snow day' },
      { cue: 'Palms out, ta-da!', caption: 'ta-da!' },
      { cue: 'Squeeze in for a hug', caption: 'squeeze', mistletoe: true },
    ],
  },
};

const SCRIPT = '"Snell Roundhand", "Segoe Script", "Apple Chancery", "Brush Script MT", cursive';
const HAND = '"Bradley Hand", "Segoe Print", "Chalkboard SE", "Comic Sans MS", cursive';

function star(ctx, x, y, r, color) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function bow(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#d7343a';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * s * 0.32, 0, s * 0.34, s * 0.2, side * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(side * s * 0.05, s * 0.05);
    ctx.lineTo(side * s * 0.32, s * 0.6);
    ctx.lineTo(side * s * 0.16, s * 0.55);
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.12, 0, Math.PI * 2);
  ctx.fillStyle = '#a82227';
  ctx.fill();
  ctx.restore();
}

/**
 * @param {HTMLCanvasElement[]} frames photos (4:3)
 * @param {{title: string, poses: {caption: string}[]}} theme
 * @param {string} signature optional "love, ___"
 */
export function composeStrip(frames, theme, signature = '') {
  const cols = 2;
  const rows = Math.ceil(frames.length / cols);
  const fw = 600, fh = 450, m = 34, gap = 22, capH = 62, footH = 190;
  const W = m * 2 + cols * fw + (cols - 1) * gap;
  const H = m + rows * (fh + capH) + (rows - 1) * gap + footH;
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const ctx = canvas.getContext('2d');

  // Paper with a little grain.
  ctx.fillStyle = '#fffaf0';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = `rgba(120, 90, 50, ${Math.random() * 0.05})`;
    ctx.fillRect(Math.random() * W, Math.random() * H, 2, 2);
  }

  frames.forEach((frame, i) => {
    const x = m + (i % cols) * (fw + gap);
    const y = m + Math.floor(i / cols) * (fh + capH + gap);
    const iw = frame.naturalWidth || frame.width;
    const ih = frame.naturalHeight || frame.height;
    const scale = Math.max(fw / iw, fh / ih);
    const sw = fw / scale, sh = fh / scale;
    ctx.drawImage(frame, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, fw, fh);
    ctx.strokeStyle = 'rgba(60, 30, 20, 0.15)';
    ctx.strokeRect(x + 0.5, y + 0.5, fw - 1, fh - 1);
    const caption = theme.poses[i]?.caption;
    if (caption) {
      ctx.fillStyle = '#3a2a22';
      ctx.font = `34px ${HAND}`;
      ctx.textAlign = 'left';
      ctx.fillText(caption, x + 12, y + fh + 44);
    }
  });

  const footY = H - footH;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#b3262d';
  ctx.font = `italic 700 92px ${SCRIPT}`;
  const room = W / 2 - m;
  const titleWidth = ctx.measureText(theme.title).width;
  if (titleWidth > room) ctx.font = `italic 700 ${Math.floor((92 * room) / titleWidth)}px ${SCRIPT}`;
  ctx.fillText(theme.title, m + 14, footY + 118);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#3a2a22';
  ctx.font = `38px ${HAND}`;
  ctx.fillText(signature ? `love, ${signature}` : 'with love', W - m - 14, footY + 92);
  ctx.fillStyle = '#7a685c';
  ctx.font = `28px ${HAND}`;
  ctx.fillText(new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }).toLowerCase(), W - m - 14, footY + 136);

  bow(ctx, W / 2 + 150, footY + 80, 70);
  star(ctx, W / 2 + 60, footY + 48, 20, '#f2c14e');
  star(ctx, W / 2 + 240, footY + 40, 15, '#f2c14e');
  star(ctx, W / 2 + 230, footY + 140, 17, '#f2c14e');
  return canvas;
}
