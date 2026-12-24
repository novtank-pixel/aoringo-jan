// まーじゃんナイト：リーチ・ロン・ツモ・鳴きの演出。火花の画面（canvas）に描く。点数や進行の計算には関わらない。
// WAZA.start({ kind, char, … , end }) → 毎こま step(dt, f, W, H, t) → 終わるか skip() で end が呼ばれる。揺れと寄りは cam で渡す
window.WAZA = (() => {
'use strict';
const TAU = Math.PI * 2, FONT = HAI.FONT, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, u) => a + (b - a) * u, rnd = (a, b) => a + Math.random() * (b - a);
const outCubic = u => 1 - Math.pow(1 - u, 3), outBack = u => 1 + 2.7 * Math.pow(u - 1, 3) + 1.7 * Math.pow(u - 1, 2), seg = (t, a, d) => clamp((t - a) / d, 0, 1);
// 7人の色と、うしろを流れる小道具
const ACC = ['#6fd13a', '#ff7a4d', '#ff6fa8', '#22c7a5', '#f5b820', '#3f95ff', '#8fb2ff'], ICON = ['note', 'key', 'heart', 'pick', 'star', 'bolt', 'puff'];
const INK = { riichi: ['#fff6c0', '#ffb52e', '#f2541b'], ron: ['#ffe3e3', '#ff4466', '#b0002c'], tsumo: ['#fffce6', '#ffd23c', '#dd8400'], pon: ['#e2fbff', '#45c8ff', '#1762d6'], chi: ['#f0ffdc', '#86dd5c', '#249038'], kan: ['#f6e6ff', '#c386ff', '#6428d0'], yaku: ['#fffce6', '#ffd23c', '#ff5a7d'], rank: ['#fff', '#ffe27a', '#ff8a2e'] };
const WORD = { riichi: 'リーチ！', ron: 'ロン！', tsumo: 'ツモ！', pon: 'ポン！', chi: 'チー！', kan: 'カン！' };
let q = null, T = 0, W = 0, H = 0, u = 1, cues = [], bits = [], rings = [], bolts = [], shake = 0, zoom = 0, white = 0, cam = { x: 0, y: 0, z: 1, ox: 0, oy: 0 }, len = 0;

// ---------- 小さな絵 ----------
function icon(f, k, r, col) {
  f.fillStyle = col; f.strokeStyle = col; f.beginPath();
  if (k === 'note') { f.ellipse(-r * 0.3, r * 0.55, r * 0.42, r * 0.3, -0.4, 0, TAU); f.fill(); f.fillRect(r * 0.02, -r * 0.9, r * 0.15, r * 1.45); f.beginPath(); f.moveTo(r * 0.02, -r * 0.9); f.quadraticCurveTo(r * 0.85, -r * 0.5, r * 0.5, r * 0.15); f.quadraticCurveTo(r * 0.55, -r * 0.3, r * 0.02, -r * 0.45); f.fill(); }
  else if (k === 'key') { f.fillRect(-r * 0.8, -r * 0.7, r * 1.6, r * 1.4); f.fillStyle = 'rgba(30,14,40,.8)'; f.fillRect(-r * 0.4, -r * 0.7, r * 0.28, r * 0.85); f.fillRect(r * 0.14, -r * 0.7, r * 0.28, r * 0.85); }
  else if (k === 'heart') { f.moveTo(0, r * 0.85); f.bezierCurveTo(-r * 1.5, -r * 0.2, -r * 0.7, -r * 1.2, 0, -r * 0.4); f.bezierCurveTo(r * 0.7, -r * 1.2, r * 1.5, -r * 0.2, 0, r * 0.85); f.fill(); }
  else if (k === 'pick') { f.moveTo(0, r); f.bezierCurveTo(-r * 0.6, r * 0.5, -r * 1.1, -r * 0.6, -r * 0.6, -r * 0.8); f.quadraticCurveTo(0, -r * 1.05, r * 0.6, -r * 0.8); f.bezierCurveTo(r * 1.1, -r * 0.6, r * 0.6, r * 0.5, 0, r); f.fill(); }
  else if (k === 'star') { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, z = i % 2 ? r * 0.45 : r; f.lineTo(Math.cos(a) * z, Math.sin(a) * z); } f.fill(); }
  else if (k === 'bolt') { f.moveTo(r * 0.3, -r); f.lineTo(-r * 0.55, r * 0.15); f.lineTo(-r * 0.05, r * 0.15); f.lineTo(-r * 0.3, r); f.lineTo(r * 0.6, -r * 0.2); f.lineTo(r * 0.08, -r * 0.2); f.fill(); }
  else { for (const [x, y, z] of [[-0.45, 0.15, 0.5], [0.45, 0.15, 0.5], [0, -0.2, 0.65]]) { f.moveTo(x * r + z * r, y * r); f.arc(x * r, y * r, z * r, 0, TAU); } f.fill(); }
}
function glint(f, x, y, r) { f.fillStyle = '#fff'; f.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, z = i % 2 ? r * 0.12 : r; f.lineTo(x + Math.cos(a) * z, y + Math.sin(a) * z); } f.fill(); }
// ぎざぎざの稲妻（道すじは作っておいて、少しの間だけ光る）
function bolt(x0, y0, x1, y1, col, life = 0.32, w = 1) { if (q.calm) return; const p = [], n = 11, dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1; for (let i = 0; i <= n; i++) { const v = i / n, j = i && i < n ? rnd(-1, 1) * L * 0.075 : 0; p.push([x0 + dx * v - dy / L * j, y0 + dy * v + dx / L * j]); } bolts.push({ p, col, t: 0, life, w }); if (w === 1) for (let i = 0; i < 3; i++) { const s = p[2 + i * 3], a = Math.atan2(dy, dx) + rnd(-1.1, 1.1), l = L * rnd(0.12, 0.26); bolt(s[0], s[1], s[0] + Math.cos(a) * l, s[1] + Math.sin(a) * l, col, life * 0.8, 0.45); } }
function ring(x, y, r, col, w = 1) { rings.push({ x, y, r, col, w, t: 0 }); }
function shards(x, y, n, v, col, kind) { if (q.calm) n = Math.ceil(n / 4); for (let i = 0; i < n; i++) { const a = rnd(0, TAU), s = v * rnd(0.35, 1); bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - v * 0.15, a, va: rnd(-9, 9), r: rnd(4, 10) * u, col: Array.isArray(col) ? col[i % col.length] : col, kind, t: 0, life: rnd(0.5, 1.05) }); } }
function hit(p, x, y, col) { if (!q.calm) { shake = Math.max(shake, p); if (navigator.vibrate) navigator.vibrate(Math.round(18 + p * 40)); } if (x != null) ring(x, y, Math.min(W, H) * (0.35 + p * 0.5), col || '#fff', 0.6 + p); q.snd.don(0.45 + p * 0.55); }
function flash(p) { if (!q.calm) white = Math.max(white, p); }

