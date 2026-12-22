// ===== Christmas + romantic background =====
// Two canvases: "static" is painted once per resize (moon, hills, cabin, tree, couple),
// "live" is redrawn every frame (snow, lights, sleigh, hearts).

// ---------- Settings ----------
const SCENE = {
  snow: 1,              // amount of snow (0.5 = half, 2 = double)
  heartFlakes: 0.1,     // share of snowflakes that are hearts (0 - 1)
  speed: 1,             // overall speed
  sleighEvery: 24,      // seconds between sleigh fly-bys
};

const COLORS = {
  lights: ['#ffd27a', '#ff6f91', '#fff1d6', '#ff4d5e'],
  hearts: ['#ff8fab', '#ff5c7f', '#ffc2d1'],
};

// Systems set to reduce motion get a calmer scene: half speed, less snow, no swaying lights
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const staticCanvas = document.getElementById('sceneStatic');
const liveCanvas = document.getElementById('sceneLive');
const sctx = staticCanvas.getContext('2d');
const ctx = liveCanvas.getContext('2d');

let W = 0, H = 0;
let tree, couple, cabin, moon;        // positions, set by layout()
let treeLights = [], stars = [], flakes = [], floaters = [];

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = list => list[Math.floor(Math.random() * list.length)];

// repeatable random numbers, so the scenery does not jump around on resize
function seeded(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

// ---------- Shapes ----------
function heartPath(c, x, y, r) {
  c.beginPath();
  c.moveTo(x, y - r * 0.35);
  c.bezierCurveTo(x - r * 0.25, y - r, x - r * 1.1, y - r * 0.85, x - r, y - r * 0.2);
  c.bezierCurveTo(x - r * 0.95, y + r * 0.35, x - r * 0.3, y + r * 0.65, x, y + r);
  c.bezierCurveTo(x + r * 0.3, y + r * 0.65, x + r * 0.95, y + r * 0.35, x + r, y - r * 0.2);
  c.bezierCurveTo(x + r * 1.1, y - r * 0.85, x + r * 0.25, y - r, x, y - r * 0.35);
  c.closePath();
}

// soft glows are drawn once and reused, much cheaper than shadowBlur every frame
const glowCache = {};
function glow(c, x, y, r, color, alpha) {
  if (!glowCache[color]) {
    const g = document.createElement('canvas');
    g.width = g.height = 64;
    const gc = g.getContext('2d');
    const grad = gc.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, color);
    grad.addColorStop(0.3, color + '66');
    grad.addColorStop(1, color + '00');
    gc.fillStyle = grad;
    gc.fillRect(0, 0, 64, 64);
    glowCache[color] = g;
  }
  c.globalAlpha = alpha;
  c.drawImage(glowCache[color], x - r, y - r, r * 2, r * 2);
  c.globalAlpha = 1;
}

// ---------- Hills ----------
const farHill = x => H * 0.735 - Math.sin(x / W * 5 + 0.6) * H * 0.022;
const midHill = x => H * 0.79 - Math.sin(x / W * 4.2 + 2.6) * H * 0.028;
const nearHill = x => H * 0.885 - Math.sin(x / W * 3.4 - 0.5) * H * 0.03;

function drawHill(c, fn, top, bottom) {
  const g = c.createLinearGradient(0, fn(W / 2) - H * 0.03, 0, H);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(0, H);
  for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, fn(x));
  c.lineTo(W + 8, H);
  c.fill();
}

