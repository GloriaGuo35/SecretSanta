import { api, local, escapeHtml, possessive } from '/js/api.js';
import { installIcons, headerHtml, icon, toast, letItSnow } from '/js/ui.js';
import { treeSvg, decorationSvg, decorationName, DECORATIONS, onBranches, nearestOnBranches } from '/js/decorations.js';
import { createCameraPanel } from '/js/camera-panel.js';
import { makeTogetherPicture } from '/js/together.js';

installIcons();
document.querySelector('#header').outerHTML = headerHtml('tree');
document.querySelectorAll('[data-close]').forEach(button => {
  button.innerHTML = icon('x');
  button.addEventListener('click', () => button.closest('dialog').close());
});

const $ = selector => document.querySelector(selector);
const treeId = decodeURIComponent(location.pathname.split('/').filter(Boolean)[1] || '');
const CARD_STYLES = [
  { id: 'classic', name: 'Classic', swatch: '#c3343a' },
  { id: 'evergreen', name: 'Evergreen', swatch: '#2f6f4f' },
  { id: 'snow', name: 'Snowy', swatch: '#5d8fc2' },
  { id: 'gold', name: 'Golden', swatch: '#b48a3c' },
];

let tree;
let ownerKey;
const ornamentsEl = $('#ornaments');
const treeBox = $('#tree-box');
const stage = $('#stage');

// ---------- Opened cards (for the "unread" dot) ----------

const OPENED = 'santa-studio-opened';
const openedSet = () => new Set(JSON.parse(localStorage.getItem(OPENED) || '[]'));
function markOpened(id) {
  const set = openedSet();
  set.add(id);
  try { localStorage.setItem(OPENED, JSON.stringify([...set])); } catch { /* ignore */ }
}

// ---------- Loading ----------

async function init() {
  const params = new URLSearchParams(location.hash.slice(1));
  if (params.get('key')) {
    ownerKey = params.get('key');
    history.replaceState(null, '', location.pathname + location.search);
  }
  ownerKey ||= local.ownerKey(treeId);
  try {
    tree = await api(`/trees/${encodeURIComponent(treeId)}`, { ownerKey });
  } catch (error) {
    $('#loading').hidden = true;
    $('#not-found').hidden = false;
    if (error.status !== 404) $('#not-found-text').textContent = error.message;
    return;
  }
  if (tree.isOwner) local.rememberTree(tree.id, ownerKey, tree.ownerName);
  else ownerKey = undefined;

  document.title = `${possessive(tree.ownerName)} tree — Evergreetings`;
  $('#title').innerHTML = `${escapeHtml(possessive(tree.ownerName))} <em>tree</em>`;
  $('#eyebrow').textContent = tree.isOwner ? 'Welcome back to' : 'You’re visiting';
  $('#tree-sign').textContent = `${possessive(tree.ownerName)} tree`;
  $('#tree-art').outerHTML = treeSvg();
  letItSnow(stage, 36);
  $('#loading').hidden = true;
  $('#tree-page').hidden = false;

  renderOrnaments();
  if (tree.isOwner) renderOwnerAside(); else renderFriendAside();
  connectLive();

  const search = new URLSearchParams(location.search);
  if (search.has('new')) {
    history.replaceState(null, '', location.pathname);
    toast('Your tree is planted! Share the link so friends can decorate it.');
  }
}

// ---------- Ornaments ----------

function updateCount() {
  const n = tree.ornaments.length;
  const unread = tree.isOwner ? tree.ornaments.filter(o => !openedSet().has(o.id)).length : 0;
  let text = n ? `${n} ${n === 1 ? 'decoration' : 'decorations'} so far` : 'No decorations yet';
  if (unread) text += ` · ${unread} unopened`;
  $('#count').textContent = text;
  const empty = $('#tree-empty');
  empty.hidden = n > 0;
  empty.textContent = tree.isOwner ? 'Your tree is waiting for its first decoration' : `Be the first to decorate ${possessive(tree.ownerName)} tree`;
  if (tree.isOwner) {
    const total = $('#stat-total');
    if (total) { total.textContent = n; $('#stat-unread').textContent = unread; }
  }
}

