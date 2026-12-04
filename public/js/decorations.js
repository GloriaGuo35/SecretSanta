// Artwork for the tree and the decorations friends can hang on it.
// Every decoration is drawn in a 64 × 80 box whose hanging point is (32, 0),
// so a stored ornament position (x, y) is where its string touches the branch.

const string = (to = 14) => `<path d="M32 1V${to}" stroke="#d9bf87" stroke-width="1.6" fill="none"/><circle cx="32" cy="3" r="2.6" fill="none" stroke="#d9bf87" stroke-width="1.4"/>`;

const ART = {
  bauble: `${string(14)}
    <rect x="26" y="13" width="12" height="8" rx="2" fill="#d9bf87"/><rect x="26" y="17" width="12" height="2" fill="#b39661"/>
    <circle cx="32" cy="45" r="23" fill="#d7343a"/>
    <path d="M9.6 40h44.8a23 23 0 0 1 .6 5H9a23 23 0 0 1 .6-5Z" fill="#f2c96d"/>
    <path d="M10.5 52h43a23 23 0 0 1-1.4 4H11.9a23 23 0 0 1-1.4-4Z" fill="#f6f0df" opacity=".85"/>
    <path d="M32 22a23 23 0 0 1 23 23 23 23 0 0 1-5 14A23 23 0 0 0 32 22Z" fill="#00000026"/>
    <ellipse cx="23" cy="32" rx="6" ry="4" transform="rotate(-35 23 32)" fill="#ffffff66"/>`,

  gingerbread: `${string(13)}
    <path d="M32 12a11 11 0 0 1 7.6 19l11.2 3.8a5 5 0 0 1-3 9.5L41 42.5l6.8 20.6a5.2 5.2 0 0 1-9.8 3.4L32 54l-6 12.5a5.2 5.2 0 0 1-9.8-3.4L23 42.5l-6.8 1.8a5 5 0 0 1-3-9.5L24.4 31A11 11 0 0 1 32 12Z" fill="#b8693a"/>
    <path d="M32 12a11 11 0 0 1 7.6 19l11.2 3.8a5 5 0 0 1 1.4 8.3c-1-2-3.6-3-6.2-2.3L41 42.5l6.8 20.6a5.2 5.2 0 0 1-1.6 5.6L35 45Z" fill="#00000022"/>
    <circle cx="28" cy="21" r="1.7" fill="#2b1a12"/><circle cx="36" cy="21" r="1.7" fill="#2b1a12"/>
    <path d="M28 26q4 3.4 8 0" stroke="#fff4e4" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <circle cx="32" cy="37" r="2" fill="#e34b4b"/><circle cx="32" cy="45" r="2" fill="#57a36a"/>
    <path d="M15.5 37.5q2 1.5 0 3M48.5 37.5q-2 1.5 0 3M20.5 61q2 1.6 4 0M39.5 61q2 1.6 4 0" stroke="#fff4e4" stroke-width="1.5" fill="none" stroke-linecap="round"/>`,

  candycane: `${string(17)}
    <path d="M40 74V33a9 9 0 0 0-18 0v3" stroke="#f6f0df" stroke-width="9" fill="none" stroke-linecap="round"/>
    <path d="M40 74V33a9 9 0 0 0-18 0v3" stroke="#d7343a" stroke-width="9" fill="none" stroke-linecap="round" stroke-dasharray="5 5"/>
    <path d="M43 72V34" stroke="#00000022" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M37.6 70V34" stroke="#ffffff55" stroke-width="1.5" fill="none" stroke-linecap="round"/>`,

  star: `${string(17)}
    <path d="m32 17 6.8 14.8 16.2 1.9-12 11.1 3.2 16L32 52.6l-14.2 8.2 3.2-16-12-11.1 16.2-1.9Z" fill="#f2c96d" stroke="#c99a3f" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M32 17v35.6l14.2 8.2-3.2-16 12-11.1-16.2-1.9Z" fill="#00000018"/>
    <circle cx="27" cy="33" r="2.4" fill="#fff8e1"/>`,

  bell: `${string(14)}
    <path d="M32 18c-10.5 0-15 8.5-15 19 0 9-2.5 13.5-6 17v3h42v-3c-3.5-3.5-6-8-6-17 0-10.5-4.5-19-15-19Z" fill="#e7b75a"/>
    <path d="M32 18c10.5 0 15 8.5 15 19 0 9 2.5 13.5 6 17v3H40c3-6 3-13 2-21-1-9-4-15-10-18Z" fill="#00000020"/>
    <rect x="10" y="55" width="44" height="5" rx="2.5" fill="#c99a3f"/>
    <circle cx="32" cy="64" r="5" fill="#c99a3f"/>
    <path d="M32 18c-6-6-14-5-14 0s8 4 14 0Zm0 0c6-6 14-5 14 0s-8 4-14 0Z" fill="#d7343a"/>
    <path d="m30 20-5 9m9-9 5 9" stroke="#d7343a" stroke-width="3" stroke-linecap="round"/>
    <path d="M24 30q-2 8-3 16" stroke="#fff6dc88" stroke-width="2.5" fill="none" stroke-linecap="round"/>`,

  stocking: `${string(14)}
    <path d="M23 24h22v24l-1 3c-2 8-8 16-20 18a9 9 0 0 1-9-6c-2-6 3-10 8-13Z" fill="#d7343a"/>
    <path d="M45 24v24l-1 3c-2 8-8 16-20 18a9 9 0 0 1-6-2c12-3 17-10 19-17l1-26Z" fill="#00000024"/>
    <rect x="20" y="13" width="28" height="12" rx="4" fill="#f6f0df"/>
    <path d="M14.6 61a9 9 0 0 0 9.4 8c3 0 5-1 7-2-6-1-11-4-12-10a9 9 0 0 0-4.4 4Z" fill="#f6f0df"/>
    <path d="m28 37 2.5 5 5-1-3 4.5 2.5 4.5-5-1-2.5 4.5-1-5-5-1.5 4.5-2Z" fill="#f2c96d"/>`,

  present: `${string(18)}
    <rect x="13" y="30" width="38" height="38" rx="3" fill="#3f8a63"/>
    <path d="M38 30h13v38H38Z" fill="#00000022"/>
    <rect x="28" y="30" width="8" height="38" fill="#f2c96d"/>
    <rect x="11" y="26" width="42" height="9" rx="2" fill="#4d9b72"/>
    <rect x="28" y="26" width="8" height="9" fill="#e7b75a"/>
    <path d="M32 26c-4-8-14-9-13-3 1 4 8 4 13 3Zm0 0c4-8 14-9 13-3-1 4-8 4-13 3Z" fill="#f2c96d" stroke="#c99a3f" stroke-width="1.2"/>`,

  snowflake: `${string(18)}
    <g transform="translate(32 45)" stroke="#e8f4ff" stroke-width="3.2" stroke-linecap="round" fill="none">
      <path d="M0 0V-25M0-15l-7-6M0-15l7-6M0-6l-5-4M0-6l5-4"/>
      <path d="M0 0V-25M0-15l-7-6M0-15l7-6M0-6l-5-4M0-6l5-4" transform="rotate(60)"/>
      <path d="M0 0V-25M0-15l-7-6M0-15l7-6M0-6l-5-4M0-6l5-4" transform="rotate(120)"/>
      <path d="M0 0V-25M0-15l-7-6M0-15l7-6M0-6l-5-4M0-6l5-4" transform="rotate(180)"/>
      <path d="M0 0V-25M0-15l-7-6M0-15l7-6M0-6l-5-4M0-6l5-4" transform="rotate(240)"/>
      <path d="M0 0V-25M0-15l-7-6M0-15l7-6M0-6l-5-4M0-6l5-4" transform="rotate(300)"/>
    </g>
    <circle cx="32" cy="45" r="4" fill="#bfe0ff"/>`,

  holly: `${string(26)}
    <path d="M30 34c-6-4-10-1-15-4 1 3-2 5 0 8-3 1-3 4-1 6-2 2-1 5 2 6 1 3 4 3 6 2 4 1 7-1 9-4 1-5 0-10-1-14Z" fill="#3f8a63"/>
    <path d="M34 34c6-4 10-1 15-4-1 3 2 5 0 8 3 1 3 4 1 6 2 2 1 5-2 6-1 3-4 3-6 2-4 1-7-1-9-4-1-5 0-10 1-14Z" fill="#2f6f4f"/>
    <path d="M30 35 19 47M34 35l11 12" stroke="#ffffff33" stroke-width="1.3"/>
    <circle cx="27" cy="30" r="5" fill="#d7343a"/><circle cx="37" cy="30" r="5" fill="#c32a33"/><circle cx="32" cy="38" r="5" fill="#e04449"/>
    <circle cx="25.5" cy="28.5" r="1.4" fill="#ffffff99"/><circle cx="30.5" cy="36.5" r="1.4" fill="#ffffff99"/>`,
};

