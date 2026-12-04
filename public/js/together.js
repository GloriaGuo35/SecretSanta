// Puts the tree owner and a friend into one festive picture.
// With cut-outs (people with the background removed) both are placed side by
// side in front of a shared holiday backdrop, scaled so their faces match.
// Without cut-outs it falls back to a two-frame photo-booth strip.

const W = 1200;
const H = 900;

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load ${src}`));
    image.src = src;
  });
}

function seeded(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function drawBackdrop(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0f2b24');
  sky.addColorStop(0.6, '#1d4436');
  sky.addColorStop(1, '#2a4a3a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  const random = seeded(42);
  // Soft out-of-focus fairy lights, like a real photo's background.
  const warm = ['#ffd27a', '#ff9d7a', '#fff1c9', '#f7b955'];
  for (let i = 0; i < 46; i++) {
    const x = random() * W;
    const y = random() * H * 0.75;
    const r = 14 + random() * 38;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
    const color = warm[i % warm.length];
    glow.addColorStop(0, `${color}${random() > 0.5 ? '55' : '33'}`);
    glow.addColorStop(1, `${color}00`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Blurred trees on both sides.
  const tree = (cx, base, size, color) => {
    ctx.fillStyle = color;
    for (let i = 0; i < 3; i++) {
      const top = base - size * (0.55 + i * 0.32);
      const half = size * (0.48 - i * 0.12);
      ctx.beginPath();
      ctx.moveTo(cx, top);
      ctx.lineTo(cx + half, top + size * 0.6);
      ctx.lineTo(cx - half, top + size * 0.6);
      ctx.closePath();
      ctx.fill();
    }
  };
  ctx.save();
  ctx.filter = 'blur(6px)';
  tree(90, H * 0.92, 460, '#143628');
  tree(1130, H * 0.95, 520, '#143628');
  ctx.filter = 'none';
  ctx.restore();

  // Floor glow.
  const floor = ctx.createRadialGradient(W / 2, H * 1.05, 40, W / 2, H * 1.05, W * 0.6);
  floor.addColorStop(0, '#f6e6c044');
  floor.addColorStop(1, '#f6e6c000');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 0, W, H);

  // Snow.
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 140; i++) {
    ctx.globalAlpha = 0.25 + random() * 0.5;
    ctx.beginPath();
    ctx.arc(random() * W, random() * H, 0.8 + random() * 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Fade the cut-out's frame edges so bodies don't end in hard lines.
function softenEdges(image) {
  const canvas = Object.assign(document.createElement('canvas'), { width: image.naturalWidth, height: image.naturalHeight });
  const ctx = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  ctx.drawImage(image, 0, 0);
  ctx.globalCompositeOperation = 'destination-in';
  const bottom = ctx.createLinearGradient(0, 0, 0, h);
  bottom.addColorStop(0, '#000');
  bottom.addColorStop(0.8, '#000');
  bottom.addColorStop(1, '#0000');
  ctx.fillStyle = bottom;
  ctx.fillRect(0, 0, w, h);
  const sides = ctx.createLinearGradient(0, 0, w, 0);
  sides.addColorStop(0, '#0000');
  sides.addColorStop(0.07, '#000');
  sides.addColorStop(0.93, '#000');
  sides.addColorStop(1, '#0000');
  ctx.fillStyle = sides;
  ctx.fillRect(0, 0, w, h);
  return canvas;
}

function placePerson(ctx, image, face, centerX) {
  const iw = image.width;
  const ih = image.height;
  const f = face ?? { x: 0.35, y: 0.25, w: 0.3, h: 0.4 };
  const faceCx = f.x + f.w / 2;
  const faceCy = f.y + f.h / 2;
  // Match face sizes, so you look like you're standing side by side.
  const scale = 210 / (f.w * iw);
  let faceY = H * 0.42;
  // If the photo ends above the bottom of the frame, lower the person a little (the edge is faded anyway).
  const bottom = faceY + (1 - faceCy) * ih * scale;
  if (bottom < H) faceY += Math.min(H - bottom, H * 0.13);
  const w = iw * scale;
  const h = ih * scale;
  ctx.drawImage(image, centerX - faceCx * w, faceY - faceCy * h, w, h);
}

function drawCaption(ctx, text) {
  ctx.fillStyle = '#f6f0df';
  ctx.fillRect(0, H, W, 150);
  ctx.fillStyle = '#21362c';
  ctx.textAlign = 'center';
  ctx.font = 'italic 46px Georgia, serif';
  ctx.fillText(text, W / 2, H + 72);
  ctx.font = '600 20px -apple-system, "Segoe UI", sans-serif';
  ctx.fillStyle = '#9b7b46';
  ctx.fillText(`MERRY CHRISTMAS · ${new Date().getFullYear()}`, W / 2, H + 112);
}

/**
 * @param {{photo: string, cutout?: string|null, face?: object|null}} left  usually the tree owner
 * @param {{photo: string, cutout?: string|null, face?: object|null}} right usually the friend
 * @param {string} caption
 * @returns {Promise<HTMLCanvasElement>}
 */
export async function makeTogetherPicture(left, right, caption) {
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H + 150 });
  const ctx = canvas.getContext('2d');

  if (left.cutout && right.cutout) {
    try {
      const [a, b] = await Promise.all([loadImage(left.cutout), loadImage(right.cutout)]);
      drawBackdrop(ctx);
      ctx.save();
      ctx.shadowColor = '#0000004d';
      ctx.shadowBlur = 30;
      placePerson(ctx, softenEdges(b), right.face, W * 0.65);
      placePerson(ctx, softenEdges(a), left.face, W * 0.35);
      ctx.restore();
      // A warm wash ties the two separate photos together.
      ctx.globalCompositeOperation = 'soft-light';
      ctx.fillStyle = '#ffb86a33';
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
      const vignette = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.75);
      vignette.addColorStop(0, '#0000');
      vignette.addColorStop(1, '#00000080');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, W, H);
      drawCaption(ctx, caption);
      return canvas;
    } catch (error) {
      console.warn('Falling back to a photo-booth layout:', error);
    }
  }

  // Photo-booth fallback: two frames side by side.
  const [a, b] = await Promise.all([loadImage(left.photo), loadImage(right.photo)]);
  drawBackdrop(ctx);
  const frameW = 520;
  const frameH = 390;
  [a, b].forEach((image, i) => {
    const x = i === 0 ? 60 : W - 60 - frameW;
    const y = 180 + (i === 0 ? -14 : 14);
    ctx.save();
    ctx.translate(x + frameW / 2, y + frameH / 2);
    ctx.rotate(i === 0 ? -0.03 : 0.03);
    ctx.shadowColor = '#00000066';
    ctx.shadowBlur = 30;
    ctx.fillStyle = '#f6f0df';
    ctx.fillRect(-frameW / 2 - 16, -frameH / 2 - 16, frameW + 32, frameH + 70);
    ctx.shadowBlur = 0;
    const scale = Math.max(frameW / image.naturalWidth, frameH / image.naturalHeight);
    const sw = frameW / scale;
    const sh = frameH / scale;
    ctx.drawImage(image, (image.naturalWidth - sw) / 2, (image.naturalHeight - sh) / 2, sw, sh, -frameW / 2, -frameH / 2, frameW, frameH);
    ctx.restore();
  });
  drawCaption(ctx, caption);
  return canvas;
}