function ornamentElement(o, { isNew = false } = {}) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'ornament';
  button.dataset.id = o.id;
  button.style.left = `${o.x * 100}%`;
  button.style.top = `${o.y * 100}%`;
  button.style.setProperty('--sway-delay', `${-(o.x * 7 + o.y * 3) % 4}s`);
  button.innerHTML = `${decorationSvg(o.type)}<span class="tag">From ${escapeHtml(o.from)}</span>`;
  button.setAttribute('aria-label', `${decorationName(o.type)} from ${o.from}`);
  if (tree.isOwner && !openedSet().has(o.id)) button.classList.add('is-unread');
  if (isNew) button.classList.add('is-new');
  button.addEventListener('click', () => openOrnament(o));
  return button;
}

function renderOrnaments() {
  ornamentsEl.querySelectorAll('.ornament:not(.is-pending)').forEach(el => el.remove());
  // Lower decorations first, so ones higher up don't get covered by their strings.
  [...tree.ornaments].sort((a, b) => a.y - b.y).forEach(o => ornamentsEl.append(ornamentElement(o)));
  updateCount();
}

function addOrnament(o, { announce = false } = {}) {
  if (tree.ornaments.some(existing => existing.id === o.id)) return;
  tree.ornaments.push(o);
  ornamentsEl.append(ornamentElement(o, { isNew: true }));
  updateCount();
  if (announce && tree.isOwner) {
    toast(`${o.from} just hung a ${decorationName(o.type).toLowerCase()} on your tree!`, { art: decorationSvg(o.type) });
  }
}

function connectLive() {
  if (!('EventSource' in window)) return;
  const source = new EventSource(`/api/trees/${encodeURIComponent(tree.id)}/events`);
  const dot = $('#live-dot');
  source.onopen = () => dot.classList.add('on');
  source.onerror = () => dot.classList.remove('on');
  source.addEventListener('ornament', event => addOrnament(JSON.parse(event.data), { announce: true }));
  source.addEventListener('removed', event => {
    const { id } = JSON.parse(event.data);
    tree.ornaments = tree.ornaments.filter(o => o.id !== id);
    ornamentsEl.querySelector(`[data-id="${CSS.escape(id)}"]`)?.remove();
    updateCount();
  });
}

// ---------- Owner side panel ----------