export const DECORATIONS = [
  { type: 'bauble', name: 'Glass bauble' },
  { type: 'gingerbread', name: 'Gingerbread man' },
  { type: 'candycane', name: 'Candy cane' },
  { type: 'star', name: 'Gold star' },
  { type: 'bell', name: 'Jingle bell' },
  { type: 'stocking', name: 'Stocking' },
  { type: 'present', name: 'Little present' },
  { type: 'snowflake', name: 'Snowflake' },
  { type: 'holly', name: 'Holly sprig' },
];

export const decorationName = type => DECORATIONS.find(d => d.type === type)?.name ?? 'Decoration';

export function decorationSvg(type) {
  return `<svg viewBox="0 0 64 80" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">${ART[type] ?? ART.bauble}</svg>`;
}

// ---------- The tree ----------

export const TREE_VIEWBOX = { width: 400, height: 480 };

// Each tier is a triangle (apex y, base y, half width) with a scalloped hem.
const TIERS = [
  { apex: 196, base: 404, half: 172 },
  { apex: 142, base: 320, half: 140 },
  { apex: 92, base: 238, half: 106 },
  { apex: 46, base: 160, half: 72 },
];

function tierPath({ apex, base, half }) {
  const cx = 200;
  const bumps = Math.round(half / 22);
  const step = (half * 2) / bumps;
  let d = `M${cx} ${apex} Q${cx + half * 0.35} ${apex + (base - apex) * 0.45} ${cx + half} ${base}`;
  for (let i = 0; i < bumps; i++) {
    const x1 = cx + half - step * (i + 1);
    d += ` Q${x1 + step / 2} ${base + 12} ${x1} ${base - 2}`;
  }
  d += ` Q${cx - half * 0.35} ${apex + (base - apex) * 0.45} ${cx} ${apex}Z`;
  return d;
}

