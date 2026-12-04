// Turns hand and face landmarks into gesture events.
//
// Hands arrive as 21 points in display pixels (already mirrored like a selfie):
// 0 wrist, 1-4 thumb (4 = tip), 5-8 index, 9-12 middle, 13-16 ring, 17-20 pinky.
// Distances are measured in "hand units" (wrist to middle knuckle) so the
// thresholds work whether you stand close to the camera or far away.

const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// `steady`: the most a hand may move (hand lengths per second) while holding the pose.
export const HOLDS = {
  heart: { ms: 550, cooldown: 2200, steady: 2.2 },
  tree: { ms: 700, cooldown: 6000, steady: 2.2 },
  palms: { ms: 650, cooldown: 2200, steady: 2.2 },
  frame: { ms: 1000, cooldown: 2500, steady: 4, ring: 'hold for the photo booth' },
  thumbs: { ms: 400, cooldown: 1800 },
  peace: { ms: 1000, cooldown: 2500, ring: 'hold to take a photo' },
};

// Hand tracking blinks out now and then; a pose survives a gap this long.
const GRACE_MS = 350;

// An "L": index finger out, thumb sticking out to the side, other fingers folded.
// Measured loosely, so it works with relaxed fingers and at any angle.
export function isL(p, h) {
  const reach = i => gap(p[0], p[i]);
  const index = reach(8);
  const short = i => reach(i) < index * 0.8;
  const folded = short(12) && (short(16) || short(20));
  const indexStraight = gap(p[5], p[8]) / h.unit > 0.5;
  const thumb = { x: p[4].x - p[2].x, y: p[4].y - p[2].y };
  const finger = { x: p[8].x - p[5].x, y: p[8].y - p[5].y };
  const cos = (thumb.x * finger.x + thumb.y * finger.y) / ((Math.hypot(thumb.x, thumb.y) * Math.hypot(finger.x, finger.y)) || 1);
  const thumbOut = cos < 0.6 && gap(p[4], p[5]) / h.unit > 0.35;
  return index > gap(p[0], p[6]) * 1.1 && indexStraight && folded && thumbOut;
}

export function describeHand(p) {
  const unit = gap(p[0], p[9]) || 1;
  const wrist = p[0];
  const extended = (tip, joint) => gap(wrist, p[tip]) > gap(wrist, p[joint]) * 1.2;
  const curled = (tip, joint) => gap(wrist, p[tip]) < gap(wrist, p[joint]) * 1.02;
  const h = {
    unit,
    up: { index: extended(8, 6), middle: extended(12, 10), ring: extended(16, 14), pinky: extended(20, 18) },
    down: { index: curled(8, 6), middle: curled(12, 10), ring: curled(16, 14), pinky: curled(20, 18) },
  };
  h.open = h.up.index && h.up.middle && h.up.ring && h.up.pinky;
  h.fist = Object.values(h.down).filter(Boolean).length >= 3;
  h.fingersUp = p[12].y < p[0].y - 0.8 * unit;
  return h;
}

/** Which poses are visible in this frame. */
export function findPoses(hands) {
  const found = {};
  for (const { p, h } of hands) {
    if (h.up.index && h.up.middle && h.down.ring && h.down.pinky && gap(p[8], p[12]) / h.unit > 0.3 && p[8].y < p[0].y) {
      found.peace = { x: (p[8].x + p[12].x) / 2, y: (p[8].y + p[12].y) / 2 };
    }
    const allCurled = h.down.index && h.down.middle && h.down.ring && h.down.pinky;
    if (allCurled && gap(p[4], p[5]) / h.unit > 0.4 && p[4].y < p[3].y && p[3].y < p[2].y && p[4].y < p[5].y - 0.3 * h.unit) {
      found.thumbs = { x: p[4].x, y: p[4].y };
    }
  }
  if (hands.length === 2) {
    const [a, b] = hands;
    const unit = (a.h.unit + b.h.unit) / 2;
    const indexGap = gap(a.p[8], b.p[8]) / unit;
    const thumbGap = gap(a.p[4], b.p[4]) / unit;
    const indexY = (a.p[8].y + b.p[8].y) / 2;
    const thumbY = (a.p[4].y + b.p[4].y) / 2;
    // Heart: index tips meet on top, thumb tips meet below.
    if (indexGap < 0.38 && thumbGap < 0.38 && indexY < thumbY - 0.4 * unit) {
      found.heart = { x: (a.p[8].x + b.p[8].x + a.p[4].x + b.p[4].x) / 4, y: (indexY + thumbY) / 2 };
    }
    // Roof: index tips meet on top, thumbs spread wide.
    if (indexGap < 0.38 && thumbGap > 1.5 && indexY < thumbY - 0.6 * unit) {
      found.tree = { x: (a.p[8].x + b.p[8].x) / 2, y: indexY };
    }
    // Palms out: two open hands, fingers up, side by side and apart.
    if (!found.heart && !found.tree && a.h.open && b.h.open && a.h.fingersUp && b.h.fingersUp
      && gap(a.p[0], b.p[0]) / unit > 2.3 && Math.abs(a.p[0].y - b.p[0].y) / unit < 1.2) {
      found.palms = { x: (a.p[9].x + b.p[9].x) / 2, y: (a.p[9].y + b.p[9].y) / 2 };
    }
    // Frame: both hands make an L.
    if (isL(a.p, a.h) && isL(b.p, b.h)) found.frame = { x: (a.p[5].x + b.p[5].x) / 2, y: (a.p[5].y + b.p[5].y) / 2 };
  }
  return found;
}

