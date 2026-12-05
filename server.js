// Evergreetings local server.
//
// Serves the site over plain HTTP (for the laptop, at http://localhost) and HTTPS
// with a self-signed certificate (for phones on the same hotspot: browsers only
// allow the camera on localhost or HTTPS). Trees, cards and photos are stored in
// ./data so they survive a restart.

const crypto = require('node:crypto');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const http = require('node:http');
const https = require('node:https');
const os = require('node:os');
const path = require('node:path');
const express = require('express');
const QRCode = require('qrcode');
const selfsigned = require('selfsigned');

const HTTP_PORT = Number(process.env.PORT || 3000);
const HTTPS_PORT = Number(process.env.HTTPS_PORT || 3443);
const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const MODEL_DIR = path.join(DATA_DIR, 'models');
const CERT_DIR = path.join(DATA_DIR, 'cert');
const DB_FILE = path.join(DATA_DIR, 'db.json');

const DECORATIONS = ['bauble', 'gingerbread', 'candycane', 'star', 'bell', 'stocking', 'present', 'snowflake', 'holly'];
const CARD_STYLES = ['classic', 'evergreen', 'snow', 'gold'];
const MAX_ORNAMENTS = 150;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const MODELS = {
  'face_landmarker.task': 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
  'selfie_segmenter.tflite': 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite',
  'hand_landmarker.task': 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
};

for (const dir of [DATA_DIR, UPLOAD_DIR, MODEL_DIR, CERT_DIR]) fs.mkdirSync(dir, { recursive: true });

// ---------- Storage ----------

let db = { trees: {} };
try {
  db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
} catch (error) {
  if (error.code !== 'ENOENT') console.warn('Could not read data/db.json, starting fresh:', error.message);
}

let saveTimer;
let saving = Promise.resolve();
function saveSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saving = saving.then(async () => {
      const tmp = `${DB_FILE}.tmp`;
      await fsp.writeFile(tmp, JSON.stringify(db, null, 2));
      await fsp.rename(tmp, DB_FILE);
    }).catch(error => console.error('Saving failed:', error));
  }, 150);
}

const randomId = (bytes = 6) => crypto.randomBytes(bytes).toString('base64url');
const secret = () => crypto.randomBytes(18).toString('base64url');

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function slugify(name) {
  const slug = name.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 20);
  return slug || 'tree';
}

function cleanText(value, max) {
  return typeof value === 'string' ? value.replace(/\s+$/g, '').replace(/^\s+/g, '').slice(0, max) : '';
}

async function saveImage(treeId, dataUrl, kind) {
  if (dataUrl == null || dataUrl === '') return null;
  const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl));
  if (!match) throw new HttpError(400, 'Photos must be PNG, JPEG or WebP images.');
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > MAX_IMAGE_BYTES) throw new HttpError(413, 'That photo is too large.');
  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const dir = path.join(UPLOAD_DIR, treeId);
  await fsp.mkdir(dir, { recursive: true });
  const file = `${kind}-${randomId(12)}.${ext}`;
  await fsp.writeFile(path.join(dir, file), buffer);
  return `/uploads/${treeId}/${file}`;
}

function cleanFace(face) {
  if (!face || typeof face !== 'object') return null;
  const values = ['x', 'y', 'w', 'h'].map(key => Number(face[key]));
  if (values.some(v => !Number.isFinite(v) || v < -0.5 || v > 1.5)) return null;
  const [x, y, w, h] = values;
  return w > 0 && h > 0 ? { x, y, w, h } : null;
}

async function cleanPhoto(treeId, body, kind) {
  const photo = await saveImage(treeId, body.photo, kind);
  if (!photo) return null;
  const cutout = await saveImage(treeId, body.cutout, `${kind}-cutout`).catch(() => null);
  return { photo, cutout, face: cleanFace(body.face) };
}

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const publicOrnament = o => ({ id: o.id, type: o.type, x: o.x, y: o.y, from: o.from, createdAt: o.createdAt, hasPhoto: Boolean(o.photo) });

function findTree(id) {
  const tree = db.trees[id];
  if (!tree) throw new HttpError(404, 'We couldn’t find that tree. Check the link and try again.');
  return tree;
}

const isOwner = (req, tree) => safeEqual(req.get('x-owner-key'), tree.ownerKey);

// ---------- Live updates (Server-Sent Events) ----------