// ---------- 大きな字：1文字ずつ、たたきつける ----------
function layout(f, str, z) { f.font = `800 ${z}px ${FONT}`; const w = [...str].map(c => c === '！' ? z * 0.62 : z * 0.96); return { w, sum: w.reduce((a, b) => a + b, 0) }; }
function letters(f, str, x, y, z, ink, t0, gap, dark, al = 1) {
  const L = layout(f, str, z); let cx = x - L.sum / 2; f.textAlign = 'center'; f.textBaseline = 'middle'; f.lineJoin = 'round';
  [...str].forEach((c, i) => {
    const p = seg(T, t0 + Math.min(i, str.length) * gap, 0.12), px = cx + L.w[i] / 2; cx += L.w[i]; if (p <= 0) return; const s = q.calm ? 1 : mix(3.4, 1, outCubic(p)), age = T - t0 - i * gap - 0.12, sq = !q.calm && age > 0 && age < 0.16 ? Math.sin(age / 0.16 * Math.PI) * 0.1 : 0;
    f.save(); f.globalAlpha = al * Math.min(1, p * 1.6); f.translate(px, y); f.transform(1, -0.05, -0.16, 1, 0, 0); f.scale(s * (1 + sq), s * (1 - sq)); f.font = `800 ${z}px ${FONT}`; f.strokeStyle = dark; f.fillStyle = dark; f.lineWidth = z * 0.25; for (let k = 5; k >= 0; k--) { f.strokeText(c, k * z * 0.012, k * z * 0.02); }
    f.strokeStyle = '#fff'; f.lineWidth = z * 0.12; f.strokeText(c, 0, 0); const g = f.createLinearGradient(0, -z * 0.5, 0, z * 0.5); g.addColorStop(0, ink[0]); g.addColorStop(0.5, ink[1]); g.addColorStop(0.54, ink[2]); g.addColorStop(1, ink[1]); f.fillStyle = g; f.fillText(c, 0, 0);
    const v = (T - t0 - gap * str.length - 0.2) * 2.4 - i * 0.22; if (v > 0 && v < 1.2 && !q.calm) { const h = f.createLinearGradient((v - 0.8) * z, 0, (v - 0.45) * z, z * 0.12); h.addColorStop(0, 'rgba(255,255,255,0)'); h.addColorStop(0.5, 'rgba(255,255,255,.95)'); h.addColorStop(1, 'rgba(255,255,255,0)'); f.fillStyle = h; f.fillText(c, 0, 0); } f.restore();
  });
}
// まん中から広がる光のすじ
function rays(f, x, y, col, al, n = 18, sp = 0.5, off = 0) { const R = Math.hypot(W, H); f.save(); f.translate(x, y); f.rotate(off + (q.calm ? 0 : T * sp)); f.globalAlpha = al; f.fillStyle = col; f.beginPath(); for (let i = 0; i < n; i++) { const a = i / n * TAU, d = TAU / n * 0.25; f.moveTo(0, 0); f.lineTo(Math.cos(a - d) * R, Math.sin(a - d) * R); f.lineTo(Math.cos(a + d) * R, Math.sin(a + d) * R); } f.fill(); f.restore(); }
// ふちから中心へ向かう集中線
function rush(f, x, y, al, col = '#fff') { if (q.calm) return; const R = Math.hypot(W, H) * 0.62, k = Math.floor(T * 24); f.save(); f.translate(x, y); f.globalAlpha = al; f.fillStyle = col; f.beginPath(); for (let i = 0; i < 46; i++) { const h = Math.abs(Math.sin((i + 1) * 91.7 + k * 13.3) * 4375.5) % 1, a = (i + h) / 46 * TAU, r = R * (0.45 + h * 0.3), d = 0.006 + h * 0.013; f.moveTo(Math.cos(a) * r, Math.sin(a) * r); f.lineTo(Math.cos(a - d) * R * 1.4, Math.sin(a - d) * R * 1.4); f.lineTo(Math.cos(a + d) * R * 1.4, Math.sin(a + d) * R * 1.4); } f.fill(); f.restore(); }

