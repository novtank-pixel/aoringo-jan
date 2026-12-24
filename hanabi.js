// まーじゃんナイト：あがった時の花火大会。火花の画面（canvas）に描く。点数や進行には関わらない。
// HANABI.start({ wait, level, fast, calm, col, cast:[{char, win}], title, sub, up, bang }) → 毎こま step(dt, f, W, H, t, who, txt) → 終わるか skip() で消える
window.HANABI = (() => {
'use strict';
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a), pick = l => l[Math.floor(Math.random() * l.length)];
const COL = ['#ff8fb1', '#ffe27a', '#9be15d', '#8fd3ff', '#d6a8ff', '#ffb36b'];
// 形ごとの点（まん中が0・外が1くらい）
const HEART = Array.from({ length: 44 }, (_, i) => { const a = i / 44 * TAU; return [Math.pow(Math.sin(a), 3) * 0.95, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 17]; });
const STAR = Array.from({ length: 50 }, (_, i) => { const s = i / 5, k = Math.floor(s), P = j => { const a = -Math.PI / 2 + j * Math.PI / 5, r = j % 2 ? 0.42 : 1; return [Math.cos(a) * r, Math.sin(a) * r]; }, [x, y] = P(k), [x2, y2] = P(k + 1); return [x + (x2 - x) * (s - k), y + (y2 - y) * (s - k)]; });
const APPLE = Array.from({ length: 52 }, (_, i) => { const a = i / 52 * TAU, r = 0.86 - 0.24 * Math.pow(Math.max(0, -Math.sin(a)), 6) + 0.05 * Math.cos(2 * a); return [Math.cos(a) * r * 1.05, Math.sin(a) * r]; });
const STEM = [[0.03, -0.72], [0.06, -0.86], [0.1, -1], [0.14, -1.12]], LEAF = [[0.22, -1.02], [0.34, -1.12], [0.47, -1.15], [0.58, -1.08], [0.47, -0.97], [0.34, -0.93]];
const MAX = 820; let o = null, T = 0, W = 0, H = 0, M = 0, gy = 0, shells = [], bits = [], glows = [], plan = [];

// 光は重なると白くなるので、花火に使う時は色をひと回り濃くする
const deep = {}; function rich(c) { if (deep[c]) return deep[c]; const v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), hi = Math.max(...v), lo = Math.min(...v); return (deep[c] = hi - lo < 24 ? c : '#' + v.map(x => Math.round(255 * Math.pow((x - lo * 0.72) / (hi - lo * 0.72), 1.15)).toString(16).padStart(2, '0')).join('')); }
const glint = {};                                    // ぼんやり光る丸を、色ごとに1枚ずつ
function glow(col) { if (glint[col]) return glint[col]; const e = document.createElement('canvas'); e.width = e.height = 32; const g = e.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, col + 'ff'); r.addColorStop(0.1, col + 'f2'); r.addColorStop(0.26, col + '80'); r.addColorStop(0.55, col + '24'); r.addColorStop(1, col + '00'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return (glint[col] = e); }
function dot(x, y, vx, vy, col, life, q) { if (bits.length < MAX) bits.push({ x, y, vx, vy, col: rich(col), life, t: 0, k: 1.9, g: M * 0.045, tail: 0.075, ...q }); }
function burst(x, y, r, kind, col) {                 // r＝広がりの半径
  const v = r * 1.95, few = o.level > 1 ? 0.72 : 1, ball = (n, s, c, q) => { for (let i = 0; i < n * few; i++) { const a = rnd(0, TAU), z = rnd(-1, 1), d = Math.sqrt(1 - z * z) * s * rnd(0.92, 1.04); dot(x, y, Math.cos(a) * d * v, Math.sin(a) * d * v, c, rnd(1.3, 1.9), q); } };
  const ring = (n, s, c, q) => { for (let i = 0; i < n * few; i++) { const a = i / (n * few) * TAU; dot(x, y, Math.cos(a) * s * v, Math.sin(a) * s * v, c, rnd(1.5, 1.8), q); } }, tilt = rnd(-0.14, 0.14), ca = Math.cos(tilt), sa = Math.sin(tilt), shape = (P, c, s = 1) => P.forEach(([a, b]) => dot(x, y, (a * ca - b * sa) * v * s, (a * sa + b * ca) * v * s, c, 2.1, { g: M * 0.02, tail: 0.05, big: 1.25 })), c2 = pick(COL.filter(c => c !== col));
  if (kind === 'ball') { ball(84, 1, col); ball(20, 0.42, '#fff6c9'); }
  else if (kind === 'twin') { ring(40, 1, col); ball(48, 0.6, c2); }
  else if (kind === 'willow') ball(60, 0.95, '#ffd98a', { k: 1.45, g: M * 0.13, tail: 0.32, slow: 1.5 });
  else if (kind === 'spark') { ball(34, 0.95, col); ball(40, 0.8, '#fff6c9', { blink: true, slow: 1.3 }); }
  else if (kind === 'heart') { shape(HEART, '#ff8fb1'); shape(HEART.filter((_, i) => i % 2), '#ffd6e4', 0.62); }
  else if (kind === 'star') { shape(STAR, '#ffe27a'); ball(14, 0.3, '#ffffff'); }
  else { shape(APPLE, col); shape(STEM, '#d9a066'); shape(LEAF, '#6fd13a'); if (col !== '#ffffff') shape(APPLE.filter((_, i) => i % 3 === 0), '#ffffff', 0.45); }
  glows.push({ x, y, r: r * 2.3, col, t: 0 }); if (o.bang) o.bang(r / M, kind);
}
// 打ち上げの順番： [何秒後, 横, 高さ, 形, 大きさ, 色]
function program(lv, col) {
  const p = [], add = (t, x, y, k, r, c) => p.push([t, x, y, k, r, c || pick(COL)]), fan = (t, n, y, k, r) => { for (let i = 0; i < n; i++) { const m = Math.abs(i - (n - 1) / 2); add(t + m * 0.07, (i + 0.5) / n, y + m * 0.045, k, r, COL[i % 6]); } };
  if (o.calm) { add(0, 0.5, 0.36, 'apple', 0.26, col); return [p, 2.6]; }
  if (lv === 0) { add(0, 0.27, 0.34, 'ball', 0.24, col); add(0.32, 0.74, 0.26, 'twin', 0.24); add(0.95, 0.5, 0.33, 'apple', 0.34, col); add(1.15, 0.13, 0.5, 'spark', 0.17); add(1.25, 0.87, 0.5, 'spark', 0.17); return [p, 3.7]; }
  add(0, 0.24, 0.32, 'ball', 0.26, col); add(0.25, 0.76, 0.26, 'twin', 0.27); add(0.6, 0.5, 0.2, 'star', 0.24); add(0.95, 0.22, 0.42, 'heart', 0.24); add(1.15, 0.8, 0.44, 'spark', 0.25);
  if (lv === 1) { fan(1.9, 5, 0.34, 'ball', 0.17); add(2.45, 0.5, 0.33, 'apple', 0.42, col); return [p, 5]; }
  fan(1.8, 5, 0.3, 'spark', 0.18); add(2.4, 0.3, 0.3, 'willow', 0.36); add(2.6, 0.72, 0.26, 'willow', 0.36);
  if (lv === 2) { add(3.3, 0.5, 0.34, 'apple', 0.46, col); add(3.45, 0.12, 0.5, 'star', 0.18); add(3.45, 0.88, 0.5, 'heart', 0.18); return [p, 6]; }
  fan(3.3, 7, 0.26, 'ball', 0.15); add(3.9, 0.2, 0.36, 'heart', 0.28); add(4.05, 0.8, 0.36, 'star', 0.28); fan(4.7, 5, 0.42, 'twin', 0.17); add(5.4, 0.16, 0.24, 'willow', 0.42); add(5.4, 0.84, 0.24, 'willow', 0.42); add(5.6, 0.5, 0.35, 'apple', 0.5, col); add(5.75, 0.5, 0.35, 'spark', 0.3, '#ffe27a'); return [p, 8.4];
}
let len = 0;
function start(q) { stop(); o = q; T = -(q.wait || 0); [plan, len] = program(q.level, q.col); if (q.fast) { len = Math.min(len, 1.4 + len * 0.45); plan = plan.filter(p => p[0] < len - 2 || p[3] === 'apple').map(p => [p[0] * 0.55, ...p.slice(1)]); } plan.sort((a, b) => a[0] - b[0]); }
function stop() { o = null; shells = []; bits = []; glows = []; plan = []; }
function skip() { if (o && T > 0.25 && T < len) { T = Math.max(T, len); return true; } return false; }