const listeners = new Map();
function broadcast(treeId, event, data) {
  for (const res of listeners.get(treeId) || []) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

// ---------- Network helpers ----------

function lanAddresses() {
  const addresses = [];
  for (const [name, entries] of Object.entries(os.networkInterfaces())) {
    for (const entry of entries || []) {
      if (entry.family !== 'IPv4' || entry.internal) continue;
      // Skip link-local and common virtual adapters (Docker, VirtualBox, WSL) where we can tell.
      if (entry.address.startsWith('169.254.')) continue;
      const virtual = /docker|veth|vbox|vmnet|virtual|wsl|br-|utun|tailscale|zerotier/i.test(name);
      addresses.push({ address: entry.address, name, virtual });
    }
  }
  return addresses.sort((a, b) => a.virtual - b.virtual);
}

async function loadCertificate() {
  const keyFile = path.join(CERT_DIR, 'key.pem');
  const certFile = path.join(CERT_DIR, 'cert.pem');
  const metaFile = path.join(CERT_DIR, 'meta.json');
  const ips = lanAddresses().map(a => a.address);
  try {
    const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
    const coversIps = ips.every(ip => meta.ips.includes(ip));
    if (coversIps && new Date(meta.expires) > new Date(Date.now() + 86400e3)) {
      return { key: fs.readFileSync(keyFile), cert: fs.readFileSync(certFile) };
    }
  } catch { /* generate a new one below */ }

  const notAfter = new Date();
  notAfter.setFullYear(notAfter.getFullYear() + 1);
  const pems = await selfsigned.generate([{ name: 'commonName', value: 'Evergreetings (local)' }], {
    keySize: 2048,
    algorithm: 'sha256',
    notAfterDate: notAfter,
    extensions: [
      { name: 'basicConstraints', cA: false },
      { name: 'keyUsage', digitalSignature: true, keyEncipherment: true },
      { name: 'extKeyUsage', serverAuth: true },
      { name: 'subjectAltName', altNames: [
        { type: 2, value: 'localhost' },
        { type: 7, ip: '127.0.0.1' },
        ...ips.map(ip => ({ type: 7, ip })),
      ] },
    ],
  });
  fs.writeFileSync(keyFile, pems.private);
  fs.writeFileSync(certFile, pems.cert);
  fs.writeFileSync(metaFile, JSON.stringify({ ips, expires: notAfter.toISOString() }));
  return { key: pems.private, cert: pems.cert };
}

// ---------- App ----------

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '12mb' }));
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Referrer-Policy', 'no-referrer');
  next();
});

const sendPage = file => (req, res) => res.sendFile(path.join(ROOT, 'public', file));
app.get('/', sendPage('index.html'));
app.get('/tree/:id', sendPage('tree.html'));
app.get('/studio', sendPage('studio.html'));

app.use(express.static(path.join(ROOT, 'public'), { index: false }));
app.use('/vendor/tasks-vision', express.static(path.join(ROOT, 'node_modules/@mediapipe/tasks-vision'), { maxAge: '7d' }));
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '1d', fallthrough: false }));

// Models are downloaded once and cached, so the camera keeps working if the hotspot loses internet later.
const modelDownloads = new Map();
function ensureModel(name) {
  const file = path.join(MODEL_DIR, name);
  if (fs.existsSync(file)) return Promise.resolve(file);
  if (!modelDownloads.has(name)) {
    const download = (async () => {
      const response = await fetch(MODELS[name]);
      if (!response.ok) throw new Error(`Model download failed (${response.status})`);
      const tmp = `${file}.download`;
      await fsp.writeFile(tmp, Buffer.from(await response.arrayBuffer()));
      await fsp.rename(tmp, file);
      return file;
    })().finally(() => modelDownloads.delete(name));
    modelDownloads.set(name, download);
  }
  return modelDownloads.get(name);
}

app.get('/models/:name', async (req, res) => {
  if (!Object.hasOwn(MODELS, req.params.name)) return res.sendStatus(404);
  try {
    res.sendFile(await ensureModel(req.params.name), { maxAge: '7d' });
  } catch (error) {
    console.warn(`Could not fetch ${req.params.name}:`, error.message);
    res.status(503).send('Model unavailable. Connect the laptop to the internet once so it can download the camera models.');
  }
});

const api = express.Router();

api.get('/info', (req, res) => {
  res.json({
    httpPort: HTTP_PORT,
    httpsPort: HTTPS_PORT,
    lanUrls: lanAddresses().map(a => ({ url: `https://${a.address}:${HTTPS_PORT}`, name: a.name })),
  });
});