function garland(tier, t, seed) {
  // A drooping string of lights across a tier, from left edge to right edge at height fraction t.
  const y = tier.apex + (tier.base - tier.apex) * t;
  const half = tier.half * t * 0.94;
  const x0 = 200 - half, x1 = 200 + half;
  const sag = 16 + half * 0.08;
  const lights = [];
  const count = Math.max(4, Math.round(half / 15));
  const colors = ['#ffd27a', '#ff8a7a', '#fff4de', '#9fe0b0', '#ffd27a', '#8fc8ff'];
  for (let i = 1; i < count; i++) {
    const u = i / count;
    const x = (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * 200 + u * u * x1;
    const ly = (1 - u) * (1 - u) * y + 2 * (1 - u) * u * (y + sag * 2) + u * u * y;
    lights.push(`<circle class="tree-light" style="--delay:${((i * 0.37 + seed) % 2.4).toFixed(2)}s" cx="${x.toFixed(1)}" cy="${(ly + 2).toFixed(1)}" r="4.2" fill="${colors[(i + seed) % colors.length]}"/>`);
  }
  return `<path d="M${x0} ${y}Q200 ${y + sag * 2} ${x1} ${y}" stroke="#d9bf8766" stroke-width="1.4" fill="none"/>${lights.join('')}`;
}

export function treeSvg() {
  const tiers = TIERS.map((tier, i) => `
    <path d="${tierPath(tier)}" fill="${['#1f523c', '#24593f', '#296246', '#2e6a4b'][i]}"/>
    <path d="M200 ${tier.apex} Q${200 + tier.half * 0.35} ${tier.apex + (tier.base - tier.apex) * 0.45} ${200 + tier.half} ${tier.base} L200 ${tier.base + 6}Z" fill="#00000026"/>
    <path d="M200 ${tier.apex + 8} Q${200 - tier.half * 0.3} ${tier.apex + (tier.base - tier.apex) * 0.5} ${200 - tier.half * 0.86} ${tier.base - 6}" stroke="#ffffff14" stroke-width="5" fill="none" stroke-linecap="round"/>`).join('');
  const garlands = [garland(TIERS[0], 0.62, 1), garland(TIERS[1], 0.6, 3), garland(TIERS[2], 0.62, 2), garland(TIERS[3], 0.7, 5)].join('');
  return `<svg class="tree-art" viewBox="0 0 400 480" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <ellipse cx="200" cy="462" rx="150" ry="13" fill="#00000040"/>
    <rect x="182" y="392" width="36" height="46" fill="#6b4630"/><rect x="200" y="392" width="18" height="46" fill="#00000026"/>
    <path d="M142 428h116l-11 44h-94Z" fill="#b9473b"/><path d="M200 428h58l-11 44h-47Z" fill="#00000022"/>
    <rect x="136" y="424" width="128" height="14" rx="3" fill="#d9bf87"/>
    ${tiers}
    ${garlands}
    <g class="tree-star">
      <circle cx="200" cy="44" r="34" fill="#f2c96d" opacity=".16"/>
      <path d="m200 18 7.9 16.1 17.8 2.6-12.9 12.5 3 17.7L200 58.6l-15.8 8.3 3-17.7-12.9-12.5 17.8-2.6Z" fill="#f2c96d" stroke="#c99a3f" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M200 18v40.6l15.8 8.3-3-17.7 12.9-12.5-17.8-2.6Z" fill="#00000018"/>
    </g>
  </svg>`;
}

/** Is a point (normalized to the tree box, 0..1) on the branches? */
export function onBranches(nx, ny) {
  const x = nx * TREE_VIEWBOX.width;
  const y = ny * TREE_VIEWBOX.height;
  return TIERS.some(({ apex, base, half }) => {
    if (y < apex + 14 || y > base - 4) return false;
    const t = (y - apex) / (base - apex);
    return Math.abs(x - 200) <= half * t * 0.9;
  });
}

/** Nearest point on the branches, for decorations dropped just off the edge. */
export function nearestOnBranches(nx, ny) {
  if (onBranches(nx, ny)) return { x: nx, y: ny };
  let best = null;
  for (let gy = 0.12; gy <= 0.85; gy += 0.01) {
    for (let gx = 0.05; gx <= 0.95; gx += 0.01) {
      if (!onBranches(gx, gy)) continue;
      const d = (gx - nx) ** 2 + (gy - ny) ** 2;
      if (!best || d < best.d) best = { x: gx, y: gy, d };
    }
  }
  return best && best.d < 0.012 ? { x: best.x, y: best.y } : null;
}
