// まーじゃんナイト：牌の絵と、7人のキャラの見た目。牌は「青りんごと夜の遊園地」の柄（筒子＝りんご、索子＝ペンライト）
window.HAI = (() => {
'use strict';
const TAU = Math.PI * 2, FONT = '"Kaisei Decol","Hiragino Mincho ProN","Noto Serif JP",serif', R = 1.36;   // R＝牌の縦横の比
const NUM = '一二三四五六七八九', GREEN = '#1f8a4c', RED = '#d92b45', NAVY = '#24307a', BLUE = '#2468c8';
let c = null, digits = true; const cache = new Map();
const rr = (x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
const text = (s, x, y, z, col) => { c.font = `800 ${z}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(s, x, y); };
function star(x, y, r) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill(); }
function apple(x, y, r, col, dark) {
  c.fillStyle = col; c.beginPath(); c.moveTo(x, y - r * 0.62); c.bezierCurveTo(x + r * 0.45, y - r * 1.05, x + r * 1.12, y - r * 0.72, x + r * 0.98, y + r * 0.08); c.bezierCurveTo(x + r * 0.88, y + r * 0.78, x + r * 0.42, y + r * 1.02, x, y + r * 0.86); c.bezierCurveTo(x - r * 0.42, y + r * 1.02, x - r * 0.88, y + r * 0.78, x - r * 0.98, y + r * 0.08); c.bezierCurveTo(x - r * 1.12, y - r * 0.72, x - r * 0.45, y - r * 1.05, x, y - r * 0.62); c.fill();
  c.strokeStyle = dark; c.lineWidth = r * 0.17; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y - r * 0.6); c.lineTo(x + r * 0.16, y - r * 1.12); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(x - r * 0.42, y - r * 0.22, r * 0.17, r * 0.3, 0.5, 0, TAU); c.fill();
}
function light(x, y, w, h, col, a = 0) {            // ペンライト
  c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = col; rr(-w / 2, -h / 2, w, h * 0.7, w / 2); c.fill(); c.fillStyle = 'rgba(255,255,255,.6)'; rr(-w * 0.2, -h * 0.42, w * 0.26, h * 0.5, w * 0.12); c.fill(); c.fillStyle = '#2b2358'; rr(-w * 0.36, h * 0.17, w * 0.72, h * 0.33, w * 0.2); c.fill(); c.restore();
}
const PIN = { 2: [[0.5, 0.25], [0.5, 0.75]], 3: [[0.22, 0.2], [0.5, 0.5], [0.78, 0.8]], 4: [[0.27, 0.26], [0.73, 0.26], [0.27, 0.74], [0.73, 0.74]], 5: [[0.25, 0.22], [0.75, 0.22], [0.5, 0.5], [0.25, 0.78], [0.75, 0.78]], 6: [[0.27, 0.18], [0.73, 0.18], [0.27, 0.52], [0.73, 0.52], [0.27, 0.84], [0.73, 0.84]],
  7: [[0.2, 0.12], [0.5, 0.23], [0.8, 0.34], [0.27, 0.62], [0.73, 0.62], [0.27, 0.88], [0.73, 0.88]], 8: [[0.27, 0.12], [0.73, 0.12], [0.27, 0.37], [0.73, 0.37], [0.27, 0.63], [0.73, 0.63], [0.27, 0.88], [0.73, 0.88]], 9: [[0.18, 0.16], [0.5, 0.16], [0.82, 0.16], [0.18, 0.5], [0.5, 0.5], [0.82, 0.5], [0.18, 0.84], [0.5, 0.84], [0.82, 0.84]] };
const SOU = { 2: [[0.5, 0.25], [0.5, 0.75]], 3: [[0.5, 0.25], [0.26, 0.75], [0.74, 0.75]], 4: [[0.28, 0.25], [0.72, 0.25], [0.28, 0.75], [0.72, 0.75]], 5: [[0.2, 0.25], [0.8, 0.25], [0.5, 0.5], [0.2, 0.75], [0.8, 0.75]], 6: [[0.2, 0.25], [0.5, 0.25], [0.8, 0.25], [0.2, 0.75], [0.5, 0.75], [0.8, 0.75]],
  7: [[0.5, 0.15], [0.2, 0.5], [0.5, 0.5], [0.8, 0.5], [0.2, 0.84], [0.5, 0.84], [0.8, 0.84]], 8: [[0.14, 0.25], [0.38, 0.25], [0.62, 0.25], [0.86, 0.25], [0.14, 0.75], [0.38, 0.75], [0.62, 0.75], [0.86, 0.75]], 9: [[0.2, 0.16], [0.5, 0.16], [0.8, 0.16], [0.2, 0.5], [0.5, 0.5], [0.8, 0.5], [0.2, 0.84], [0.5, 0.84], [0.8, 0.84]] };
const WHEEL = ['#ff7a9c', '#ffc93c', '#5cc46a', '#57a8f0', '#b88cf0', '#ff9a4d', '#ff7a9c', '#5cc46a'], P_RED = [RED, '#7a1024'], P_BLUE = [BLUE, '#12336b'], P_GREEN = ['#3f9e36', '#5a3d22'];
function pinCol(n, i, red) {
  if (red || (n === 5 && i === 2) || (n === 3 && i === 1) || (n === 7 && i > 2) || (n === 9 && i > 2 && i < 6) || (n === 6 && i > 1)) return P_RED;
  return n === 8 || (n === 9 && i > 5) || (n === 2 && i > 0) || (n === 4 && (i === 1 || i === 2)) || (n === 5 && (i === 1 || i === 3)) ? P_BLUE : P_GREEN;
}
function face(t, w, h) {                             // 牌の表の柄。左上が原点
  const k = t >> 2, red = t === 16 || t === 52 || t === 88, big = w >= 30;
  if (k >= 27) {
    if (k === 31) { c.strokeStyle = BLUE; c.lineWidth = w * 0.06; rr(w * 0.2, h * 0.17, w * 0.6, h * 0.66, w * 0.1); c.stroke(); c.lineWidth = w * 0.025; rr(w * 0.28, h * 0.23, w * 0.44, h * 0.54, w * 0.06); c.stroke(); return; }
    text('東南西北白發中'[k - 27], w * 0.5, h * 0.52, w * 0.82, k === 32 ? GREEN : k === 33 ? RED : NAVY); return;
  }
  const n = k % 9 + 1, s = Math.floor(k / 9), tag = digits && big, x0 = w * (tag ? 0.17 : 0.1), y0 = h * (tag ? 0.17 : 0.09), W = w * (tag ? 0.75 : 0.8), H = h * (tag ? 0.75 : 0.82);
  if (s === 0) { text(NUM[n - 1], w * (tag ? 0.55 : 0.5), h * 0.3, w * 0.56, red ? RED : NAVY); text('萬', w * (tag ? 0.55 : 0.5), h * 0.7, w * 0.56, RED); }
  else if (s === 1) {
    if (n === 1) {                                   // 1筒は観覧車
      const x = w * (tag ? 0.53 : 0.5), y = h * 0.53, r = w * 0.36; c.strokeStyle = '#7a68e0'; c.lineWidth = w * 0.045; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
      WHEEL.forEach((q, i) => { const a = i / 8 * TAU; c.fillStyle = q; c.beginPath(); c.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, w * 0.075, 0, TAU); c.fill(); }); apple(x, y + w * 0.02, w * 0.2, '#58b83e', '#6b4a2b');
    } else PIN[n].forEach(([a, b], i) => { const col = pinCol(n, i, red); apple(x0 + a * W, y0 + b * H, w * (n < 4 ? 0.155 : n < 6 ? 0.135 : 0.113), col[0], col[1]); });
  } else if (n === 1) {                              // 1索は小鳥
    const x = w * (tag ? 0.54 : 0.5), y = h * 0.55; c.fillStyle = GREEN; c.beginPath(); c.ellipse(x, y, w * 0.24, h * 0.17, -0.5, 0, TAU); c.fill(); c.beginPath(); c.moveTo(x - w * 0.12, y + h * 0.06); c.lineTo(x - w * 0.36, y + h * 0.3); c.lineTo(x - w * 0.08, y + h * 0.23); c.lineTo(x + w * 0.02, y + h * 0.34); c.lineTo(x + w * 0.1, y + h * 0.1); c.fill();
    c.beginPath(); c.arc(x + w * 0.17, y - h * 0.17, w * 0.145, 0, TAU); c.fill(); c.fillStyle = RED; c.beginPath(); c.ellipse(x - w * 0.03, y + h * 0.01, w * 0.14, h * 0.075, -0.7, 0, TAU); c.fill(); c.fillStyle = '#ffb52e'; c.beginPath(); c.moveTo(x + w * 0.29, y - h * 0.2); c.lineTo(x + w * 0.41, y - h * 0.16); c.lineTo(x + w * 0.28, y - h * 0.12); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(x + w * 0.2, y - h * 0.19, w * 0.045, 0, TAU); c.fill(); c.fillStyle = '#222'; c.beginPath(); c.arc(x + w * 0.21, y - h * 0.19, w * 0.022, 0, TAU); c.fill();
  } else SOU[n].forEach(([a, b], i) => { const rows = n === 7 || n === 9 ? 3 : n === 5 ? 2.3 : 2, hot = red || (n === 5 && i === 2) || (n === 7 && i === 0) || (n === 9 && i % 3 === 1); light(x0 + a * W, y0 + b * H, w * (n === 8 ? 0.13 : 0.15), H / rows * 0.86, hot ? RED : '#2f9e44', n === 8 ? (i % 2 ? 0.16 : -0.16) : 0); });
  if (tag) { c.font = `800 ${w * 0.27}px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'top'; c.fillStyle = red ? RED : '#6a6f8e'; c.fillText(n, w * 0.065, h * 0.035); }
  if (red && big) { c.fillStyle = '#ffb52e'; star(w * 0.86, h * 0.09, w * 0.09); }
}
function sprite(t, w, d) {                           // t=-1 は裏
  const key = t + '|' + Math.round(w * d) + '|' + (digits ? 1 : 0); let s = cache.get(key); if (s) return s; const h = w * R, pad = w * 0.06;
  s = document.createElement('canvas'); s.width = Math.ceil((w + pad * 2) * d); s.height = Math.ceil((h + pad * 2) * d); const keep = c; c = s.getContext('2d'); c.scale(d, d); c.translate(pad, pad);
  c.fillStyle = 'rgba(5,4,24,.45)'; rr(w * 0.02, h * 0.045, w, h, w * 0.13); c.fill(); c.fillStyle = '#4c9a3c'; rr(0, h * 0.02, w, h, w * 0.13); c.fill();
  if (t < 0) { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#a6e66e'); g.addColorStop(1, '#58a83e'); c.fillStyle = g; rr(0, 0, w, h * 0.96, w * 0.13); c.fill(); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = w * 0.04; rr(w * 0.12, h * 0.09, w * 0.76, h * 0.78, w * 0.08); c.stroke(); c.fillStyle = 'rgba(255,255,255,.75)'; star(w / 2, h * 0.48, w * 0.2); }
  else { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fffef8'); g.addColorStop(1, '#f1ead6'); c.fillStyle = g; rr(0, 0, w, h * 0.95, w * 0.13); c.fill(); c.strokeStyle = 'rgba(70,60,30,.28)'; c.lineWidth = Math.max(0.5, w * 0.02); c.stroke(); face(t, w, h * 0.95); }
  c = keep; if (cache.size > 900) cache.clear(); cache.set(key, s); return s;
}
// x,y は牌のまん中。o={rot, dim, glow}
function draw(g, t, x, y, w, o = {}) {
  const d = Math.min(window.devicePixelRatio || 1, 3), s = sprite(t, w, d), W = w * 1.12, H = w * R + w * 0.12; g.save(); g.translate(x, y); if (o.rot) g.rotate(o.rot); if (o.glow) { g.shadowColor = o.glow; g.shadowBlur = w * 0.45 * d; } g.drawImage(s, -W / 2, -H / 2, W, H); g.shadowBlur = 0;
  if (o.dim) { const k = c; c = g; g.fillStyle = `rgba(10,12,44,${o.dim})`; rr(-w / 2, -w * R / 2, w, w * R, w * 0.13); g.fill(); c = k; } g.restore();
}
// 画面の部品として置く1枚
const big = window.matchMedia ? matchMedia('(min-width:700px) and (min-height:600px) and (any-pointer:coarse)') : null, pad = () => !!(big && big.matches);   // iPadなど大きい画面か（index.html の同じ条件とそろえる）
function el(t, w) { const e = document.createElement('canvas'), d = pad() ? 3 : Math.min(window.devicePixelRatio || 1, 3), H = w * R; e.width = Math.ceil(w * 1.12 * d); e.height = Math.ceil((H + w * 0.12) * d); e.style.width = w * 1.12 + 'px'; e.style.height = H + w * 0.12 + 'px'; e.getContext('2d').drawImage(sprite(t, w, d), 0, 0, e.width, e.height); return e; }

// ---------- 7人のキャラ（3人は talk.js、4人はここ。どれも自前のりんごの絵） ----------
const oval = (g, x, y, a, b, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, TAU); g.fill(); };
const CAST = [0, 1, 2].map(i => Object.assign({ look: i }, AOTALK.CAST[i])).concat([
  { name: 'ひろぱ', skin: ['#d6fff2', '#62d6bd', '#2a9384'], scarf: '#ff9a3d', scarf2: '#d8701c', col: '#8ff0da', deep: '#0f5a4e', shoe: '#2b2358', voice: 294, wave: 'triangle', seed: 0.6,
    deco(g) { g.save(); g.translate(1, -23); g.rotate(-0.5); g.fillStyle = '#7a3f1c'; g.fillRect(8, -2, 27, 4); g.fillRect(33, -4, 7, 8); g.fillStyle = '#e8742c'; oval(g, -9, 0, 9.5, 8.5); oval(g, 3, 0, 7, 6.4); g.fillStyle = '#3a1c10'; oval(g, 1, 0, 2.7, 2.7); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 0.7; for (const y of [-1, 1]) { g.beginPath(); g.moveTo(-12, y); g.lineTo(34, y); g.stroke(); } g.restore(); } },
  { name: 'みっきぃ', skin: ['#ff9d8a', '#e2383a', '#a01c2a'], body: ['#3a3468', '#1c1840'], sleeve: ['#1c1840', '#4a4380'], shoe: '#f6c531', col: '#ffb0a0', deep: '#7a1020', voice: 494, wave: 'triangle', seed: 1.9,
    deco(g) { g.fillStyle = '#ffe27a'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, -39); g.lineTo(s * 12, -45); g.lineTo(s * 12, -33); g.fill(); } oval(g, 0, -26, 2, 2); oval(g, 0, -18, 2, 2); },
    hat(g) { g.save(); g.translate(-13, -25); g.rotate(-0.32); g.fillStyle = '#6a5ac8'; oval(g, 0, 0, 16, 4.6); g.fillRect(-9.5, -18, 19, 18); oval(g, 0, -18, 9.5, 2.8); g.fillStyle = '#ffe27a'; g.fillRect(-9.7, -6.5, 19.4, 4); g.restore(); } },
  { name: 'どなるどぅ', skin: ['#fffbd8', '#ffe173', '#e0a92c'], body: ['#8cc8ff', '#3f7fd0'], sleeve: ['#3f7fd0', '#a8d6ff'], scarf: '#ff6b6b', scarf2: '#cc3f48', shoe: '#ff9a3d', col: '#ffe9a0', deep: '#6b4300', voice: 233, wave: 'square', seed: 2.7, deco() {},
    hat(g) { g.strokeStyle = '#7a4a10'; g.lineWidth = 3.2; g.lineCap = 'round'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 17, -14); g.lineTo(s * 6, -10.5); g.stroke(); } g.save(); g.translate(0, -25); g.rotate(0.12); g.fillStyle = '#f1cf86'; oval(g, 0, 0, 27, 6.4); g.fillStyle = '#e3b95f'; g.beginPath(); g.ellipse(0, -1, 14, 14, 0, Math.PI, TAU); g.fill(); g.fillStyle = '#3f7fd0'; g.fillRect(-14, -5, 28, 4); g.restore(); } },
  { name: 'べいまっくすー', skin: ['#ffffff', '#f3f5fb', '#c3cbe0'], body: ['#ffffff', '#d7dceb'], sleeve: ['#c3cbe0', '#ffffff'], shoe: '#aab4cf', col: '#ffffff', deep: '#3d4a72', voice: 196, wave: 'sine', seed: 3.4, wide: 1.13, cheek: 'rgba(255,150,170,.5)',
    deco(g) { g.fillStyle = '#ff7a96'; g.beginPath(); g.moveTo(8, -20); g.bezierCurveTo(-1, -26, 4, -33, 8, -28.5); g.bezierCurveTo(12, -33, 17, -26, 8, -20); g.fill(); } },
]);
// 足もとが (x, y)。z＝大きさ（1で背の高さ約110）
function who(g, i, x, y, z, mv, u, t, eye, open = 0) {
  const m = CAST[i], q = AOTALK.pose(mv || 'idle', u, t, i); if (q.prop === 'keys' || q.prop === 'mic') q.prop = null; g.save(); g.translate(x + q.x * z, y + q.y * z); g.rotate(q.rot); g.scale(z * q.sx * (m.wide || 1), z * q.sy);
  AOTALK.draw(g, m.look != null ? m.look : m, { t, open, eye: eye || 'n', look: 0, L: q.L, R: q.R, leg: q.leg, tilt: q.tilt, leaf: q.leaf, prop: q.prop }); g.restore();
}
return { R, draw, el, pad, who, CAST, FONT, clear() { cache.clear(); }, set digits(v) { digits = !!v; cache.clear(); }, get digits() { return digits; } };
})();