async function renderOwnerAside() {
  const aside = $('#aside');
  aside.innerHTML = `
    <section class="panel owner-share">
      <p class="section-label">Share your tree</p>
      <h2>Invite friends to <em>decorate</em></h2>
      <p class="hint">Friends need to be on the same Wi-Fi or hotspot as this laptop. They can scan this code or open the link.</p>
      <div class="qr-wrap"><img class="qr" id="qr" alt="QR code linking to your tree"></div>
      <div class="link-row">
        <label class="visually-hidden" for="share-link">Link to your tree</label>
        <input class="input" id="share-link" readonly>
        <button class="btn btn-cream" type="button" id="copy-link" aria-label="Copy link">${icon('copy')}</button>
      </div>
      <select class="input address-select" id="address-select" aria-label="Network to share on" hidden></select>
      <div class="share-extra"><button class="btn btn-ghost btn-small" type="button" id="native-share" hidden>${icon('share')} Share…</button></div>
      <p class="error-text" id="share-warning"></p>
      <details>
        <summary>Open your tree on another device</summary>
        <p>This private link lets you read your cards from your phone too. Don’t send it to friends — anyone with it can open your cards.</p>
        <div class="link-row"><label class="visually-hidden" for="owner-link">Your private owner link</label><input class="input" id="owner-link" readonly><button class="btn btn-ghost" type="button" id="copy-owner" aria-label="Copy private link">${icon('copy')}</button></div>
      </details>
    </section>
    <section class="panel">
      <p class="section-label">Your photo</p>
      <div class="selfie-row">
        <div id="selfie-thumb"></div>
        <div><strong id="selfie-heading"></strong><p>Friends’ photos are paired with yours, like a picture taken together.</p><button class="btn btn-ghost btn-small" type="button" id="selfie-button">${icon('camera')} <span></span></button></div>
      </div>
    </section>
    <section class="panel">
      <p class="section-label">Your cards</p>
      <div class="stat-row"><div class="stat"><b id="stat-total">0</b><span>Decorations</span></div><div class="stat"><b id="stat-unread">0</b><span>Unopened</span></div></div>
      <p class="hint" style="margin:12px 0 0">Tap any decoration on your tree to open its card.</p>
    </section>`;
  updateCount();
  renderSelfie();
  $('#selfie-button').addEventListener('click', openSelfieDialog);

  const info = await api('/info').catch(() => ({ lanUrls: [] }));
  const isLanPage = location.protocol === 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const bases = isLanPage
    ? [{ url: location.origin, name: 'this network' }, ...info.lanUrls.filter(u => u.url !== location.origin)]
    : info.lanUrls;
  const select = $('#address-select');
  if (!bases.length) {
    bases.push({ url: location.origin, name: 'this device' });
    $('#share-warning').textContent = 'This laptop isn’t on a network yet. Connect it to the hotspot and restart the server, then refresh.';
  }
  select.innerHTML = bases.map((b, i) => `<option value="${i}">${escapeHtml(b.url.replace('https://', ''))} · ${escapeHtml(b.name)}</option>`).join('');
  select.hidden = bases.length < 2;

  const update = () => {
    const base = bases[Number(select.value) || 0].url;
    const shareUrl = `${base}/tree/${encodeURIComponent(tree.id)}`;
    $('#share-link').value = shareUrl;
    $('#qr').src = `/api/qr?text=${encodeURIComponent(shareUrl)}`;
    $('#owner-link').value = `${shareUrl}#key=${ownerKey}`;
  };
  select.addEventListener('change', update);
  update();

  const copy = async (input, done) => {
    try {
      await navigator.clipboard.writeText(input.value);
    } catch {
      input.select();
      document.execCommand('copy');
    }
    toast(done);
  };
  $('#copy-link').addEventListener('click', () => copy($('#share-link'), 'Link copied. Send it to your friends!'));
  $('#copy-owner').addEventListener('click', () => copy($('#owner-link'), 'Private link copied. Keep it to yourself!'));
  $('#share-link').addEventListener('focus', event => event.target.select());
  if (navigator.share) {
    const share = $('#native-share');
    share.hidden = false;
    share.addEventListener('click', () => navigator.share({ title: `${possessive(tree.ownerName)} Christmas tree`, text: `Come decorate my Christmas tree!`, url: $('#share-link').value }).catch(() => {}));
  }
}

function renderSelfie() {
  const thumb = $('#selfie-thumb');
  if (!thumb) return;
  const photo = tree.ownerPhoto?.photo;
  thumb.outerHTML = photo
    ? `<img class="selfie-thumb" id="selfie-thumb" src="${escapeHtml(photo)}" alt="Your photo in a Santa hat">`
    : `<div class="selfie-thumb" id="selfie-thumb">${icon('camera')}</div>`;
  $('#selfie-heading').textContent = photo ? 'Looking festive!' : 'Take your photo in a Santa hat';
  $('#selfie-button span').textContent = photo ? 'Retake photo' : 'Take my photo';
}