// ---------- Layout ----------
function layout() {
  const box = staticCanvas.parentElement;
  W = box.clientWidth;
  H = box.clientHeight;
  if (!W || !H) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  for (const cv of [staticCanvas, liveCanvas]) {
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    cv.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const portrait = H > W;
  const treeH = Math.min(H * 0.5, W * (portrait ? 0.88 : 0.5));
  const tx = W * (portrait ? 0.71 : 0.76);
  tree = { x: tx, y: nearHill(tx) + treeH * 0.02, h: treeH, w: treeH * 0.62 };

  const cx = tx - tree.w * 0.74;
  couple = { x: cx, y: nearHill(cx) + treeH * 0.025, h: treeH * 0.29 };

  const bx = W * (portrait ? 0.115 : 0.2);
  cabin = { x: bx, y: midHill(bx) + H * 0.012, s: Math.min(H * 0.13, W * 0.165) };

  moon = { x: W * (portrait ? 0.27 : 0.34), y: H * (portrait ? 0.25 : 0.29), r: Math.min(W, H) * 0.085 };

  paintStatic();
  makeSnow();
}

// ---------- Static scenery ----------
function paintStatic() {
  const c = sctx;
  c.clearRect(0, 0, W, H);
  const rnd = seeded(20);

  stars = [];
  const starCount = Math.round(Math.min(130, W * H / 7000));
  for (let i = 0; i < starCount; i++) {
    stars.push({ x: rnd() * W, y: Math.pow(rnd(), 1.4) * H * 0.5, r: 0.5 + rnd() * 1.1, p: rnd() * TAU, v: 0.6 + rnd() * 1.6 });
  }

  // moon
  glow(c, moon.x, moon.y, moon.r * 4.2, '#ffd9c2', 0.55);
  const mg = c.createRadialGradient(moon.x - moon.r * 0.3, moon.y - moon.r * 0.3, 0, moon.x, moon.y, moon.r);
  mg.addColorStop(0, '#fffaf0');
  mg.addColorStop(1, '#ffdcc4');
  c.fillStyle = mg;
  c.beginPath();
  c.arc(moon.x, moon.y, moon.r, 0, TAU);
  c.fill();

  // hills, back to front, with pine woods between them
  drawHill(c, farHill, '#c9788c', '#a85a7c');
  drawWoods(c, rnd, farHill, Math.round(W / 26), H * 0.055, '#7c3d63');
  drawHill(c, midHill, '#e9b3b8', '#b9809f');
  drawWoods(c, rnd, midHill, Math.round(W / 46), H * 0.095, '#4b2850');
  drawCabin(c);
  drawHill(c, nearHill, '#fff0ec', '#d9a9bd');

  // warm pool of light on the snow under the tree
  c.save();
  c.translate(tree.x - tree.w * 0.1, tree.y);
  c.scale(1, 0.17);
  glow(c, 0, 0, tree.w * 1.35, '#ffcf87', 0.85);
  c.restore();

  drawTree(c);
  drawGifts(c);
  drawCouple(c);
}

function drawWoods(c, rnd, fn, count, size, color) {
  c.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const x = (i + rnd()) / count * W;
    const h = size * (0.6 + rnd() * 0.6);
    const skip = cabin && fn === midHill && Math.abs(x - cabin.x) < cabin.s * 0.95;
    if (skip) continue;
    const y = fn(x) + 3;
    c.beginPath();
    for (let k = 0; k < 3; k++) {
      const by = y - h * k * 0.27, hw = h * (0.27 - k * 0.06);
      c.moveTo(x, by - h * 0.46);
      c.lineTo(x + hw, by);
      c.lineTo(x - hw, by);
    }
    c.fill();
  }
}

