// Live webcam preview with a Santa hat on every face, hand-gesture effects,
// and photo capture. A capture returns the photo (with hats and effects), a
// transparent cut-out of the person (used to put two people in one "together"
// picture) and where the face is.

import { Effects } from '/js/fx/effects.js';
import { GestureEngine } from '/js/fx/gestures.js';
import { sfx } from '/js/fx/sounds.js';

const VISION_URL = '/vendor/tasks-vision/vision_bundle.mjs';
const WASM_URL = '/vendor/tasks-vision/wasm';
const FACE_MODEL = '/models/face_landmarker.task';
const SEGMENT_MODEL = '/models/selfie_segmenter.tflite';
const HAND_MODEL = '/models/hand_landmarker.task';

// 10: upper forehead; 234/454: face sides; 33/263: outer eye corners; 152: chin.
const LANDMARK = { forehead: 10, leftSide: 234, rightSide: 454, leftEye: 33, rightEye: 263, chin: 152 };
const SMOOTHING_ALPHA = 0.5;

let visionPromise;
let faceLandmarkerPromise;
let segmenterPromise;
let handLandmarkerPromise;

function loadVision() {
  visionPromise ??= import(VISION_URL).then(async module => ({
    module,
    fileset: await module.FilesetResolver.forVisionTasks(WASM_URL),
  }));
  return visionPromise;
}

function loadFaceLandmarker() {
  faceLandmarkerPromise ??= loadVision().then(async ({ module, fileset }) => {
    const options = {
      baseOptions: { modelAssetPath: FACE_MODEL, delegate: 'GPU' },
      runningMode: 'VIDEO',
      numFaces: 4,
      outputFaceBlendshapes: true, // lip pucker = blow a kiss
      outputFacialTransformationMatrixes: false,
    };
    try {
      return await module.FaceLandmarker.createFromOptions(fileset, options);
    } catch {
      options.baseOptions.delegate = 'CPU';
      return module.FaceLandmarker.createFromOptions(fileset, options);
    }
  }).catch(error => { faceLandmarkerPromise = undefined; throw error; });
  return faceLandmarkerPromise;
}

function loadHandLandmarker() {
  handLandmarkerPromise ??= loadVision().then(async ({ module, fileset }) => {
    const options = {
      baseOptions: { modelAssetPath: HAND_MODEL, delegate: 'GPU' },
      runningMode: 'VIDEO',
      numHands: 2,
      minHandDetectionConfidence: 0.6,
      minTrackingConfidence: 0.5,
    };
    try {
      return await module.HandLandmarker.createFromOptions(fileset, options);
    } catch {
      options.baseOptions.delegate = 'CPU';
      return module.HandLandmarker.createFromOptions(fileset, options);
    }
  }).catch(error => { handLandmarkerPromise = undefined; throw error; });
  return handLandmarkerPromise;
}

function loadSegmenter() {
  segmenterPromise ??= loadVision().then(({ module, fileset }) => module.ImageSegmenter.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: SEGMENT_MODEL, delegate: 'CPU' },
    runningMode: 'IMAGE',
    outputConfidenceMasks: true,
    outputCategoryMask: false,
  })).catch(error => { segmenterPromise = undefined; throw error; });
  return segmenterPromise;
}

export function computeHatTransform(landmarks, w, h) {
  const forehead = landmarks[LANDMARK.forehead];
  const left = landmarks[LANDMARK.leftSide];
  const right = landmarks[LANDMARK.rightSide];
  const eyeLeft = landmarks[LANDMARK.leftEye];
  const eyeRight = landmarks[LANDMARK.rightEye];
  const width = Math.hypot((right.x - left.x) * w, (right.y - left.y) * h) * 1.6;
  const angle = Math.atan2((eyeRight.y - eyeLeft.y) * h, (eyeRight.x - eyeLeft.x) * w);
  // Rotate local up (0, -offset) into image space: (sin(angle), -cos(angle)) * offset.
  const offset = width * 0.25;
  return {
    x: forehead.x * w + Math.sin(angle) * offset,
    y: forehead.y * h - Math.cos(angle) * offset,
    width,
    angle,
  };
}