let selfiePanel;
let selfieDone;
function openSelfieDialog() {
  const dialog = $('#selfie-dialog');
  const save = $('#save-selfie');
  $('#selfie-error').textContent = '';
  if (!selfiePanel) {
    selfiePanel = createCameraPanel({ onChange: capture => { save.disabled = !capture; } });
    $('#selfie-camera-slot').append(selfiePanel.element);
    dialog.addEventListener('close', () => { selfiePanel.reset(); save.disabled = true; selfieDone?.(); selfieDone = undefined; });
    save.addEventListener('click', async () => {
      const capture = selfiePanel.capture;
      if (!capture) return;
      save.disabled = true;
      save.textContent = 'Saving…';
      try {
        const { ownerPhoto } = await api(`/trees/${encodeURIComponent(tree.id)}/owner-photo`, {
          method: 'PUT', ownerKey, body: { photo: capture.photo, cutout: capture.cutout, face: capture.face },
        });
        tree.ownerPhoto = ownerPhoto;
        renderSelfie();
        dialog.close();
        toast('Photo saved. Open a card to see you two together!');
      } catch (error) {
        $('#selfie-error').textContent = error.message;
        save.disabled = false;
      } finally {
        save.textContent = 'Save my photo';
      }
    });
  }
  dialog.showModal();
  return new Promise(resolve => { selfieDone = resolve; });
}

// ---------- Friend side panel ----------

function renderFriendAside() {
  const aside = $('#aside');
  const name = escapeHtml(tree.ownerName);
  aside.innerHTML = `
    <section class="panel">
      <p class="section-label">For ${name}</p>
      <h2>Leave ${name} a <em>Christmas card</em></h2>
      <p class="hint">Write a message, snap a photo in a Santa hat, then hang your decoration on the tree. Only ${name} can open it.</p>
      <button class="btn btn-primary" type="button" id="start-card" style="width:100%">${icon('card')} <span>Write a card</span></button>
    </section>
    <section class="panel" id="my-cards-panel" hidden>
      <p class="section-label">Your cards on this tree</p>
      <div class="my-cards" id="my-cards"></div>
    </section>
    <p class="plant-own"><a href="/">Want a tree of your own? Plant one →</a></p>`;
  $('#start-card').addEventListener('click', openWizard);
  renderMyCards();
}

function renderMyCards() {
  const mine = tree.ornaments.filter(o => local.authorKey(o.id));
  const panel = $('#my-cards-panel');
  if (!panel) return;
  panel.hidden = !mine.length;
  $('#my-cards').innerHTML = mine.map(o => `<button class="my-card" type="button" data-id="${escapeHtml(o.id)}">${decorationSvg(o.type)}<span>${escapeHtml(decorationName(o.type))}</span>${icon('arrow')}</button>`).join('');
  $('#my-cards').querySelectorAll('button').forEach(button => button.addEventListener('click', () => openOrnament(tree.ornaments.find(o => o.id === button.dataset.id))));
  if (mine.length) $('#start-card span').textContent = 'Write another card';
}

// ---------- Writing a card (friend) ----------

const draft = { cardStyle: 'classic', message: '', from: '', photo: null };
let cardCamera;

function showStep(step) {
  $('#step-write').hidden = step !== 'write';
  $('#step-photo').hidden = step !== 'photo';
  $('#wizard-title').textContent = step === 'write' ? 'Write your card' : 'Add a festive photo';
  document.querySelectorAll('.steps-dots i').forEach((dot, i) => dot.classList.toggle('on', i <= (step === 'write' ? 0 : 1)));
  if (step !== 'photo') cardCamera?.stop();
}

