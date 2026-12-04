// Live webcam preview with a Santa hat on every face, plus photo capture.
// A capture returns the photo (with hats), a transparent cut-out of the person
// (used to put two people in one "together" picture) and where the face is.

const VISION_URL = '/vendor/tasks-vision/vision_bundle.mjs';
const WASM_URL = '/vendor/tasks-vision/wasm';
const FACE_MODEL = '/models/face_landmarker.task';
const SEGMENT_MODEL = '/models/selfie_segmenter.tflite';

// 10: upper forehead; 234/454: face sides; 33/263: outer eye corners; 152: chin.
const LANDMARK = { forehead: 10, leftSide: 234, rightSide: 454, leftEye: 33, rightEye: 263, chin: 152 };
const SMOOTHING_ALPHA = 0.5;

let visionPromise;
let faceLandmarkerPromise;
let segmenterPromise;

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
      outputFaceBlendshapes: false,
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
  constructor(canvas, { onStatus = () => {}, debug = false } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.onStatus = onStatus;
    this.debug = debug;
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
    this.running = true;
    this.fpsFrames = 0;
    this.fpsStartedAt = performance.now();
    this.loop();
    this.onStatus({ state: 'loading' });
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
  paint(ctx, { video = true, hats = true } = {}) {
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
    if (this.debug) {
      ctx.fillStyle = '#b8e7a4';
      for (const face of this.faces) {
        for (let i = 0; i < face.length; i += 4) ctx.fillRect(face[i].x * w - 1, face[i].y * h - 1, 2, 2);
      }
    }
    ctx.restore();
  }

  loop() {
    if (!this.running) return;
    const { video } = this;
    if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = video.currentTime;
      if (this.faceLandmarker) {
        this.faces = this.faceLandmarker.detectForVideo(video, performance.now()).faceLandmarks;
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
      this.paint(this.ctx);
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
  async capture() {
    if (!this.running) throw new Error('Turn on the camera first.');
    const { width: w, height: h } = this.canvas;
    const make = () => Object.assign(document.createElement('canvas'), { width: w, height: h });

    const photoCanvas = make();
    this.paint(photoCanvas.getContext('2d'));
    const photo = photoCanvas.toDataURL('image/jpeg', 0.88);
    const face = this.primaryFace();

    let cutout = null;
    try {
      const segmenter = await Promise.race([loadSegmenter(), new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 8000))]);
      const raw = make();
      const rawCtx = raw.getContext('2d', { willReadFrequently: true });
      this.paint(rawCtx, { hats: false });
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
        this.paint(cutCtx, { video: false });
        cutout = cut.toDataURL('image/png');
      }
      result.close?.();
    } catch (error) {
      console.warn('Cut-out unavailable for this photo:', error);
    }
    return { photo, cutout, face, width: w, height: h };
  }
}