export function drawHat(ctx, width) {
  ctx.save();
  ctx.scale(width, width);
  const red = ctx.createLinearGradient(-0.4, -0.5, 0.4, 0.05);
  red.addColorStop(0, '#f04d48');
  red.addColorStop(0.55, '#db292f');
  red.addColorStop(1, '#a91528');
  ctx.fillStyle = red;
  ctx.beginPath();
  ctx.moveTo(-0.43, 0);
  ctx.bezierCurveTo(-0.43, -0.27, -0.3, -0.64, -0.06, -0.66);
  ctx.bezierCurveTo(0.2, -0.73, 0.4, -0.47, 0.47, -0.29);
  ctx.bezierCurveTo(0.36, -0.34, 0.21, -0.47, 0.13, -0.4);
  ctx.bezierCurveTo(0.19, -0.29, 0.37, -0.2, 0.43, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff17';
  ctx.beginPath();
  ctx.moveTo(-0.35, -0.06);
  ctx.bezierCurveTo(-0.35, -0.3, -0.23, -0.55, -0.1, -0.6);
  ctx.bezierCurveTo(-0.24, -0.33, -0.18, -0.17, -0.2, -0.06);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#91182b55';
  ctx.lineWidth = 0.015;
  ctx.beginPath();
  ctx.moveTo(0.13, -0.4);
  ctx.quadraticCurveTo(0.03, -0.29, 0.12, -0.12);
  ctx.stroke();
  const fur = ctx.createLinearGradient(0, -0.1, 0, 0.14);
  fur.addColorStop(0, '#fffdf4');
  fur.addColorStop(1, '#e1e4dc');
  ctx.fillStyle = fur;
  ctx.beginPath();
  ctx.roundRect(-0.49, -0.085, 0.98, 0.21, 0.09);
  ctx.fill();
  for (let i = 0; i <= 12; i++) {
    const x = -0.425 + i * 0.071;
    ctx.beginPath();
    ctx.ellipse(x, 0.025, 0.075, 0.12 + (i % 3) * 0.006, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#faf9ef';
  ctx.beginPath();
  ctx.arc(0.47, -0.285, 0.105, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 9; i++) {
    const angle = i * Math.PI * 2 / 9;
    ctx.beginPath();
    ctx.arc(0.47 + Math.cos(angle) * 0.083, -0.285 + Math.sin(angle) * 0.083, 0.033, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawIdle(ctx, w, h) {
  const gradient = ctx.createRadialGradient(w / 2, h * 0.43, 15, w / 2, h * 0.43, w * 0.64);
  gradient.addColorStop(0, '#294538');
  gradient.addColorStop(1, '#172d25');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
}

export class HatCamera {
  /**
   * @param {HTMLCanvasElement} canvas where the mirrored preview is drawn
   * @param {{ onStatus?: (status: {state: string, faces?: number, message?: string}) => void, debug?: boolean }} options
   */
  constructor(canvas, { onStatus = () => {}, onGesture = () => {}, debug = false, gestures = true } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.onStatus = onStatus;
    this.onGesture = onGesture;
    this.debug = debug;
    this.gestures = gestures;
    this.fx = new Effects(canvas.width, canvas.height);
    this.engine = new GestureEngine();
    this.hands = [];
    this.holding = [];
    this.faceInfo = [];
    this.lastFrameAt = performance.now();
    this.video = document.createElement('video');
    this.video.muted = true;
    this.video.playsInline = true;
    this.video.setAttribute('playsinline', '');
    this.faceStates = new Map();
    this.transforms = [];
    this.faces = [];
    this.detectionFrame = 0;
    this.lastVideoTime = -1;
    this.fps = 0;
    this.running = false;
    drawIdle(this.ctx, canvas.width, canvas.height);
  }

  get live() { return this.running; }

  async start() {
    if (this.running) return;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      throw new Error('The camera needs a secure page. On a phone, open the https:// link the laptop shows.');
    }
    this.onStatus({ state: 'starting' });
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }, audio: false });
    } catch (error) {
      this.onStatus({ state: 'error' });
      if (error.name === 'NotAllowedError') throw new Error('Camera permission was denied. Allow camera access in your browser’s site settings, then try again.');
      if (error.name === 'NotFoundError') throw new Error('No camera was found on this device.');
      throw error;
    }
    this.video.srcObject = this.stream;
    await this.video.play();
    this.canvas.width = this.video.videoWidth;
    this.canvas.height = this.video.videoHeight;
    this.fx.resize(this.canvas.width, this.canvas.height);
    this.running = true;
    this.fpsFrames = 0;
    this.fpsStartedAt = performance.now();
    this.loop();
    this.onStatus({ state: 'loading' });
    if (this.gestures) {
      loadHandLandmarker().then(model => { this.handLandmarker = model; }).catch(error => console.warn('Hand model unavailable:', error));
    }
    try {
      this.faceLandmarker = await loadFaceLandmarker();
      if (this.running) this.onStatus({ state: 'live', faces: 0 });
    } catch (error) {
      console.warn('Face model unavailable:', error);
      if (this.running) this.onStatus({ state: 'nomodel', message: 'Couldn’t load the hat magic. You can still take a photo.' });
    }
    // The cut-out model is only needed when a photo is taken; fetch it quietly now.
    loadSegmenter().catch(error => console.warn('Segmenter unavailable:', error));
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.animationId);
    this.stream?.getTracks().forEach(track => track.stop());
    this.stream = undefined;
    this.video.srcObject = null;
    this.faceStates.clear();
    this.transforms = [];
    this.faces = [];
    this.hands = [];
    this.holding = [];
    this.fx.clear();
    drawIdle(this.ctx, this.canvas.width, this.canvas.height);
    this.onStatus({ state: 'off' });
  }

  smooth(index, t) {
    const previous = this.faceStates.get(index)?.transform;
    let transform = { ...t };
    if (previous) {
      // Follow the shortest arc across ±π rather than rotating through a full turn.
      const angleDelta = Math.atan2(Math.sin(t.angle - previous.angle), Math.cos(t.angle - previous.angle));
      const angle = previous.angle + SMOOTHING_ALPHA * angleDelta;
      transform = {
        x: previous.x + SMOOTHING_ALPHA * (t.x - previous.x),
        y: previous.y + SMOOTHING_ALPHA * (t.y - previous.y),
        width: previous.width + SMOOTHING_ALPHA * (t.width - previous.width),
        angle: Math.atan2(Math.sin(angle), Math.cos(angle)),
      };
    }
    this.faceStates.set(index, { transform, lastSeen: this.detectionFrame });
    return transform;
  }

  // Draws in mirrored space so the preview behaves like a selfie camera.
  paint(ctx, { video = true, hats = true, effects = true, ui = false } = {}) {
    const { width: w, height: h } = this.canvas;
    ctx.save();
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
    if (video) ctx.drawImage(this.video, 0, 0, w, h);
    if (hats) {
      for (const t of this.transforms) {
        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.rotate(t.angle);
        drawHat(ctx, t.width);
        ctx.restore();
      }
    }
    if (this.debug && ui) {
      ctx.fillStyle = '#b8e7a4';
      for (const face of this.faces) {
        for (let i = 0; i < face.length; i += 4) ctx.fillRect(face[i].x * w - 1, face[i].y * h - 1, 2, 2);
      }
    }
    ctx.restore();
    // Effects and labels are drawn unmirrored, so text reads the right way round.
    if (effects && this.gestures) this.fx.draw(ctx);
    if (ui && this.gestures) {
      if (this.debug) {
        this.drawHandLines(ctx);
        // What the gesture detector sees right now, to help get a pose right.
        const text = `hands: ${this.hands.length}${this.poses?.length ? ` · ${this.poses.join(', ')}` : ''}`;
        ctx.save();
        ctx.font = '600 13px ui-monospace, monospace';
        ctx.fillStyle = '#10231ee6';
        ctx.fillRect(12, this.canvas.height - 64, ctx.measureText(text).width + 16, 22);
        ctx.fillStyle = '#c4efaf';
        ctx.fillText(text, 20, this.canvas.height - 48);
        ctx.restore();
      }
      this.fx.drawHolding(ctx, this.holding);
    }
  }

  drawHandLines(ctx) {
    const bones = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [0, 17, 18, 19, 20], [5, 9, 13, 17]];
    ctx.save();
    ctx.strokeStyle = '#f2c14ecc';
    ctx.lineWidth = 2;
    for (const { p } of this.hands) {
      for (const bone of bones) {
        ctx.beginPath();
        bone.forEach((i, n) => (n ? ctx.lineTo(p[i].x, p[i].y) : ctx.moveTo(p[i].x, p[i].y)));
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Landmarks in display pixels (mirrored like the preview).
  toDisplay(points) {
    const { width: w, height: h } = this.canvas;
    return points.map(q => ({ x: (1 - q.x) * w, y: q.y * h }));
  }

  readFaces(result) {
    const shapes = result.faceBlendshapes || [];
    this.faceInfo = result.faceLandmarks.map((landmarks, i) => {
      const p = this.toDisplay(landmarks);
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const q of p) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
      const score = name => shapes[i]?.categories?.find(c => c.categoryName === name)?.score ?? 0;
      return {
        box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 },
        mouth: { x: (p[13].x + p[14].x) / 2, y: (p[13].y + p[14].y) / 2 },
        pucker: score('mouthPucker'),
        funnel: score('mouthFunnel'),
      };
    }).sort((a, b) => b.box.w * b.box.h - a.box.w * a.box.h);
    this.fx.face = this.faceInfo[0]?.box ?? null;
  }

  readHands(result) {
    const seen = {};
    this.hands = result.landmarks.map((landmarks, i) => {
      let key = result.handedness?.[i]?.[0]?.categoryName || 'hand';
      seen[key] = (seen[key] || 0) + 1;
      if (seen[key] > 1) key += seen[key];
      return { key, p: this.toDisplay(landmarks) };
    });
  }

  /** Run a gesture's effect, as if it had just been recognized. */
  trigger(type, x = this.canvas.width / 2, y = this.canvas.height / 2, extra = {}) {
    this.handleGesture({ type, x, y, ...extra });
  }

  handleGesture(event) {
    const { fx } = this;
    const face = this.faceInfo[0]?.box;
    switch (event.type) {
      case 'heart': sfx.chime(); fx.heart(event.x, event.y); break;
      case 'palms': sfx.whoosh(); fx.palms(); break;
      case 'thumbs': sfx.clink(); fx.cheers(event.x, event.y); break;
      case 'tree': sfx.whoosh(); fx.showTree(); break;
      case 'kiss': fx.kiss(event.x, event.y, event.dir); break;
      case 'mistletoe': if (fx.hangMistletoe(face ? face.x + face.w / 2 : event.x)) sfx.chime(); break;
      case 'caught': sfx.chime(); fx.caught(event.x, event.y); break;
      case 'shake': sfx.shimmer(); fx.snowGlobe(); break;
      default: break;
    }
    this.onGesture(event);
  }

  loop() {
    if (!this.running) return;
    const { video } = this;
    if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = video.currentTime;
      const now = performance.now();
      // On slower devices, track faces and hands on alternate frames.
      this.frameNo = (this.frameNo || 0) + 1;
      const handsReady = this.gestures && this.handLandmarker;
      const doFace = !this.slow || !handsReady || this.frameNo % 2 === 0;
      const doHands = handsReady && (!this.slow || this.frameNo % 2 === 1);
      const detectStart = performance.now();
      if (this.faceLandmarker && doFace) {
        const result = this.faceLandmarker.detectForVideo(video, now);
        this.faces = result.faceLandmarks;
        if (this.gestures) this.readFaces(result);
        this.detectionFrame++;
        this.transforms = this.faces.map((landmarks, index) => this.smooth(index, computeHatTransform(landmarks, this.canvas.width, this.canvas.height)));
        for (const [index, state] of this.faceStates) {
          if (this.detectionFrame - state.lastSeen > 10) this.faceStates.delete(index);
        }
        if (this.faces.length !== this.lastFaceCount) {
          this.lastFaceCount = this.faces.length;
          this.onStatus({ state: 'live', faces: this.faces.length });
        }
      }
      if (this.gestures) {
        if (doHands) this.readHands(this.handLandmarker.detectForVideo(video, now));
        const took = performance.now() - detectStart;
        this.detectMs = this.detectMs == null ? took : this.detectMs * 0.9 + took * 0.1;
        if (this.detectMs > 45) this.slow = true;
        else if (this.detectMs < 25) this.slow = false;
        const { events, holding, poses } = this.engine.update(this.hands, this.faceInfo, now);
        this.holding = holding;
        this.poses = poses;
        // Two faces leaning in under the mistletoe.
        const [a, b] = this.faceInfo;
        if (a && b && this.fx.mistletoeUp(now) && !this.fx.mistletoe.caught && !this.engine.suppressed.has('mistletoe')) {
          const ax = a.box.x + a.box.w / 2, bx = b.box.x + b.box.w / 2;
          const ay = a.box.y + a.box.h / 2, by = b.box.y + b.box.h / 2;
          if (Math.hypot(ax - bx, ay - by) < ((a.box.w + b.box.w) / 2) * 1.35) {
            events.push({ type: 'caught', x: (ax + bx) / 2, y: Math.min(a.box.y, b.box.y) });
          }
        }
        for (const event of events) this.handleGesture(event);
        this.fx.update(now - this.lastFrameAt, now);
        this.lastFrameAt = now;
      }
      this.paint(this.ctx, { ui: true });
      this.fpsFrames++;
      const elapsed = performance.now() - this.fpsStartedAt;
      if (elapsed > 1000) {
        this.fps = Math.round(this.fpsFrames * 1000 / elapsed);
        this.fpsFrames = 0;
        this.fpsStartedAt = performance.now();
      }
    }
    this.animationId = requestAnimationFrame(() => this.loop());
  }

  // Bounding box of the largest face, in mirrored image coordinates (0..1).
  primaryFace() {
    let best = null;
    for (const landmarks of this.faces) {
      let minX = 1, minY = 1, maxX = 0, maxY = 0;
      for (const p of landmarks) {
        minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
      }
      const box = { x: 1 - maxX, y: minY, w: maxX - minX, h: maxY - minY };
      if (!best || box.w * box.h > best.w * best.h) best = box;
    }
    return best;
  }

  /** @returns {Promise<{photo: string, cutout: string|null, face: object|null, width: number, height: number}>} */
  async capture({ cutout: wantCutout = true } = {}) {
    if (!this.running) throw new Error('Turn on the camera first.');
    const { width: w, height: h } = this.canvas;
    const make = () => Object.assign(document.createElement('canvas'), { width: w, height: h });

    const photoCanvas = make();
    this.paint(photoCanvas.getContext('2d'));
    const photo = photoCanvas.toDataURL('image/jpeg', 0.88);
    const face = this.primaryFace();

    let cutout = null;
    if (wantCutout) try {
      const segmenter = await Promise.race([loadSegmenter(), new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 8000))]);
      const raw = make();
      const rawCtx = raw.getContext('2d', { willReadFrequently: true });
      this.paint(rawCtx, { hats: false, effects: false });
      const result = segmenter.segment(raw);
      const masks = result.confidenceMasks || [];
      const values = masks.length ? masks[0].getAsFloat32Array() : null;
      // One mask = person confidence; several = category 0 is background.
      const personIsInverse = masks.length > 1;
      const maskW = masks[0]?.width;
      const maskH = masks[0]?.height;
      if (values && maskW && maskH) {
        const image = rawCtx.getImageData(0, 0, w, h);
        let personPixels = 0;
        for (let y = 0; y < h; y++) {
          const row = Math.min(maskH - 1, Math.floor(y * maskH / h)) * maskW;
          for (let x = 0; x < w; x++) {
            const value = values[row + Math.min(maskW - 1, Math.floor(x * maskW / w))];
            const confidence = personIsInverse ? 1 - value : value;
            // Soft but decisive edge.
            const alpha = Math.max(0, Math.min(255, (confidence - 0.25) * 2 * 255));
            image.data[(y * w + x) * 4 + 3] = alpha;
            if (alpha > 128) personPixels++;
          }
        }
        // No one in the shot? Skip the cut-out so the "together" picture uses the photo-booth layout.
        if (personPixels < w * h * 0.03) throw new Error('No person found for the cut-out');
        const cut = make();
        const cutCtx = cut.getContext('2d');
        cutCtx.putImageData(image, 0, 0);
        this.paint(cutCtx, { video: false, effects: false });
        cutout = cut.toDataURL('image/png');
      }
      result.close?.();
    } catch (error) {
      console.warn('Cut-out unavailable for this photo:', error);
    }
    return { photo, cutout, face, width: w, height: h };
  }
}