function setupWizard() {
  const styles = $('#styles');
  styles.innerHTML = CARD_STYLES.map(s => `<button class="style-chip" type="button" role="radio" aria-checked="${s.id === draft.cardStyle}" data-style="${s.id}"><i style="background:${s.swatch}"></i>${s.name}</button>`).join('');
  styles.addEventListener('click', event => {
    const chip = event.target.closest('[data-style]');
    if (!chip) return;
    draft.cardStyle = chip.dataset.style;
    styles.querySelectorAll('[data-style]').forEach(c => c.setAttribute('aria-checked', String(c === chip)));
    $('#draft-paper').className = `paper style-${draft.cardStyle}`;
  });
  $('#draft-dear').textContent = `Dear ${tree.ownerName},`;
  const message = $('#draft-message');
  const from = $('#draft-from');
  from.value = local.name || '';
  message.addEventListener('input', () => { $('#char-count').textContent = `${message.value.length} / 1200`; });
  $('#back-to-write').innerHTML = `${icon('back')} Back`;
  $('#photo-together-note').textContent = `${tree.ownerName} can pair it with their own photo, so it looks like you two were together.`;

  $('#to-photo').addEventListener('click', () => {
    const error = $('#write-error');
    error.textContent = '';
    if (!message.value.trim()) { error.textContent = 'Your card is empty. Write a little something first.'; message.focus(); return; }
    if (!from.value.trim()) { error.textContent = 'Sign your card so they know who it’s from.'; from.focus(); return; }
    draft.message = message.value.trim();
    draft.from = from.value.trim();
    local.name = draft.from;
    showStep('photo');
  });

  cardCamera = createCameraPanel({
    onChange: capture => {
      $('#use-photo').hidden = !capture;
      $('#skip-photo').hidden = Boolean(capture);
    },
  });
  $('#camera-slot').append(cardCamera.element);
  $('#back-to-write').addEventListener('click', () => showStep('write'));
  $('#skip-photo').addEventListener('click', () => { draft.photo = null; finishWizard(); });
  $('#use-photo').addEventListener('click', () => { draft.photo = cardCamera.capture; finishWizard(); });
  $('#wizard').addEventListener('close', () => cardCamera.stop());
}

let wizardReady = false;
function openWizard() {
  if (!wizardReady) { setupWizard(); wizardReady = true; }
  cardCamera.reset();
  $('#use-photo').hidden = true;
  $('#skip-photo').hidden = false;
  showStep('write');
  $('#wizard').showModal();
}

function finishWizard() {
  $('#wizard').close();
  startPlacing();
}

// ---------- Hanging a decoration (drag and drop) ----------

let pending = null; // { type, x, y, element }

