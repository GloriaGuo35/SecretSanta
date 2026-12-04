// A self-contained "take a photo in a Santa hat" widget.

import { HatCamera } from '/js/hat-camera.js';
import { icon } from '/js/ui.js';

export function createCameraPanel({ onChange = () => {}, snapLabel = 'Snap photo' } = {}) {
  const root = document.createElement('div');
  root.className = 'camera-panel';
  root.innerHTML = `
    <div class="cam-stage" data-live="false">
      <canvas width="640" height="480" aria-label="Mirrored camera preview with a Santa hat"></canvas>
      <img class="cam-result" alt="Your photo" hidden>
      <div class="cam-overlay">
        <p class="cam-message">Pop on a Santa hat and say cheese.</p>
        <button class="btn btn-primary cam-start" type="button">${icon('camera')}<span>Turn on camera</span></button>
      </div>
      <span class="cam-status" hidden></span>
      <div class="cam-flash"></div>
    </div>
    <div class="cam-actions">
      <button class="btn btn-cream cam-snap" type="button" hidden>${icon('camera')} ${snapLabel}</button>
      <button class="btn btn-ghost cam-retake" type="button" hidden>Retake</button>
    </div>`;

  const stage = root.querySelector('.cam-stage');
  const canvas = root.querySelector('canvas');
  const result = root.querySelector('.cam-result');
  const overlay = root.querySelector('.cam-overlay');
  const message = root.querySelector('.cam-message');
  const startButton = root.querySelector('.cam-start');
  const status = root.querySelector('.cam-status');
  const snap = root.querySelector('.cam-snap');
  const retake = root.querySelector('.cam-retake');
  let capture = null;

  const camera = new HatCamera(canvas, {
    onStatus({ state, faces, message: text }) {
      status.hidden = state === 'off';
      stage.dataset.live = String(state === 'live' || state === 'loading' || state === 'nomodel');
      if (state === 'starting') status.textContent = 'Starting camera…';
      if (state === 'loading') status.textContent = 'Fetching your hat…';
      if (state === 'live') status.textContent = faces ? 'Looking festive!' : 'Step into the frame';
      if (state === 'nomodel') status.textContent = text;
    },
  });

  function setCapture(value) {
    capture = value;
    onChange(capture);
  }

  async function start() {
    startButton.disabled = true;
    message.textContent = 'Allow camera access to continue.';
    try {
      await camera.start();
      overlay.hidden = true;
      snap.hidden = false;
      stage.style.aspectRatio = `${canvas.width} / ${canvas.height}`;
    } catch (error) {
      message.textContent = error.message;
      startButton.querySelector('span').textContent = 'Try again';
    } finally {
      startButton.disabled = false;
    }
  }

  startButton.addEventListener('click', start);
  snap.addEventListener('click', async () => {
    snap.disabled = true;
    stage.classList.remove('flash');
    void stage.offsetWidth;
    stage.classList.add('flash');
    try {
      const shot = await camera.capture();
      result.src = shot.photo;
      result.hidden = false;
      camera.stop();
      snap.hidden = true;
      retake.hidden = false;
      status.hidden = true;
      setCapture(shot);
    } catch (error) {
      status.textContent = error.message;
    } finally {
      snap.disabled = false;
    }
  });
  retake.addEventListener('click', async () => {
    result.hidden = true;
    retake.hidden = true;
    setCapture(null);
    await start();
  });

  return {
    element: root,
    get capture() { return capture; },
    stop() { camera.stop(); },
    reset() {
      camera.stop();
      result.hidden = true;
      retake.hidden = true;
      snap.hidden = true;
      overlay.hidden = false;
      message.textContent = 'Pop on a Santa hat and say cheese.';
      startButton.querySelector('span').textContent = 'Turn on camera';
      capture = null;
    },
  };
}