function drawCabin(c) {
  const { x, y, s } = cabin;
  c.save();
  c.translate(x, y);

  c.fillStyle = '#5b2b3c';                         // chimney
  c.fillRect(s * 0.2, -s * 0.98, s * 0.15, s * 0.4);
  c.fillStyle = '#fff3f0';
  c.fillRect(s * 0.175, -s * 1.02, s * 0.2, s * 0.07);

  c.fillStyle = '#74384a';                         // walls
  c.fillRect(-s * 0.45, -s * 0.5, s * 0.9, s * 0.54);
  c.strokeStyle = 'rgba(40, 12, 30, 0.28)';
  c.lineWidth = Math.max(1, s * 0.012);
  for (let i = 1; i < 5; i++) {
    c.beginPath();
    c.moveTo(-s * 0.45, -s * 0.5 + i * s * 0.108);
    c.lineTo(s * 0.45, -s * 0.5 + i * s * 0.108);
    c.stroke();
  }
  c.fillStyle = '#74384a';                         // gable
  c.beginPath();
  c.moveTo(0, -s * 0.95);
  c.lineTo(s * 0.46, -s * 0.49);
  c.lineTo(-s * 0.46, -s * 0.49);
  c.fill();

  c.strokeStyle = '#fff3f0';                       // snowy roof
  c.lineWidth = s * 0.13;
  c.lineCap = c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(-s * 0.57, -s * 0.45);
  c.lineTo(0, -s * 0.96);
  c.lineTo(s * 0.57, -s * 0.45);
  c.stroke();

  glow(c, 0, -s * 0.6, s * 0.36, '#ffcf87', 0.8);  // heart window
  c.fillStyle = '#ffe2a6';
  heartPath(c, 0, -s * 0.6, s * 0.1);
  c.fill();

  c.fillStyle = '#3c1830';                         // door
  c.fillRect(-s * 0.3, -s * 0.33, s * 0.21, s * 0.37);
  c.strokeStyle = '#2f6b57';                       // wreath
  c.lineWidth = s * 0.03;
  c.beginPath();
  c.arc(-s * 0.195, -s * 0.21, s * 0.05, 0, TAU);
  c.stroke();

  glow(c, s * 0.18, -s * 0.2, s * 0.4, '#ffcf87', 0.7);
  c.fillStyle = '#ffe2a6';                         // window
  c.fillRect(s * 0.06, -s * 0.31, s * 0.24, s * 0.21);
  c.strokeStyle = '#3c1830';
  c.lineWidth = s * 0.02;
  c.strokeRect(s * 0.06, -s * 0.31, s * 0.24, s * 0.21);
  c.beginPath();
  c.moveTo(s * 0.18, -s * 0.31);
  c.lineTo(s * 0.18, -s * 0.1);
  c.moveTo(s * 0.06, -s * 0.205);
  c.lineTo(s * 0.3, -s * 0.205);
  c.stroke();
  c.restore();
}

function drawTree(c) {
  const { x, y, h, w } = tree;
  const TIERS = 5, th = h * 0.27;
  treeLights = [];

  c.fillStyle = '#4a2230';
  c.fillRect(x - w * 0.05, y - h * 0.12, w * 0.1, h * 0.12);

  for (let i = 0; i < TIERS; i++) {
    const hw = w / 2 * (1 - i * 0.185);
    const yb = y - h * (0.08 + i * 0.165);
    const top = yb - th;

    const g = c.createLinearGradient(x - hw, 0, x + hw, 0);
    g.addColorStop(0, '#2c7462');
    g.addColorStop(0.55, '#1b5349');
    g.addColorStop(1, '#123a3b');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(x, top);
    c.quadraticCurveTo(x + hw * 0.32, yb - th * 0.32, x + hw, yb);
    const bumps = 6 - Math.floor(i / 2);
    for (let b = 0; b < bumps; b++) {
      const x1 = x + hw - hw * 2 * (b + 1) / bumps;
      c.quadraticCurveTo(x1 + hw / bumps, yb + th * 0.17, x1, yb);
    }
    c.quadraticCurveTo(x - hw * 0.32, yb - th * 0.32, x, top);
    c.fill();

    // snow resting on the branch tips
    c.strokeStyle = 'rgba(255, 243, 240, 0.92)';
    c.lineWidth = h * 0.012;
    c.lineCap = 'round';
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(x + side * hw * 0.62, yb - th * 0.2);
      c.quadraticCurveTo(x + side * hw * 0.8, yb - th * 0.09, x + side * hw * 0.99, yb - th * 0.01);
      c.stroke();
    }

    // a string of lights draped across each tier
    const n = Math.max(3, 8 - i);
    for (let k = 0; k < n; k++) {
      const f = k / (n - 1);
      treeLights.push({
        x: x - hw * 0.66 + f * hw * 1.32,
        y: yb - th * 0.24 + Math.sin(f * Math.PI) * th * 0.24,
        color: COLORS.lights[(k + i) % COLORS.lights.length],
        p: k * 1.7 + i * 2.3,
      });
    }

    // heart ornaments
    if (i < TIERS - 1) {
      for (const f of i % 2 ? [-0.18, 0.3] : [-0.36, 0.06]) {
        c.fillStyle = i % 2 ? '#ff6f91' : '#e02f4f';
        heartPath(c, x + hw * f, yb - th * 0.3, h * 0.021);
        c.fill();
      }
    }
  }
}