function startPlacing() {
  const placing = $('#placing');
  placing.hidden = false;
  $('#placing-title').textContent = `Now hang it on ${possessive(tree.ownerName)} tree`;
  $('#confirm').hidden = true;
  const tray = $('#tray');
  tray.innerHTML = DECORATIONS.map(d => `<button class="tray-item" type="button" role="listitem" data-type="${d.type}" aria-label="${d.name}">${decorationSvg(d.type)}<span>${d.name}</span></button>`).join('');
  tray.querySelectorAll('.tray-item').forEach(item => makeDraggable(item, { fromTray: true }));
  stage.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function stopPlacing() {
  pending?.element.remove();
  pending = null;
  $('#placing').hidden = true;
}

$('#placing-cancel').addEventListener('click', () => {
  if (confirm('Throw away this card?')) stopPlacing();
});

function ornamentWidthPx() { return treeBox.getBoundingClientRect().width * 0.13; }

function toTree(clientX, clientY) {
  const rect = treeBox.getBoundingClientRect();
  return { x: (clientX - rect.left) / rect.width, y: (clientY - rect.top) / rect.height };
}

function setPending(type, x, y) {
  if (!pending) {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = 'ornament is-pending';
    element.setAttribute('aria-label', 'Your decoration. Drag to move it.');
    ornamentsEl.append(element);
    makeDraggable(element, { fromTray: false });
    pending = { element };
  }
  Object.assign(pending, { type, x, y });
  pending.element.innerHTML = decorationSvg(type);
  pending.element.style.left = `${x * 100}%`;
  pending.element.style.top = `${y * 100}%`;
  $('#tray').querySelectorAll('.tray-item').forEach(item => item.classList.toggle('chosen', item.dataset.type === type));
  $('#confirm').hidden = false;
  $('#placing-help').textContent = `Your ${decorationName(type).toLowerCase()} is on the tree. Drag it to move it, or pick a different one.`;
}

function freeSpot() {
  // A spot on the branches, as far as possible from existing decorations.
  let best = { x: 0.5, y: 0.55, score: -1 };
  for (let i = 0; i < 160; i++) {
    const x = 0.2 + Math.random() * 0.6;
    const y = 0.2 + Math.random() * 0.6;
    if (!onBranches(x, y)) continue;
    const score = Math.min(1, ...tree.ornaments.map(o => Math.hypot(o.x - x, (o.y - y) * 1.2)));
    if (score > best.score) best = { x, y, score };
  }
  return best;
}

function makeDraggable(source, { fromTray }) {
  source.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    event.preventDefault();
    const type = fromTray ? source.dataset.type : pending.type;
    const startX = event.clientX;
    const startY = event.clientY;
    const touch = event.pointerType !== 'mouse';
    let ghost;
    let moved = false;
    source.setPointerCapture(event.pointerId);

    // On touch, lift the decoration above the finger so you can see where it goes.
    const hangPoint = e => {
      const width = ornamentWidthPx();
      return { x: e.clientX, y: e.clientY - (touch ? width * 1.25 + 24 : width * 0.35) };
    };

    const move = e => {
      if (!moved && Math.hypot(e.clientX - startX, e.clientY - startY) < 6) return;
      if (!moved) {
        moved = true;
        const width = ornamentWidthPx();
        ghost = document.createElement('div');
        ghost.className = 'drag-ghost';
        ghost.style.width = `${width}px`;
        ghost.style.height = `${width * 1.25}px`;
        ghost.innerHTML = decorationSvg(type);
        document.body.append(ghost);
        if (!fromTray) pending.element.style.visibility = 'hidden';
      }
      const p = hangPoint(e);
      ghost.style.left = `${p.x}px`;
      ghost.style.top = `${p.y}px`;
      const t = toTree(p.x, p.y);
      stage.classList.toggle('drop-ok', Boolean(nearestOnBranches(t.x, t.y)));
    };

    const end = e => {
      source.removeEventListener('pointermove', move);
      source.removeEventListener('pointerup', end);
      source.removeEventListener('pointercancel', end);
      stage.classList.remove('drop-ok');
      if (!moved) {
        // A tap: drop the decoration somewhere sensible, ready to be adjusted.
        if (fromTray) {
          const spot = pending ? { x: pending.x, y: pending.y } : freeSpot();
          setPending(type, spot.x, spot.y);
        }
        return;
      }
      const p = hangPoint(e);
      const t = toTree(p.x, p.y);
      const spot = e.type === 'pointerup' ? nearestOnBranches(t.x, t.y) : null;
      if (spot) {
        ghost.remove();
        setPending(type, spot.x, spot.y);
        if (!fromTray) pending.element.style.visibility = '';
      } else {
        if (e.type === 'pointerup') toast('Hang it on the branches!');
        const rect = (fromTray ? source : pending.element).getBoundingClientRect();
        ghost.classList.add('returning');
        ghost.style.left = `${rect.left + rect.width / 2}px`;
        ghost.style.top = `${rect.top}px`;
        setTimeout(() => {
          ghost.remove();
          if (!fromTray) pending.element.style.visibility = '';
        }, 260);
      }
    };

    source.addEventListener('pointermove', move);
    source.addEventListener('pointerup', end);
    source.addEventListener('pointercancel', end);
  });

  // Keyboard: Enter/Space on a tray item places it; arrow keys nudge the pending one.
  source.addEventListener('keydown', event => {
    if (fromTray && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      const spot = pending ? { x: pending.x, y: pending.y } : freeSpot();
      setPending(source.dataset.type, spot.x, spot.y);
      return;
    }
    if (!fromTray && event.key.startsWith('Arrow')) {
      event.preventDefault();
      const step = 0.02;
      const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0;
      const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0;
      const spot = nearestOnBranches(pending.x + dx, pending.y + dy);
      if (spot) setPending(pending.type, spot.x, spot.y);
    }
  });
}