export class GestureEngine {
  constructor() {
    this.holds = {};
    this.cooling = {};
    this.wrists = {};
    this.shakes = {};
    this.kiss = { since: 0, until: 0 };
    this.raise = { since: 0, until: 0 };
    this.suppressed = new Set();
  }

  suppress(types = []) {
    this.suppressed = new Set(types);
    for (const type of types) delete this.holds[type];
  }

  /**
   * @param {{key: string, p: {x:number,y:number}[]}[]} rawHands display-pixel landmarks
   * @param {{box: {x,y,w,h}, mouth: {x,y}, pucker: number, funnel: number}[]} faces largest first
   */
  update(rawHands, faces, now) {
    const hands = rawHands.map(hand => ({ ...hand, h: describeHand(hand.p) }));
    const events = [];
    const holding = [];

    // How fast the hands are moving (only counted when the tracker has new positions).
    let speed = 0;
    for (const { key, p, h } of hands) {
      const before = this.wrists[key];
      const moved = !before || before.x !== p[0].x || before.y !== p[0].y;
      if (before && moved && now > before.t) speed = Math.max(speed, gap(p[0], before) / h.unit / ((now - before.t) / 1000));
      if (moved) this.wrists[key] = { x: p[0].x, y: p[0].y, t: now };
    }
    this.speed = this.speed == null ? speed : this.speed * 0.6 + speed * 0.4;

    const poses = findPoses(hands);
    for (const [type, spec] of Object.entries(HOLDS)) {
      const pose = poses[type];
      if (!pose || this.suppressed.has(type) || (spec.steady && this.speed > spec.steady)) {
        if (this.holds[type] && now - this.holds[type].seen > GRACE_MS) delete this.holds[type];
        continue;
      }
      const hold = (this.holds[type] ??= { since: now, fired: false });
      hold.seen = now;
      if (hold.fired || now < (this.cooling[type] ?? 0)) continue;
      const progress = Math.min(1, (now - hold.since) / spec.ms);
      if (progress >= 1) {
        hold.fired = true;
        this.cooling[type] = now + spec.cooldown;
        events.push({ type, x: pose.x, y: pose.y });
      } else if (spec.ring) {
        holding.push({ type, progress, x: pose.x, y: pose.y, label: spec.ring });
      }
    }

    const face = faces[0];
    // Puckered lips, held briefly: blow a kiss.
    if (face && face.pucker > 0.55 && face.funnel < 0.6 && !this.suppressed.has('kiss')) {
      this.kiss.since ||= now;
      if (now - this.kiss.since > 260 && now > this.kiss.until) {
        this.kiss.until = now + 2400;
        this.kiss.since = 0;
        // Fly toward a hand near the mouth, if there is one.
        let dir = { x: 0, y: 0 };
        const near = hands.map(hand => hand.p[9]).find(q => gap(q, face.mouth) < face.box.w * 1.2);
        if (near) {
          const d = gap(near, face.mouth) || 1;
          dir = { x: (near.x - face.mouth.x) / d, y: (near.y - face.mouth.y) / d };
        }
        events.push({ type: 'kiss', x: face.mouth.x, y: face.mouth.y, dir });
      }
    } else {
      this.kiss.since = 0;
    }

    // An open hand raised above your head: hang the mistletoe.
    const raised = face && !this.suppressed.has('mistletoe') && hands.some(({ p, h }) => h.open && p[0].y < face.box.y - face.box.h * 0.05 && p[12].y < face.box.y);
    if (raised) {
      this.raise.since ||= now;
      if (now - this.raise.since > 450 && now > this.raise.until) {
        this.raise.until = now + 4000;
        events.push({ type: 'mistletoe', x: face.box.x + face.box.w / 2, y: face.box.y });
      }
    } else {
      this.raise.since = 0;
    }

    // A fist shaken side to side: snow globe.
    for (const { key, p, h } of hands) {
      const track = (this.shakes[key] ??= { xs: [], until: 0 });
      if (!h.fist) { track.xs = []; continue; }
      track.xs.push({ x: p[0].x, t: now });
      track.xs = track.xs.filter(s => now - s.t < 900);
      const swing = h.unit * 0.35;
      let flips = 0, direction = 0, anchor = track.xs[0].x;
      for (const s of track.xs) {
        const moved = s.x - anchor;
        if (Math.abs(moved) > swing) {
          if (direction && Math.sign(moved) !== direction) flips++;
          direction = Math.sign(moved);
          anchor = s.x;
        }
      }
      if (flips >= 3 && now > track.until) {
        track.until = now + 3200;
        track.xs = [];
        events.push({ type: 'shake', x: p[0].x, y: p[0].y });
      }
    }

    return { events, holding, hands, poses: Object.keys(poses) };
  }
}