// ---------- キャラの帯（カットイン） ----------
function backdrop(f, c, w, h, t) {                   // 帯の中。人ごとに、流れる物と動きがちがう
  const a = ACC[c], k = ICON[c]; f.save(); f.globalAlpha *= 0.42;
  if (c === 1) for (let i = -12; i < 13; i++) { const x = i * h * 0.2 + (t * 260 * u) % (h * 0.2), on = Math.floor(t * 9) % 5 === ((i % 5) + 5) % 5; f.fillStyle = on ? '#ffe27a' : '#fff'; f.fillRect(x, h * 0.18, h * 0.18, h * 0.32); if (((i % 7) + 7) % 7 !== 2 && ((i % 7) + 7) % 7 !== 6) { f.fillStyle = '#2a1030'; f.fillRect(x + h * 0.13, h * 0.18, h * 0.1, h * 0.19); } }
  if (c === 3) { f.lineWidth = 2.2 * u; f.strokeStyle = '#fff'; for (let i = 0; i < 6; i++) { const y = (i - 2.5) * h * 0.15, z = Math.sin(t * 50 + i * 2) * h * 0.035 * Math.exp(-((t * 1.7 + i * 0.13) % 1) * 2.4); f.beginPath(); f.moveTo(-w / 2, y); f.quadraticCurveTo(0, y + z * 2, w / 2, y); f.stroke(); } }
  if (c === 5) { f.fillStyle = '#bfe2ff'; for (const [s, y0, sp] of [[1, 0.3, 190], [0.8, 0.16, -140]]) { f.beginPath(); f.moveTo(-w / 2, h); for (let x = -w / 2; x <= w / 2; x += 14 * u) f.lineTo(x, h * y0 + Math.sin((x + t * sp * u) / (34 * u * s)) * h * 0.06); f.lineTo(w / 2, h); f.fill(); f.globalAlpha *= 0.7; } }
  f.restore();
  for (let i = 0; i < 16; i++) { const sp = 150 + (i * 73) % 210, r = (9 + (i * 37) % 15) * u, x = w * 0.62 - ((i * 131 * u + t * sp * 1.6 * u) % (w * 1.24)), y = ((i * 61) % 100 / 100 - 0.5) * h * 0.92 + Math.sin(t * 3 + i) * 5 * u; f.save(); f.globalAlpha *= 0.3 + (i % 3) * 0.18; f.translate(x, y); f.rotate(c === 6 ? 0 : Math.sin(t * 2 + i) * 0.5); icon(f, k, r, i % 3 ? '#fff' : a); f.restore(); }
}
function band(f, c, y, h, inn, al, body, pop) {           // 斜めの帯。body で中身を描く
  const m = HAI.CAST[c], w = W * 1.25 + h; f.save(); f.globalAlpha = al; f.translate(W / 2, y); f.rotate(-0.055); const hh = h * inn; f.fillStyle = 'rgba(4,5,26,.55)'; f.fillRect(-w / 2, -hh / 2 - 10 * u, w, hh + 20 * u); f.beginPath(); f.rect(-w / 2, -hh / 2, w, hh); f.save(); f.clip();
  const g = f.createLinearGradient(-w / 2, 0, w / 2, 0); g.addColorStop(0, m.deep || '#1f5f1c'); g.addColorStop(0.45, ACC[c]); g.addColorStop(1, m.deep || '#1f5f1c'); f.fillStyle = g; f.fillRect(-w / 2, -hh / 2, w, hh); f.save(); f.globalAlpha = al * 0.5; f.fillStyle = '#fff'; f.beginPath(); for (let i = 0; i < 15; i++) { const s = ((i * 197 * u + T * (900 + i * 60) * u) % (w * 1.2)), yy = ((i * 47) % 100 / 100 - 0.5) * h, l = (60 + (i * 31) % 90) * u; if (!q.calm) f.rect(w * 0.6 - s, yy, l, 1.6 * u); } f.fill(); f.restore();
  backdrop(f, c, w, h, q.calm ? 0 : T); f.rotate(0.055); f.translate(-W / 2, -y); if (!pop) body(); f.restore();
  f.fillStyle = '#fff'; f.fillRect(-w / 2, -hh / 2 - 3 * u, w, 3 * u); f.fillRect(-w / 2, hh / 2, w, 3 * u); f.fillStyle = ACC[c]; f.fillRect(-w / 2, -hh / 2 - 8 * u, w, 4 * u); f.fillRect(-w / 2, hh / 2 + 4 * u, w, 4 * u); if (pop) { f.beginPath(); f.rect(-w / 2, -hh / 2 - h * inn, w, hh + h * inn); f.clip(); f.rotate(0.055); f.translate(-W / 2, -y); body(); } f.restore();   // 人の頭は、帯の上へはみ出して立つ
}
// セリフの札。1文字ずつ出る
function wrap(f, s, max) { if (f.measureText(s).width <= max) return [s]; const a = s.split(' '); if (a.length > 1) { const l = [a[0]]; for (const x of a.slice(1)) { const j = l[l.length - 1] + ' ' + x; if (f.measureText(j).width <= max) l[l.length - 1] = j; else l.push(x); } return l.flatMap(x => x.includes(' ') || f.measureText(x).width <= max ? [x] : wrap(f, x, max)); } const cut = [...s.matchAll(/[。、！？]+/g)].map(m => m.index + m[0].length).filter(n => n < s.length && n > s.length * 0.3 && f.measureText(s.slice(0, n)).width <= max).pop(); if (cut) return [s.slice(0, cut), ...wrap(f, s.slice(cut), max)]; let i = s.length; while (i > 1 && f.measureText(s.slice(0, i)).width > max) i--; if (/^[。、！？…〜ー」]/.test(s.slice(i))) i--; return [s.slice(0, i), ...wrap(f, s.slice(i), max)]; }
function plate(f, c, name, line, y, t0, al) {
  const p = seg(T, t0, 0.18); if (p <= 0) return; const z = (W < 600 && H > W ? 18.5 : 21) * Math.max(0.86, u), m = HAI.CAST[c]; f.font = `800 ${z}px ${FONT}`; const max = Math.min(W * 0.86, 620 * u) - z * 1.6, L = wrap(f, line, max), w = Math.min(max, Math.max(...L.map(l => f.measureText(l).width), z * 7)) + z * 1.8, h = L.length * z * 1.4 + z * 0.95; let n = Math.floor((T - t0 - 0.08) * 34);
  f.save(); f.globalAlpha = al * p; f.translate(W / 2, y); f.scale(1, outBack(p)); f.fillStyle = '#fffdf5'; f.strokeStyle = ACC[c]; f.lineWidth = 3.4 * u; f.beginPath(); f.moveTo(-w / 2 + 9 * u, -h / 2); f.lineTo(w / 2 + 9 * u, -h / 2); f.lineTo(w / 2 - 9 * u, h / 2); f.lineTo(-w / 2 - 9 * u, h / 2); f.closePath(); f.fill(); f.stroke();
  f.textBaseline = 'middle'; f.textAlign = 'left'; const nz = z * 0.72; f.font = `800 ${nz}px ${FONT}`; const nw = f.measureText(name).width + nz * 1.4; f.fillStyle = m.deep || '#1f5f1c'; f.fillRect(-w / 2 + 2 * u, -h / 2 - nz * 0.95, nw, nz * 1.55); f.fillStyle = '#fff'; f.fillText(name, -w / 2 + 2 * u + nz * 0.7, -h / 2 - nz * 0.15);
  f.fillStyle = '#2a1f4a'; f.font = `800 ${z}px ${FONT}`; L.forEach((l, i) => { const lw = f.measureText(l).width; if (n > 0) f.fillText(l.slice(0, n), -lw / 2, (i - (L.length - 1) / 2) * z * 1.4 + z * 0.12); n -= l.length; }); f.restore();
}
function cutin(f, t, t0, kind, end) {                // 帯＋人＋大きな字＋セリフ
  const c = q.char, tall = H > W, y = H * (tall ? 0.4 : 0.42), h = Math.min(tall ? W * 0.62 : H * 0.5, 330 * u), inn = outBack(seg(T, t0, 0.16)), al = 1 - seg(T, end - 0.2, 0.2), z = h / 88; if (inn <= 0) return;
  band(f, c, y, h, Math.min(1.04, inn), al, () => { const v = outBack(seg(T, t0 + 0.04, 0.26)); HAI.who(f, c, mix(-W * 0.3, W * (tall ? 0.235 : 0.27), v) + (q.calm ? 0 : (T - t0) * 5 * u), y + h * 0.62 + z * 13, z * 1.12, kind === 'riichi' ? 'point' : ['jump', 'cheer', 'dance', 'spin'][(q.n || 0) % 4], T - t0, t, kind === 'riichi' ? 'star' : 'joy', T > t0 + 0.4 && T < t0 + 1.6 ? 0.35 + 0.6 * Math.abs(Math.sin(t * 15)) : 0.7); }, true);
  const w = WORD[kind], fz = Math.min(h * 0.62, W * (tall ? 0.6 : 0.52) / (w.length - 1 + 0.62)); letters(f, w, W * (tall ? 0.655 : 0.64), y - h * 0.02, fz, INK[kind], t0 + 0.14, 0.14, '#1a0f38', al);
  if (kind === 'ron' && q.loser) loser(f, t, t0 + 0.75, y + h * 0.5, al); else if (kind === 'tsumo' && q.rest) others(f, t, t0 + 0.6, al);
  plate(f, c, q.name, q.line, y + h * 0.5 + (tall ? 50 : 34) * u, t0 + 0.5, al);
}
function loser(f, t, t0, y, al) {                    // ふりこんだ人の、がっくり
  const p = seg(T, t0, 0.22); if (p <= 0) return; const tall = H > W, r = (tall ? 47 : 40) * u, x = tall ? W * 0.8 : W * 0.88, yy = tall ? Math.min(H - r - 14, y + 186 * u) : H - r - 10 * u, m = HAI.CAST[q.loser.char], j = q.calm ? 0 : Math.sin(T * 60) * 2.2 * u * (1 - seg(T, t0, 0.8)); f.save(); f.globalAlpha = al * p; f.translate(mix(W + r * 2, x, outBack(p)) + j, yy); f.beginPath(); f.arc(0, 0, r, 0, TAU); f.fillStyle = '#27306e'; f.fill(); f.save(); f.clip(); f.fillStyle = 'rgba(140,160,255,.35)'; for (let i = 0; i < 7; i++) f.fillRect((i - 3) * r * 0.3 - 1, -r, 2.4 * u, r * (0.7 + (i % 3) * 0.25)); HAI.who(f, q.loser.char, 0, r * 1.75, r / 38, 'cry', T, t, 'worry', 0.8); f.restore(); f.lineWidth = 4 * u; f.strokeStyle = m.col; f.stroke();
  const z = 15.5 * Math.max(0.9, u); f.font = `800 ${z}px ${FONT}`; const L = wrap(f, q.loser.line, Math.min(W * 0.5, 250 * u)), w = Math.max(...L.map(l => f.measureText(l).width)) + z * 1.5, h = L.length * z * 1.35 + z * 0.8, bx = -r - 12 * u - w; f.fillStyle = '#e4e8ff'; f.beginPath(); if (f.roundRect) f.roundRect(bx, -h / 2, w, h, z * 0.7); else f.rect(bx, -h / 2, w, h); f.moveTo(bx + w - 1, -7 * u); f.lineTo(bx + w + 11 * u, 0); f.lineTo(bx + w - 1, 7 * u); f.fill(); f.fillStyle = '#27306e'; f.textAlign = 'center'; f.textBaseline = 'middle'; L.forEach((l, i) => f.fillText(l, bx + w / 2, (i - (L.length - 1) / 2) * z * 1.35 + 1)); f.restore();
}
function others(f, t, t0, al) {                      // ツモの時：ほかの3人が、そろってびっくり
  const tall = H > W, r = (tall ? 34 : 28) * u, y = tall ? H * 0.4 + Math.min(W * 0.62, 330 * u) * 0.5 + 178 * u : H - r - 8 * u; q.rest.forEach((c, i) => { const p = seg(T, t0 + i * 0.08, 0.2); if (p <= 0) return; f.save(); f.globalAlpha = al * p; f.translate(W / 2 + (i - (q.rest.length - 1) / 2) * r * 2.35, mix(H + r * 2, Math.min(y, H - r - 8), outBack(p)) - (q.calm ? 0 : Math.abs(Math.sin(T * 13 + i)) * 5 * u * (1 - seg(T, t0 + 0.4, 0.7)))); f.beginPath(); f.arc(0, 0, r, 0, TAU); f.fillStyle = '#27306e'; f.fill(); f.save(); f.clip(); HAI.who(f, c, 0, r * 1.75, r / 38, 'idle', T, t, 'worry', 0.9); f.restore(); f.lineWidth = 3 * u; f.strokeStyle = HAI.CAST[c].col; f.stroke(); f.restore(); });
}