function drawGifts(c) {
  const u = tree.h * 0.1;
  const gifts = [
    { dx: -0.95, w: 1.0, h: 0.8, box: '#d23350', ribbon: '#ffe2a6' },
    { dx: 0.35, w: 1.25, h: 0.95, box: '#fff0ea', ribbon: '#d23350' },
    { dx: 1.55, w: 0.8, h: 0.65, box: '#ff8fab', ribbon: '#fff6f0' },
  ];
  for (const g of gifts) {
    const gw = g.w * u, gh = g.h * u;
    const gx = tree.x + g.dx * u, gy = nearHill(gx + gw / 2) + u * 0.32 - gh;
    c.fillStyle = 'rgba(120, 50, 90, 0.25)';
    c.beginPath();
    c.ellipse(gx + gw / 2, gy + gh, gw * 0.62, gh * 0.12, 0, 0, TAU);
    c.fill();
    c.fillStyle = g.box;
    c.fillRect(gx, gy, gw, gh);
    c.fillStyle = 'rgba(60, 10, 40, 0.12)';
    c.fillRect(gx, gy, gw, gh * 0.22);
    c.fillStyle = g.ribbon;
    c.fillRect(gx + gw * 0.42, gy, gw * 0.16, gh);
    heartPath(c, gx + gw / 2, gy - u * 0.1, u * 0.19);
    c.fill();
  }
}

// two people seen from behind, holding hands and looking at the tree
function drawCouple(c) {
  const { x, y, h } = couple;
  c.fillStyle = 'rgba(120, 50, 90, 0.28)';
  c.beginPath();
  c.ellipse(x, y, h * 0.5, h * 0.05, 0, 0, TAU);
  c.fill();

  const person = (px, ph, coat, hat, scarf, lean) => {
    c.save();
    c.translate(px, y);
    c.fillStyle = '#2b1730';
    c.fillRect(-ph * 0.1, -ph * 0.24, ph * 0.08, ph * 0.24);
    c.fillRect(ph * 0.02, -ph * 0.24, ph * 0.08, ph * 0.24);
    c.fillStyle = coat;
    c.beginPath();
    c.moveTo(-ph * 0.1, -ph * 0.72);
    c.quadraticCurveTo(0, -ph * 0.78, ph * 0.1, -ph * 0.72);
    c.quadraticCurveTo(ph * 0.17, -ph * 0.45, ph * 0.19, -ph * 0.18);
    c.lineTo(-ph * 0.19, -ph * 0.18);
    c.quadraticCurveTo(-ph * 0.17, -ph * 0.45, -ph * 0.1, -ph * 0.72);
    c.fill();

    c.translate(0, -ph * 0.72);                    // head, tilted towards the other
    c.rotate(lean);
    c.fillStyle = '#4a2230';
    c.beginPath();
    c.arc(0, -ph * 0.11, ph * 0.105, 0, TAU);
    c.fill();
    c.fillStyle = hat;
    c.beginPath();
    c.arc(0, -ph * 0.13, ph * 0.115, Math.PI, TAU);
    c.fill();
    c.fillRect(-ph * 0.125, -ph * 0.15, ph * 0.25, ph * 0.045);
    c.beginPath();
    c.arc(0, -ph * 0.26, ph * 0.04, 0, TAU);
    c.fill();
    c.fillStyle = scarf;
    c.fillRect(-ph * 0.105, -ph * 0.035, ph * 0.21, ph * 0.065);
    c.fillRect(ph * 0.02, 0, ph * 0.065, ph * 0.21);
    c.restore();
  };

  const gap = h * 0.225;
  c.lineCap = 'round';                             // joined hands
  c.lineWidth = h * 0.075;
  c.strokeStyle = '#34304f';
  c.beginPath();
  c.moveTo(x - gap + h * 0.09, y - h * 0.62);
  c.lineTo(x + h * 0.01, y - h * 0.36);
  c.stroke();
  c.strokeStyle = '#d23350';
  c.beginPath();
  c.moveTo(x + gap - h * 0.08, y - h * 0.56);
  c.lineTo(x + h * 0.01, y - h * 0.36);
  c.stroke();

  person(x - gap, h, '#34304f', '#d23350', '#ffe2d6', 0.1);
  person(x + gap, h * 0.9, '#d23350', '#fff0ea', '#ffb3c4', -0.16);
}