$('#hang-button').addEventListener('click', async () => {
  if (!pending) return;
  const button = $('#hang-button');
  button.disabled = true;
  button.textContent = 'Hanging…';
  try {
    const body = {
      from: draft.from,
      message: draft.message,
      cardStyle: draft.cardStyle,
      type: pending.type,
      x: Number(pending.x.toFixed(4)),
      y: Number(pending.y.toFixed(4)),
      ...(draft.photo ? { photo: draft.photo.photo, cutout: draft.photo.cutout, face: draft.photo.face } : {}),
    };
    const { ornament, authorKey } = await api(`/trees/${encodeURIComponent(tree.id)}/ornaments`, { method: 'POST', body });
    local.rememberCard(tree.id, ornament.id, authorKey, tree.ownerName);
    stopPlacing();
    addOrnament(ornament);
    renderMyCards();
    $('#draft-message').value = '';
    $('#char-count').textContent = '0 / 1200';
    draft.photo = null;
    toast(`Your card is on ${possessive(tree.ownerName)} tree!`, { art: decorationSvg(ornament.type) });
  } catch (error) {
    toast(error.message, { error: true });
  } finally {
    button.disabled = false;
    button.textContent = 'Hang it on the tree';
  }
});

// ---------- Opening a card ----------

async function openOrnament(o) {
  if (!o) return;
  const authorKey = local.authorKey(o.id);
  if (!tree.isOwner && !authorKey) {
    toast(`A ${decorationName(o.type).toLowerCase()} from ${o.from}. Only ${tree.ownerName} can open it.`, { art: decorationSvg(o.type) });
    return;
  }
  let card;
  try {
    card = await api(`/trees/${encodeURIComponent(tree.id)}/ornaments/${encodeURIComponent(o.id)}`, { ownerKey, authorKey });
  } catch (error) {
    toast(error.message, { error: true });
    return;
  }
  showCard(card);
  if (tree.isOwner) {
    markOpened(o.id);
    ornamentsEl.querySelector(`[data-id="${CSS.escape(o.id)}"]`)?.classList.remove('is-unread');
    updateCount();
  }
}