// ---------- 場面ごとの流れ ----------
const YOMU = 2;                                     // セリフを読むために足している秒数
const at = (t, fn) => cues.push([t, fn]);
const slam = (t0, n, gap, x, y, p, col) => { for (let i = 0; i < n; i++) at(t0 + i * gap + 0.1, () => hit(i === n - 1 ? p : p * 0.5, i === n - 1 ? x : null, y, col)); };
function setup() {
  const k = q.kind, c = q.char, tall = H > W, yb = H * (tall ? 0.4 : 0.42), bx = W * (tall ? 0.655 : 0.64), a = ACC[c], S = q.snd;
  if (k === 'riichi') {
    len = 2.75 + YOMU; at(0, () => S.shu(0)); at(0.42, () => S.kira()); at(0.66, () => S.shu(1)); slam(0.8, 3, 0.14, bx, yb, 0.75, '#ffb52e'); at(1.2, () => { shards(bx, yb, 26, 430 * u, ['#fff', a, '#ffe27a'], ICON[c]); S.fan(0); }); at(1.24, () => S.talk(c, q.line)); at(1.86, () => { const [x, y] = q.mid; ring(x, y, 95 * u, '#fff', 0.8); shards(x, y, 12, 210 * u, ['#fff', '#ff5a7d'], 'star'); S.stick(); if (!q.calm) shake = Math.max(shake, 0.3); });
  } else if (k === 'ron' || k === 'tsumo') {
    const p0 = q.brief ? 0 : k === 'ron' ? 0.95 : 1.05, [x, y] = q.at; q.p0 = p0;
    if (!q.brief && k === 'ron') { at(0, () => S.rise()); at(0.34, () => { bolt(q.from[0], q.from[1], x, y, a); bolt(q.from[0], q.from[1], x, y, '#fff', 0.24, 0.7); flash(0.75); zoom = 1; S.bari(); }); at(0.46, () => { hit(1, x, y, '#ff4466'); ring(x, y, 120 * u, '#fff', 1.2); shards(x, y, 34, 520 * u, ['#fff', '#ffe27a', '#ff4466', a], ICON[c]); }); }
    if (!q.brief && k === 'tsumo') { at(0, () => S.rise()); at(0.5, () => { hit(1, x, y, '#ffd23c'); ring(x, y, 130 * u, '#fff', 1.3); flash(0.7); zoom = 0.7; shards(x, y, 40, 560 * u, ['#fff', '#ffe27a', '#ffd23c', a], ICON[c]); }); at(0.62, () => S.kira()); }
    at(p0, () => S.shu(1)); slam(p0 + 0.14, 2, 0.14, bx, yb, 1, k === 'ron' ? '#ff4466' : '#ffd23c'); at(p0 + 0.42, () => { flash(0.35); shards(bx, yb, 34, 540 * u, ['#fff', a, '#ffe27a'], ICON[c]); S.fan(1); }); at(p0 + 0.52, () => S.talk(c, q.line)); if (q.loser) at(p0 + 1.0, () => S.gan());
    len = p0 + 2.3 + YOMU; if (q.rank) { q.r0 = p0 + 1.35; at(q.r0 + 0.1, () => { hit(0.9, bx, yb, '#ffe27a'); shards(bx, yb, 24, 480 * u, ['#ffe27a', '#fff'], 'star'); }); len = p0 + 2.8 + YOMU; }
    if (q.yaku) { const n = [...q.yaku].length, y0 = p0 + 2.3 + YOMU, g = Math.min(0.26, 1.5 / n); q.y0 = y0; q.yg = g; at(y0, () => { S.rise(); }); for (let i = 0; i < n; i++) at(y0 + 0.5 + i * g + 0.1, () => { hit(0.55, W / 2, H * 0.44, '#ffd23c'); if (i % 2 === 0) bolt(rnd(0, W), 0, W / 2 + rnd(-0.25, 0.25) * W, H * 0.44, i % 4 ? '#ffe27a' : '#ff8fb1'); }); const e = y0 + 0.5 + n * g + 0.3; q.y1 = e; at(e + 0.1, () => { hit(1, W / 2, H * 0.44, '#ff5a7d'); flash(0.8); zoom = 0.8; S.fan(2); shards(W / 2, H * 0.44, 60, 700 * u, ['#ff8fb1', '#ffe27a', '#9be15d', '#8fd3ff', '#d6a8ff'], 'star'); }); len = e + 1.7 + YOMU; }
  } else {
    const kan = k === 'kan', R = (kan ? 92 : 70) * u; q.at = [clamp(q.at[0], R * 1.6, W - R * 1.65), Math.max(q.at[1], R * 1.35)]; const [x, y] = q.at; len = kan ? 1.45 : 1; at(0, () => S.shu(1)); at(0.17, () => { hit(kan ? 0.8 : 0.4, x, y, INK[k][1]); shards(x, y, kan ? 28 : 14, (kan ? 430 : 300) * u, ['#fff', INK[k][1], a], ICON[c]); S.kachi(kan ? 4 : 3); if (kan) { bolt(x, -10, x, y, INK.kan[1]); S.bari(); } });
  }
  cues.sort((p, r) => p[0] - r[0]);
}
function start(o) { stop(); q = o; T = 0; len = 9; q.wait = true; }
function stop() { q = null; T = 0; cues = []; bits = []; rings = []; bolts = []; shake = zoom = white = 0; cam.x = cam.y = 0; cam.z = 1; }
function done() { const e = q && q.end; stop(); if (e) e(); }
function skip() { if (q && T > (q.kind === 'riichi' ? 0.3 : 0.7) && api.big) { done(); return true; } return false; }

