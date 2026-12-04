// Small shared UI helpers: icon sprite, toasts and falling snow.

const ICONS = `
<symbol id="i-hat" viewBox="0 0 48 48"><path fill="#ed7963" stroke="none" d="M7 34C7 19 15 5 29 9c9 3 11 12 13 17-5-4-9-7-14-7l5 15Z"/><path fill="#c04e40" stroke="none" d="M24 14c-2 7-1 13 3 20h6l-5-15c5 0 9 3 14 7-5-7-10-12-18-12Z"/><rect fill="#f6f0df" stroke="none" x="4" y="31" width="32" height="11" rx="5"/><circle fill="#f6f0df" stroke="none" cx="41" cy="28" r="6"/></symbol>
<symbol id="i-sparkle" viewBox="0 0 24 24"><path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5Z"/></symbol>
<symbol id="i-camera" viewBox="0 0 24 24"><path d="M3 6h4l2-3h6l2 3h4a1 1 0 0 1 1 1v13H2V7a1 1 0 0 1 1-1Z"/><circle cx="12" cy="12.5" r="4"/></symbol>
<symbol id="i-copy" viewBox="0 0 24 24"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></symbol>
<symbol id="i-check" viewBox="0 0 24 24"><path d="m5 12 5 5 9-10"/></symbol>
<symbol id="i-share" viewBox="0 0 24 24"><path d="M12 3v13m-5-8 5-5 5 5M5 14v7h14v-7"/></symbol>
<symbol id="i-download" viewBox="0 0 24 24"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></symbol>
<symbol id="i-arrow" viewBox="0 0 24 24"><path d="M4 12h16m-6-6 6 6-6 6"/></symbol>
<symbol id="i-back" viewBox="0 0 24 24"><path d="M20 12H4m6-6-6 6 6 6"/></symbol>
<symbol id="i-x" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></symbol>
<symbol id="i-trash" viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3m-9 0 1 14h10l1-14"/></symbol>
<symbol id="i-lock" viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></symbol>
<symbol id="i-card" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></symbol>
<symbol id="i-hand" viewBox="0 0 24 24"><path d="M9 11V5a2 2 0 0 1 4 0v5m0-1a2 2 0 0 1 4 0v2m0 0a2 2 0 0 1 4 0v3a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3l-3-5a2 2 0 0 1 3-2l2 2"/></symbol>
<symbol id="i-people" viewBox="0 0 24 24"><circle cx="8" cy="8" r="3.5"/><circle cx="17" cy="9" r="3"/><path d="M2 20c0-3.5 2.7-6 6-6s6 2.5 6 6m1-5.5c3 0 6 2 6 5.5"/></symbol>
`;

export function installIcons() {
  if (document.getElementById('icon-sprite')) return;
  const holder = document.createElement('div');
  holder.innerHTML = `<svg id="icon-sprite" class="sprite" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">${ICONS}</svg>`;
  document.body.prepend(holder.firstElementChild);
}

export const icon = (name, extra = '') => `<svg class="icon ${extra}" aria-hidden="true"><use href="#i-${name}"/></svg>`;

let toastHost;
export function toast(message, { error = false, art = '', timeout = 4200 } = {}) {
  if (!toastHost) {
    toastHost = document.createElement('div');
    toastHost.className = 'toasts';
    toastHost.setAttribute('role', 'status');
    toastHost.setAttribute('aria-live', 'polite');
    document.body.append(toastHost);
  }
  const element = document.createElement('div');
  element.className = `toast${error ? ' error' : ''}`;
  element.innerHTML = art;
  element.append(document.createTextNode(message));
  toastHost.append(element);
  setTimeout(() => element.remove(), timeout);
}

export function letItSnow(container, flakes = 40) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const snow = document.createElement('div');
  snow.className = 'snow';
  snow.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < flakes; i++) {
    const flake = document.createElement('i');
    flake.style.left = `${Math.random() * 100}%`;
    flake.style.setProperty('--s', `${2 + Math.random() * 4}px`);
    flake.style.setProperty('--o', (0.3 + Math.random() * 0.6).toFixed(2));
    flake.style.setProperty('--d', `${7 + Math.random() * 9}s`);
    flake.style.setProperty('--delay', `${-Math.random() * 16}s`);
    flake.style.setProperty('--drift', `${-30 + Math.random() * 60}px`);
    snow.append(flake);
  }
  container.prepend(snow);
}

export const headerHtml = current => `
  <header class="site-header">
    <a class="wordmark" href="/"><svg aria-hidden="true"><use href="#i-hat"/></svg> santa<span>studio</span></a>
    <nav class="site-nav" aria-label="Main">
      <a href="/" ${current === 'home' ? 'aria-current="page"' : ''}>Trees</a>
      <a href="/studio" ${current === 'studio' ? 'aria-current="page"' : ''}>Hat camera</a>
    </nav>
  </header>`;