api.get('/qr', async (req, res, next) => {
  try {
    const text = String(req.query.text || '').slice(0, 500);
    if (!text) throw new HttpError(400, 'Nothing to encode.');
    const svg = await QRCode.toString(text, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#10241f', light: '#f6f0df' } });
    res.type('image/svg+xml').send(svg);
  } catch (error) { next(error); }
});

api.post('/trees', (req, res) => {
  const name = cleanText(req.body?.name, 40);
  if (!name) throw new HttpError(400, 'Tell us your name so we know whose tree this is.');
  let id;
  do { id = `${slugify(name)}-${randomId(3).toLowerCase().replace(/[^a-z0-9]/g, 'x')}`; } while (db.trees[id]);
  const tree = { id, ownerName: name, ownerKey: secret(), createdAt: new Date().toISOString(), ownerPhoto: null, ornaments: [] };
  db.trees[id] = tree;
  saveSoon();
  res.status(201).json({ id, ownerName: name, ownerKey: tree.ownerKey });
});

api.get('/trees/:id', (req, res) => {
  const tree = findTree(req.params.id);
  const owner = isOwner(req, tree);
  res.json({
    id: tree.id,
    ownerName: tree.ownerName,
    createdAt: tree.createdAt,
    isOwner: owner,
    ownerPhoto: owner ? tree.ownerPhoto : null,
    ornaments: tree.ornaments.map(publicOrnament),
  });
});

api.put('/trees/:id/owner-photo', async (req, res) => {
  const tree = findTree(req.params.id);
  if (!isOwner(req, tree)) throw new HttpError(403, 'Only the tree’s owner can change their photo.');
  tree.ownerPhoto = await cleanPhoto(tree.id, req.body || {}, 'owner');
  saveSoon();
  res.json({ ownerPhoto: tree.ownerPhoto });
});

api.post('/trees/:id/ornaments', async (req, res) => {
  const tree = findTree(req.params.id);
  const body = req.body || {};
  if (tree.ornaments.length >= MAX_ORNAMENTS) throw new HttpError(409, 'This tree is completely full. What a lucky friend!');
  const from = cleanText(body.from, 40);
  const message = cleanText(body.message, 1200);
  const x = Number(body.x);
  const y = Number(body.y);
  if (!from) throw new HttpError(400, 'Sign your card so they know who it’s from.');
  if (!message) throw new HttpError(400, 'Your card is empty. Write a little something first.');
  if (!DECORATIONS.includes(body.type)) throw new HttpError(400, 'Pick a decoration to hang.');
  if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) throw new HttpError(400, 'Hang your decoration on the tree.');
  const ornament = {
    id: randomId(8),
    type: body.type,
    x, y, from, message,
    cardStyle: CARD_STYLES.includes(body.cardStyle) ? body.cardStyle : 'classic',
    photo: await cleanPhoto(tree.id, body, 'card'),
    authorKey: secret(),
    createdAt: new Date().toISOString(),
  };
  tree.ornaments.push(ornament);
  saveSoon();
  broadcast(tree.id, 'ornament', publicOrnament(ornament));
  res.status(201).json({ ornament: publicOrnament(ornament), authorKey: ornament.authorKey });
});

api.get('/trees/:id/ornaments/:ornamentId', (req, res) => {
  const tree = findTree(req.params.id);
  const ornament = tree.ornaments.find(o => o.id === req.params.ornamentId);
  if (!ornament) throw new HttpError(404, 'That decoration isn’t on this tree anymore.');
  const owner = isOwner(req, tree);
  if (!owner && !safeEqual(req.get('x-author-key'), ornament.authorKey)) {
    throw new HttpError(403, `This card is just for ${tree.ownerName}.`);
  }
  const { authorKey, ...card } = ornament;
  res.json({ ...card, isOwner: owner });
});

api.delete('/trees/:id/ornaments/:ornamentId', (req, res) => {
  const tree = findTree(req.params.id);
  if (!isOwner(req, tree)) throw new HttpError(403, 'Only the tree’s owner can take decorations down.');
  const index = tree.ornaments.findIndex(o => o.id === req.params.ornamentId);
  if (index === -1) throw new HttpError(404, 'That decoration isn’t on this tree anymore.');
  tree.ornaments.splice(index, 1);
  saveSoon();
  broadcast(tree.id, 'removed', { id: req.params.ornamentId });
  res.sendStatus(204);
});

api.get('/trees/:id/events', (req, res) => {
  const tree = findTree(req.params.id);
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
  res.flushHeaders();
  res.write('retry: 3000\n\n');
  if (!listeners.has(tree.id)) listeners.set(tree.id, new Set());
  listeners.get(tree.id).add(res);
  const ping = setInterval(() => res.write(': ping\n\n'), 25000);
  req.on('close', () => {
    clearInterval(ping);
    listeners.get(tree.id)?.delete(res);
  });
});

app.use('/api', api);
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  const status = error.status || error.statusCode || 500;
  if (status >= 500) console.error(error);
  const message = status === 413 ? 'That photo is too large.' : status >= 500 ? 'Something went wrong on the laptop. Try again.' : error.message;
  if (req.path.startsWith('/api')) return res.status(status).json({ error: message });
  res.status(status).send(message);
});

// ---------- Start ----------

(async () => {
  http.createServer(app).listen(HTTP_PORT, () => {});
  const credentials = await loadCertificate();
  https.createServer(credentials, app).listen(HTTPS_PORT, () => {
    const lan = lanAddresses();
    const lines = [
      '',
      '  🎄  Evergreetings is running',
      '',
      `  On this laptop:     http://localhost:${HTTP_PORT}`,
      ...lan.map((a, i) => `  ${i === 0 ? 'On phones:         ' : '                   '} https://${a.address}:${HTTPS_PORT}   (${a.name})`),
      '',
      '  Phones will warn that the connection isn’t private (the certificate is',
      '  self-signed). Tap “Show details / Advanced” and continue to the site.',
      '',
    ];
    console.log(lines.join('\n'));
    if (!lan.length) console.log('  No network found. Connect this laptop to the hotspot, then restart.\n');
  });
  // Warm the model cache in the background while there is internet.
  for (const name of Object.keys(MODELS)) ensureModel(name).catch(error => console.warn(`  (Could not download ${name} yet: ${error.message})`));
})();