function step(dt, f, w, h, t) {
  if (!q) return; W = w; H = h; u = clamp(Math.min(W / 390, H / (H > W ? 640 : 430)), 0.72, 1.9); if (q.wait) { q.wait = false; setup(); } T += dt * (q.fast ? 1.7 : 1); while (cues.length && T >= cues[0][0]) { cues.shift()[1](); if (!q) return; } if (T >= len) { done(); return; }
  const k = q.kind, big = api.big, end = q.y0 || len, [ax, ay] = q.at || q.mid; f.save();
  if (big) { f.globalAlpha = Math.min(seg(T, 0, 0.12), 1 - seg(T, len - 0.2, 0.2)); f.fillStyle = k === 'riichi' ? 'rgba(6,7,34,.6)' : 'rgba(6,5,28,.76)'; f.fillRect(0, 0, W, H); f.globalAlpha = 1; }
  if (k === 'riichi') {
    const tall = H > W, y = H * (tall ? 0.4 : 0.42); rush(f, W / 2, y, 0.3 * (1 - seg(T, 0.7, 0.4))); if (T < 0.7) { const a = seg(T, 0.05, 0.1), bh = Math.min(tall ? W * 0.27 : H * 0.24, 140 * u), z = bh / 24; band(f, q.char, y, bh, outCubic(a), 1, () => { HAI.who(f, q.char, W / 2 + (q.calm ? 0 : (0.35 - T) * 40 * u), y + z * 69, z, 'idle', T, 1, 'n', 0); }); const v = seg(T, 0.36, 0.3); if (v > 0 && v < 1) glint(f, W / 2 + z * 13, y - z * 3, bh * 0.75 * Math.sin(v * Math.PI)); }
    else cutin(f, t, 0.66, 'riichi', len);
    if (T > 1.5) { const v = seg(T, 1.5, 0.36), [x, y1] = q.mid, a = 1 - seg(T, len - 0.2, 0.2), s = mix(3, 1.25, v) * u; if (T < 2.3) { f.save(); f.globalAlpha = a * Math.min(1, v * 3); f.translate(x, mix(-60, y1, v * v)); f.rotate((1 - v) * 9); f.scale(s, s); f.fillStyle = '#fff'; f.strokeStyle = '#2a1f4a'; f.lineWidth = 1.5; f.beginPath(); if (f.roundRect) f.roundRect(-38, -4.5, 76, 9, 4); else f.rect(-38, -4.5, 76, 9); f.fill(); f.stroke(); f.fillStyle = '#ff3d5e'; f.beginPath(); f.arc(0, 0, 2.9, 0, TAU); f.fill(); f.restore(); } }
  } else if (k === 'ron' || k === 'tsumo') {
    if (T < q.p0 + 0.12) {
      if (k === 'ron') { const g = f.createRadialGradient(ax, ay, 0, ax, ay, 90 * u); g.addColorStop(0, 'rgba(255,240,170,.95)'); g.addColorStop(1, 'rgba(255,240,170,0)'); f.globalAlpha = seg(T, 0.05, 0.25); f.fillStyle = g; f.fillRect(ax - 90 * u, ay - 90 * u, 180 * u, 180 * u); f.globalAlpha = 1; if (T > 0.44) rays(f, ax, ay, '#ff8fa3', 0.28); else rush(f, ax, ay, 0.35); const s = T < 0.46 ? 26 + 10 * seg(T, 0, 0.4) : mix(36, 74, outBack(seg(T, 0.46, 0.2))); HAI.draw(f, q.tile, ax, ay, Math.round(s * u), { rot: T > 0.46 ? -0.12 : 0 }); }
      else { const v = seg(T, 0.1, 0.4), g = f.createLinearGradient(ax - 70 * u, 0, ax + 70 * u, 0); g.addColorStop(0, 'rgba(255,220,110,0)'); g.addColorStop(0.5, 'rgba(255,238,170,.85)'); g.addColorStop(1, 'rgba(255,220,110,0)'); f.globalAlpha = seg(T, 0, 0.2); f.fillStyle = g; f.fillRect(ax - 70 * u, 0, 140 * u, ay + 30 * u); f.globalAlpha = 1; if (T > 0.5) rays(f, ax, ay, '#ffe27a', 0.34); else rush(f, ax, ay, 0.35, '#ffe27a'); if (v > 0) { const s = Math.round(mix(150, 78, v) * u); f.save(); f.translate(ax, mix(-150 * u, ay, v * v)); f.rotate((1 - v) * 7); f.scale(v < 1 ? Math.max(0.12, Math.abs(Math.cos((1 - v) * 9))) : 1, 1); HAI.draw(f, v < 0.45 ? -1 : q.tile, 0, 0, s); f.restore(); } }
    }
    if (T >= q.p0 && T < end) { rays(f, W / 2, H * 0.42, k === 'ron' ? '#ff4466' : '#ffd23c', 0.2 * (1 - seg(T, end - 0.2, 0.2))); cutin(f, t, q.p0, k, end); }
    if (q.r0 && T > q.r0) { const tall = H > W, h2 = Math.min(tall ? W * 0.62 : H * 0.5, 330 * u); letters(f, q.rank + '！', W * 0.6, H * (tall ? 0.4 : 0.42) - h2 * 0.62, Math.min(62 * u, W * 0.6 / (q.rank.length + 0.6)), INK.rank, q.r0, 0.07, '#7a1020', 1 - seg(T, len - 0.2, 0.2)); }
    if (q.y0 && T >= q.y0) {                          // 役満：役の名前を1字ずつ
      const al = Math.min(seg(T, q.y0, 0.25), 1 - seg(T, len - 0.25, 0.25)), y = H * 0.44, n = [...q.yaku].length, rows = H > W && n > 4 ? [q.yaku.slice(0, Math.ceil(n / 2)), q.yaku.slice(Math.ceil(n / 2))] : [q.yaku], fz = Math.min(H * 0.26 / (rows.length > 1 ? 1.35 : 1), W * 0.9 / Math.max(...rows.map(r => r.length))); f.globalAlpha = al * 0.88; f.fillStyle = '#05031a'; f.fillRect(0, 0, W, H); f.globalAlpha = 1; ['#ff8fb1', '#ffe27a', '#8fd3ff'].forEach((c, i) => rays(f, W / 2, y, c, al * (T > q.y1 ? 0.3 : 0.12), 9, 0.4, i * TAU / 27)); rush(f, W / 2, y, al * 0.35, '#ffe27a');
      let d = 0; rows.forEach((r, i) => { letters(f, r, W / 2, y + (i - (rows.length - 1) / 2) * fz * 1.12, fz, INK.yaku, q.y0 + 0.5 + d * q.yg, q.yg, '#3a0a30', al); d += r.length; });
      if (T > q.y1) { letters(f, '役満！', W / 2, y - fz * (rows.length > 1 ? 1.75 : 1.05), Math.min(W * 0.2, H * 0.15), INK.ron, q.y1, 0.05, '#fff6d8', al); const s = Math.min(W / 390, H / 560) * 1.15; HAI.who(f, q.char, W / 2, Math.min(H - 12, y + fz * (rows.length > 1 ? 1.2 : 0.7) + 150 * s), 1.25 * s * outBack(seg(T, q.y1, 0.25)), 'dance', T, t, 'joy', 0.6); if (q.yline) plate(f, q.char, q.name, q.yline, Math.min(H - 40 * u, y + fz * (rows.length > 1 ? 1.2 : 0.7) + 185 * s), q.y1 + 0.25, al); }
    }
  } else {                                           // ポン・チー・カン
    const kan = k === 'kan', p = outBack(seg(T, 0, 0.16)), al = 1 - seg(T, len - 0.18, 0.18), R = (kan ? 92 : 70) * u, ink = INK[k]; if (kan) { f.globalAlpha = 0.45 * Math.min(1, T * 8) * al; f.fillStyle = '#080624'; f.fillRect(0, 0, W, H); rays(f, ax, ay, ink[1], 0.25 * al); }
    f.save(); f.globalAlpha = al; f.translate(ax, ay); f.scale(p, p); f.rotate(-0.06); f.beginPath(); for (let i = 0; i < 28; i++) { const a = i / 28 * TAU, r = i % 2 ? R : R * (1.32 + 0.16 * Math.sin(i * 5.3)); f.lineTo(Math.cos(a) * r * 1.4, Math.sin(a) * r * 0.86); } f.closePath(); f.fillStyle = '#fff'; f.lineWidth = 7 * u; f.strokeStyle = ink[2]; f.stroke(); f.fill(); f.save(); f.clip(); f.globalAlpha = al * 0.55; f.fillStyle = ACC[q.char]; f.fillRect(-R * 2, -R * 2, R * 4, R * 4); f.globalAlpha = al * 0.9; backdrop(f, q.char, R * 4, R * 1.7, q.calm ? 0 : T); f.restore(); f.restore();
    f.save(); f.globalAlpha = al; const z = R / 58; HAI.who(f, q.char, ax - R * 0.98, ay + R * 0.72, z * p, 'point', T, t, 'star', 0.8); f.restore();
    letters(f, WORD[k], ax + R * 0.42, ay - R * 0.2, R * 0.72, ink, 0.03, 0.05, '#1a0f38', al); const n = q.tiles.length, tw = Math.round(R * (n > 3 ? 0.36 : 0.4)), v = seg(T, 0.05, 0.13); q.tiles.forEach((x, i) => { const o = (i - (n - 1) / 2) * (tw + 1), far = (1 - v) * (i - (n - 1) / 2 || 0.3) * R * 1.6; f.save(); f.globalAlpha = al * v; HAI.draw(f, x, ax + R * 0.42 + o + far, ay + R * 0.52, tw); f.restore(); });
  }
  // 粒・輪・稲妻・白い光は、いちばん上
  bits = bits.filter(b => (b.t += dt) < b.life); for (const b of bits) { b.vx *= 1 - dt * 2.4; b.vy = b.vy * (1 - dt * 2.4) + 520 * u * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt; f.save(); f.globalAlpha = Math.min(1, (1 - b.t / b.life) * 2); f.translate(b.x, b.y); f.rotate(b.a); icon(f, b.kind, b.r, b.col); f.restore(); }
  f.globalCompositeOperation = 'lighter'; rings = rings.filter(r => (r.t += dt) < 0.45); for (const r of rings) { const v = r.t / 0.45; f.globalAlpha = (1 - v) * 0.85; f.strokeStyle = r.col; f.lineWidth = Math.max(0.5, 15 * u * r.w * (1 - v)); f.beginPath(); f.arc(r.x, r.y, r.r * outCubic(v), 0, TAU); f.stroke(); }
  f.lineJoin = 'round'; f.lineCap = 'round'; bolts = bolts.filter(b => (b.t += dt) < b.life); for (const b of bolts) { const v = 1 - b.t / b.life; for (const [w2, a, c] of [[20, 0.2, b.col], [9, 0.5, b.col], [3.2, 1, '#fff']]) { f.globalAlpha = a * v; f.strokeStyle = c; f.lineWidth = w2 * u * b.w; f.beginPath(); b.p.forEach((p, i) => i ? f.lineTo(p[0], p[1]) : f.moveTo(p[0], p[1])); f.stroke(); } }
  f.globalCompositeOperation = 'source-over'; if (white > 0.02) { f.globalAlpha = white; f.fillStyle = '#fff'; f.fillRect(-20, -20, W + 40, H + 40); } white = Math.max(0, white - dt * 6); f.restore(); f.globalAlpha = 1;
  shake = Math.max(0, shake - dt * 3.4); zoom = Math.max(0, zoom - dt * 3); const s = shake * shake * 13 * u; cam.x = Math.sin(T * 97) * s; cam.y = Math.cos(T * 83) * s; if (q.calm) zoom = 0; cam.z = 1 + zoom * zoom * 0.09 + shake * 0.02; cam.ox = ax; cam.oy = ay;
}
const api = { start, step, stop, skip, cam, get on() { return !!q; }, get big() { return !!q && (q.kind === 'riichi' || q.kind === 'ron' || q.kind === 'tsumo'); }, get seat() { return q ? q.s : -1; }, get t() { return T; }, get len() { return len; } };
return api;
})();