// ---------- Snow ----------
function newFlake(anywhere) {
  const depth = Math.random();                     // 0 = far, 1 = close
  return {
    x: rand(-20, W + 20),
    y: anywhere ? rand(-20, H) : -20,
    depth,
    r: 0.9 + depth * depth * 3,
    vy: 18 + depth * 46,
    sway: rand(6, 20),
    p: rand(0, TAU),
    heart: Math.random() < SCENE.heartFlakes ? pick(COLORS.hearts) : null,
  };
}

function makeSnow() {
  const n = Math.round(Math.min(230, W * H / 4600) * SCENE.snow * (calm ? 0.6 : 1));
  flakes = Array.from({ length: n }, () => newFlake(true));
}

function drawSnow(dt, t) {
  const wind = Math.sin(t * 0.13) * 14 + Math.sin(t * 0.37) * 6;
  for (let i = 0; i < flakes.length; i++) {
    const f = flakes[i];
    f.y += f.vy * dt;
    f.x += (wind * (0.4 + f.depth) + Math.cos(t * 0.9 + f.p) * f.sway) * dt;
    if (f.y > H + 20) { flakes[i] = newFlake(false); continue; }
    if (f.x < -24) f.x = W + 20;
    if (f.x > W + 24) f.x = -20;

    ctx.globalAlpha = 0.45 + f.depth * 0.5;
    if (f.heart) {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(Math.sin(t * 0.8 + f.p) * 0.5);
      ctx.fillStyle = f.heart;
      heartPath(ctx, 0, 0, 3.5 + f.depth * 5);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.fillStyle = '#fff6f4';
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, TAU);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

// ---------- Hearts rising from the chimney and the couple ----------
let nextPuff = 0, nextLove = 1.5;

function addHearts(t) {
  if (t > nextPuff) {
    nextPuff = t + rand(0.9, 1.5);
    floaters.push({
      x: cabin.x + cabin.s * 0.275, y: cabin.y - cabin.s * 1.05,
      r: cabin.s * rand(0.05, 0.075), grow: 1.5, rise: cabin.s * 0.24, drift: cabin.s * 0.09,
      life: 6, age: 0, p: rand(0, TAU), color: '#ffe3e0', alpha: 0.75,
    });
  }
  if (t > nextLove) {
    nextLove = t + rand(1.8, 3);
    floaters.push({
      x: couple.x, y: couple.y - couple.h * 1.06,
      r: couple.h * rand(0.07, 0.11), grow: 0.5, rise: couple.h * 0.34, drift: 0,
      life: 4, age: 0, p: rand(0, TAU), color: pick(['#ff5c7f', '#ff8fab']), alpha: 0.95,
    });
  }
}

function drawFloaters(dt) {
  floaters = floaters.filter(f => (f.age += dt) < f.life);
  for (const f of floaters) {
    const k = f.age / f.life;
    ctx.globalAlpha = f.alpha * Math.min(1, k * 6) * (1 - k);
    ctx.fillStyle = f.color;
    heartPath(ctx,
      f.x + f.drift * f.age + Math.sin(f.age * 1.6 + f.p) * f.r * 0.9,
      f.y - f.rise * f.age,
      f.r * (0.7 + k * f.grow));
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---------- Lights ----------
function drawStars(t) {
  ctx.fillStyle = '#fff3e6';
  for (const s of stars) {
    ctx.globalAlpha = 0.3 + 0.6 * Math.abs(Math.sin(t * s.v * 0.5 + s.p));
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawTreeLights(t) {
  const r = tree.h * 0.0085;
  for (const l of treeLights) {
    const on = 0.5 + 0.5 * Math.sin(t * 1.7 + l.p);
    glow(ctx, l.x, l.y, r * 6, l.color, 0.25 + on * 0.75);
    ctx.fillStyle = l.color;
    ctx.beginPath();
    ctx.arc(l.x, l.y, r * (0.85 + on * 0.3), 0, TAU);
    ctx.fill();
  }
  // glowing heart on top, with a slow heartbeat
  const beat = Math.pow(Math.max(0, Math.sin(t * 2.4)), 6) * 0.14;
  const ty = tree.y - tree.h * 1.035;
  glow(ctx, tree.x, ty, tree.h * (0.17 + beat * 0.3), '#ffcf87', 0.9);
  ctx.fillStyle = '#ffe2a6';
  heartPath(ctx, tree.x, ty, tree.h * 0.042 * (1 + beat));
  ctx.fill();
}

// fairy lights hanging along the top edge
function drawGarland(t) {
  const swags = Math.max(2, Math.round(W / 300));
  const span = W / swags, sag = Math.min(54, H * 0.065);
  for (let s = 0; s < swags; s++) {
    const x0 = s * span;
    const sway = calm ? 0 : Math.sin(t * 0.8 + s * 1.3) * 5;
    const cx = x0 + span / 2 + sway, cy = sag * 2 - 6;
    ctx.strokeStyle = '#160a1e';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x0, -6);
    ctx.quadraticCurveTo(cx, cy, x0 + span, -6);
    ctx.stroke();

    const n = Math.max(5, Math.round(span / 34));
    for (let i = 1; i < n; i++) {
      const f = i / n, q = 1 - f;
      const x = q * q * x0 + 2 * q * f * cx + f * f * (x0 + span);
      const y = q * q * -6 + 2 * q * f * cy + f * f * -6 + 8;
      const color = COLORS.lights[(i + s) % COLORS.lights.length];
      const on = 0.55 + 0.45 * Math.sin(t * 1.3 + i * 1.9 + s);
      glow(ctx, x, y, 24, color, 0.2 + on * 0.6);
      ctx.fillStyle = color;
      if (i % 3 === 0) heartPath(ctx, x, y + 1, 6.5);
      else {
        ctx.beginPath();
        ctx.ellipse(x, y, 3.4, 5, 0, 0, TAU);
      }
      ctx.fill();
    }
  }
}

// ---------- Santa's sleigh ----------
const SLEIGH_TIME = 13;               // seconds to cross the sky
let sleighStart = 3, nextSpark = 0;

function drawSleigh(t) {
  if (t < sleighStart) return;
  const k = (t - sleighStart) / SLEIGH_TIME;
  if (k >= 1) { sleighStart = t + SCENE.sleighEvery; return; }

  const s = Math.max(0.62, Math.min(1.15, W / 1100));
  const len = 190 * s;
  const pathY = p => H * 0.33 - Math.sin(p * Math.PI) * H * 0.12;
  const x = -len + (W + len * 2) * k, y = pathY(k) + Math.sin(t * 2.2) * 3;
  const slope = Math.atan2(pathY(k + 0.01) - pathY(k), (W + len * 2) * 0.01);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(slope);
  ctx.scale(s, s);
  ctx.fillStyle = ctx.strokeStyle = '#1f0b22';
  ctx.lineCap = ctx.lineJoin = 'round';

  ctx.lineWidth = 1.2;                             // reins
  ctx.beginPath();
  ctx.moveTo(-34, -8);
  ctx.quadraticCurveTo(20, 2, 92, -8);
  ctx.stroke();

  for (let i = 0; i < 3; i++) drawReindeer(18 + i * 36, Math.sin(t * 5 + i) * 1.5, t * 9 + i * 1.4);

  ctx.beginPath();                                 // sleigh
  ctx.moveTo(-84, -18);
  ctx.quadraticCurveTo(-86, 4, -66, 5);
  ctx.lineTo(-38, 5);
  ctx.quadraticCurveTo(-26, 3, -26, -10);
  ctx.quadraticCurveTo(-34, -4, -46, -6);
  ctx.quadraticCurveTo(-66, -4, -70, -18);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-82, 11);
  ctx.lineTo(-32, 11);
  ctx.quadraticCurveTo(-20, 10, -21, 2);
  ctx.moveTo(-68, 5);
  ctx.lineTo(-68, 11);
  ctx.moveTo(-42, 5);
  ctx.lineTo(-42, 11);
  ctx.stroke();

  ctx.beginPath();                                 // sack, Santa, hat
  ctx.arc(-68, -16, 11, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-47, -12, 8, 10, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-46, -26, 5.5, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-52, -28);
  ctx.quadraticCurveTo(-50, -39, -59, -35);
  ctx.quadraticCurveTo(-48, -43, -40, -28);
  ctx.fill();
  ctx.restore();

  if (t > nextSpark) {                             // trail of little hearts
    nextSpark = t + 0.13;
    floaters.push({
      x: x - 84 * s, y: y + rand(-6, 10) * s, r: rand(2, 4.5) * s, grow: 0.3, rise: -9, drift: -8,
      life: 2.6, age: 0, p: rand(0, TAU), color: pick(['#ffd27a', '#ff8fab', '#fff1d6']), alpha: 1,
    });
  }
}

function drawReindeer(x, y, stride) {
  ctx.save();
  ctx.translate(x, y - 6);
  ctx.beginPath();
  ctx.ellipse(0, 0, 11, 5, -0.05, 0, TAU);
  ctx.fill();
  ctx.lineWidth = 4;                               // neck
  ctx.beginPath();
  ctx.moveTo(8, -1);
  ctx.lineTo(13, -9);
  ctx.stroke();
  ctx.beginPath();                                 // head
  ctx.ellipse(16, -11, 4.8, 2.6, 0.25, 0, TAU);
  ctx.fill();
  ctx.lineWidth = 1.2;                             // antlers
  ctx.beginPath();
  ctx.moveTo(13, -12);
  ctx.quadraticCurveTo(8, -17, 11, -22);
  ctx.moveTo(10, -17);
  ctx.lineTo(6, -20);
  ctx.moveTo(14, -12);
  ctx.quadraticCurveTo(14, -18, 18, -21);
  ctx.stroke();
  ctx.lineWidth = 1.8;                             // galloping legs
  const kick = Math.sin(stride) * 5;
  ctx.beginPath();
  ctx.moveTo(7, 3);
  ctx.lineTo(11 + kick, 12);
  ctx.moveTo(5, 3);
  ctx.lineTo(7 - kick, 12);
  ctx.moveTo(-7, 3);
  ctx.lineTo(-11 + kick, 12);
  ctx.moveTo(-9, 3);
  ctx.lineTo(-13 - kick, 11);
  ctx.moveTo(-10, -2);
  ctx.lineTo(-13, -5);
  ctx.stroke();
  ctx.restore();
}

// ---------- Loop ----------
let last = 0, time = 0;

function frame(now) {
  // cap the step so nothing jumps after the tab has been in the background
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000 || 0)) * SCENE.speed * (calm ? 0.5 : 1);
  last = now;
  time += dt;

  if (W && H) {
    ctx.clearRect(0, 0, W, H);
    drawStars(time);
    drawSleigh(time);
    drawTreeLights(time);
    addHearts(time);
    drawFloaters(dt);
    drawSnow(dt, time);
    drawGarland(time);
  }
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(staticCanvas.parentElement);
layout();
requestAnimationFrame(frame);