function step(dt, f, w, h, t, who, txt) {
  if (!o) return; T += dt; if (T < 0) return; W = w; H = h; M = Math.min(W, H * 0.92); gy = H * (H > W ? 0.88 : 0.93); const out = clamp((T - len) / 0.32, 0, 1); if (out >= 1) { const e = o.end; stop(); if (e) e(); return; }
  const al = Math.min(clamp(T / 0.3, 0, 1), 1 - out); f.save(); f.globalAlpha = al;
  // 夜空と地面
  const q = f.createLinearGradient(0, 0, 0, H); q.addColorStop(0, 'rgba(5,7,34,.985)'); q.addColorStop(0.7, 'rgba(20,16,68,.985)'); q.addColorStop(1, 'rgba(58,34,104,.985)'); f.fillStyle = q; f.fillRect(0, 0, W, H);
  while (plan.length && T >= plan[0][0]) { const [, x, y, kind, r0, col] = plan.shift(), top = H > W ? H * 0.075 + 34 : 44, r = kind === 'apple' ? Math.min(r0, (gy - top - 40) / 2.3 / M) : r0; shells.push({ x: x * W, y: kind === 'apple' ? Math.max(y * H, top + r * M * 1.2) : y * H * (H > W ? 1 : 0.92), x0: W * (0.5 + (x - 0.5) * 0.55), t: 0, up: rnd(0.62, 0.74), r: r * M, kind, col }); if (o.up) o.up(); }
  f.globalCompositeOperation = 'lighter'; f.lineCap = 'round';
  glows = glows.filter(g => (g.t += dt) < 0.7); for (const g of glows) { const v = 1 - g.t / 0.7; f.globalAlpha = al * v * v * (o.calm ? 0.2 : 0.55); f.drawImage(glow(g.col), g.x - g.r, g.y - g.r, g.r * 2, g.r * 2); }
  shells = shells.filter(s => { s.t += dt; const v = Math.min(1, s.t / s.up), e = 1 - Math.pow(1 - v, 2.2), x = s.x0 + (s.x - s.x0) * e, y = gy + (s.y - gy) * e; if (v >= 1) { burst(s.x, s.y, s.r, s.kind, s.col); return false; } const e2 = 1 - Math.pow(1 - Math.max(0, v - 0.1), 2.2); f.globalAlpha = al * 0.8; f.strokeStyle = '#ffd98a'; f.lineWidth = 2.4; f.beginPath(); f.moveTo(s.x0 + (s.x - s.x0) * e2, gy + (s.y - gy) * e2); f.lineTo(x, y); f.stroke(); f.drawImage(glow('#ffe27a'), x - 9, y - 9, 18, 18); return true; });
  const z = clamp(M / 390, 0.8, 1.7); bits = bits.filter(b => {
    b.t += dt / (b.slow || 1); if (b.t >= b.life) return false; const d = Math.exp(-b.k * dt); b.vx *= d; b.vy = b.vy * d + b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; const v = 1 - b.t / b.life, a = b.blink ? (Math.sin(b.t * 40 + b.x) > 0 ? v : v * 0.15) : Math.min(1, v * 1.7);
    f.globalAlpha = al * a; f.strokeStyle = b.col; f.lineWidth = 2.1 * z; f.beginPath(); const tl = Math.min(b.tail, b.t * 0.55); f.moveTo(b.x - b.vx * tl, b.y - b.vy * tl); f.lineTo(b.x, b.y); f.stroke(); const s = 7.4 * z * (b.big || 1); f.drawImage(glow(b.col), b.x - s, b.y - s, s * 2, s * 2); return true; });
  f.globalCompositeOperation = 'source-over'; f.globalAlpha = al;
  // 4人で見上げる。あがった人は、まん中で大よろこび
  const e = f.createLinearGradient(0, gy, 0, H); e.addColorStop(0, '#2f7a4c'); e.addColorStop(1, '#122c40'); f.fillStyle = e; f.beginPath(); f.moveTo(0, H); f.lineTo(0, gy + 3); f.quadraticCurveTo(W / 2, gy - 12, W, gy + 3); f.lineTo(W, H); f.fill();
  const k = Math.min(W / 390, H / 620, 1.5), wins = o.cast.filter(c => c.win), rest = o.cast.filter(c => !c.win), hi = clamp(T * 4, 0, 1); rest.forEach((c, i) => who(f, c.char, W / 2 + [-1.55, 1.55, -0.78][i] * 92 * k * (i === 2 ? 1.02 : 1) + (rest.length === 1 ? 312 * k : 0), gy + 7, 0.62 * k * hi, i % 2 ? 'idle' : 'wave', t + i, t + i * 1.7, 'star', 0));
  wins.forEach((c, i) => who(f, c.char, W / 2 + (i - (wins.length - 1) / 2) * 92 * k + (rest.length === 3 ? 10 * k : 0), gy + 10, 0.98 * k * hi, 'cheer', T, t, 'joy', 0.4 + 0.4 * Math.abs(Math.sin(t * 9))));
  const p = clamp((T - 0.1) * 4, 0, 1), up = Math.max(1, M / 520), fz = Math.min(30 * up, W * 0.9 / Math.max(8, o.title.length)), ty = H > W ? H * 0.075 + 14 : 26 * up; f.globalAlpha = al * p; f.lineJoin = 'round'; f.shadowColor = 'rgba(5,7,34,.9)'; f.shadowBlur = 9; txt(f, o.title, W / 2, ty, fz, '#ffe27a'); f.shadowBlur = 0; f.globalAlpha = al * p * 0.75; txt(f, 'タップで つぎへ', W / 2, H - Math.max(9, (H - gy) * 0.28), 12.5 * up, '#fff');
  f.restore(); f.globalAlpha = 1;
}
return { start, step, skip, stop, get on() { return !!o; }, get showing() { return !!o && T >= 0; }, get left() { return o ? Math.max(0, len - T) : 0; }, get count() { return bits.length; } };
})();