function showCard(card, { opened = false, tab = 'theirs' } = {}) {
  const dialog = $('#card-dialog');
  const holder = $('#open-card');
  const owner = escapeHtml(tree.ownerName);
  const from = escapeHtml(card.from);
  const viewerIsOwner = tree.isOwner;
  holder.className = 'open-card';
  holder.innerHTML = `
    <button class="close-btn card-close" type="button" aria-label="Close card">${icon('x')}</button>
    <div class="paper style-${escapeHtml(card.cardStyle)}">
      <button class="card-cover" type="button" id="card-cover">
        ${decorationSvg(card.type)}
        <p class="to">To ${owner}</p>
        <p class="from">with love from ${from}</p>
        <span class="tap">${viewerIsOwner ? 'Tap to open' : 'Your card · tap to open'}</span>
      </button>
      <div class="card-photo" id="card-photo"></div>
      <div class="card-text">
        <p class="dear hand">Dear ${owner},</p>
        <p class="msg hand">${escapeHtml(card.message)}</p>
        <p class="sign hand">Love, ${from}</p>
      </div>
    </div>
    <div class="card-toolbar">
      <div class="group" id="card-actions-left"></div>
      <div class="group" id="card-actions-right"></div>
    </div>`;

  holder.querySelector('.card-close').addEventListener('click', () => dialog.close());
  const cover = $('#card-cover');
  cover.addEventListener('click', () => holder.classList.add('opened'));

  const photoArea = $('#card-photo');
  const right = $('#card-actions-right');
  const left = $('#card-actions-left');
  const caption = `${tree.ownerName} & ${card.from}`;

  const showTheirPhoto = () => {
    photoArea.querySelector('.photo-view')?.remove();
    photoArea.insertAdjacentHTML('beforeend', `<figure class="polaroid photo-view"><img src="${escapeHtml(card.photo.photo)}" alt="${from} in a Santa hat"><figcaption class="hand">${from}</figcaption></figure>`);
    left.innerHTML = '';
  };

  let togetherUrl;
  const showTogether = async () => {
    photoArea.querySelector('.photo-view')?.remove();
    left.innerHTML = '';
    if (!tree.ownerPhoto) {
      photoArea.insertAdjacentHTML('beforeend', `<div class="together-cta photo-view"><p>Take a photo of yourself in a Santa hat and we’ll put you two in one picture.</p><button class="btn btn-primary btn-small" type="button" id="together-selfie">${icon('camera')} Take my photo</button></div>`);
      $('#together-selfie').addEventListener('click', async () => {
        dialog.close();
        await openSelfieDialog();
        if (tree.ownerPhoto) showCard(card, { opened: true, tab: 'together' });
      });
      return;
    }
    photoArea.insertAdjacentHTML('beforeend', `<figure class="polaroid wide photo-view"><img alt="${owner} and ${from} together"><figcaption class="hand">Making your picture…</figcaption></figure>`);
    try {
      togetherUrl ||= (await makeTogetherPicture(tree.ownerPhoto, card.photo, caption)).toDataURL('image/jpeg', 0.9);
      const figure = photoArea.querySelector('.photo-view');
      if (!figure) return;
      figure.querySelector('img').src = togetherUrl;
      figure.querySelector('figcaption').textContent = 'Together for Christmas';
      const fileName = `${caption.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.jpg`;
      left.innerHTML = `<a class="btn btn-cream btn-small" href="${togetherUrl}" download="${escapeHtml(fileName)}">${icon('download')} Save picture</a>`;
    } catch (error) {
      photoArea.querySelector('.photo-view figcaption').textContent = 'Couldn’t make the picture.';
      console.error(error);
    }
  };

  function selectTab(which) {
    photoArea.querySelectorAll('[role="tab"]').forEach(tab => tab.setAttribute('aria-selected', String(tab.dataset.tab === which)));
    if (which === 'together') showTogether(); else showTheirPhoto();
  }

  if (card.photo) {
    if (viewerIsOwner) {
      photoArea.innerHTML = `<div class="photo-tabs" role="tablist" aria-label="Photo">
        <button type="button" role="tab" data-tab="theirs" aria-selected="true">${icon('camera')} ${from}</button>
        <button type="button" role="tab" data-tab="together" aria-selected="false">${icon('people')} Together</button>
      </div>`;
      photoArea.querySelectorAll('[role="tab"]').forEach(tab => tab.addEventListener('click', () => selectTab(tab.dataset.tab)));
    }
    if (viewerIsOwner && tab === 'together') selectTab('together'); else showTheirPhoto();
  } else {
    photoArea.innerHTML = `<div class="no-photo">${decorationSvg(card.type)}</div>`;
  }

  if (viewerIsOwner) {
    right.innerHTML = `<button class="btn btn-quiet btn-small" type="button" id="take-down">${icon('trash')} Take down</button>`;
    $('#take-down').addEventListener('click', async () => {
      if (!confirm(`Take ${card.from}’s decoration off your tree? The card will be deleted.`)) return;
      try {
        await api(`/trees/${encodeURIComponent(tree.id)}/ornaments/${encodeURIComponent(card.id)}`, { method: 'DELETE', ownerKey });
        tree.ornaments = tree.ornaments.filter(o => o.id !== card.id);
        ornamentsEl.querySelector(`[data-id="${CSS.escape(card.id)}"]`)?.remove();
        updateCount();
        dialog.close();
      } catch (error) {
        toast(error.message, { error: true });
      }
    });
  }

  if (opened) holder.classList.add('opened');
  if (!dialog.open) dialog.showModal();
  (opened ? holder.querySelector('.card-close') : cover).focus();
}

$('#card-dialog').addEventListener('click', event => {
  if (event.target === event.currentTarget) event.currentTarget.close();
});

init();
