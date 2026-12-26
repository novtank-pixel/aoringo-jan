// あおりんご まーじゃんナイト — 画面と操作
// 役と点＝yaku.js、対局の進行＝engine.js、部屋と通信＝room.js、牌と人の絵＝hai.js、文＝words.js
(() => {
'use strict';
const VER = 14, OSOI = 60000, API_WEB = 'https://script.google.com/macros/s/AKfycbweqHcJ1h8VWSUajkLBRH2KvP8agJP1dnTV05ad05KDpI6vwYaKNQoa1eOixhgdYApe5A/exec';                         // API_WEB＝公開した時の中継係の宛先（空の間は、公開ページでは練習だけ）
const DEV = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), API = DEV ? '/api' : API_WEB;
const E = JAN, J = JYAKU, CAST = HAI.CAST, TAU = Math.PI * 2, R = HAI.R, $ = id => document.getElementById(id);
const calm = !!(window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const btn = (cls, text, f) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', () => { snd.tap(); f(b); }); return b; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, u) => a + (b - a) * u, rnd = (a, b) => a + Math.random() * (b - a), outCubic = u => 1 - Math.pow(1 - u, 3), outBack = u => 1 + 2.7 * Math.pow(u - 1, 3) + 1.7 * Math.pow(u - 1, 2);
const now = () => performance.now();

// ---------- 端末に残すもの ----------
const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }, store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 保存できなくても遊べる */ } };
const newId = () => { const a = new Uint32Array(2); crypto.getRandomValues(a); return a[0].toString(36) + a[1].toString(36); };
const NARABI = [0, 1, 3, 4, 2, 5, 6];   // キャラ選びで並べる順（番号そのものは保存と通信に使うので変えない）
const P = Object.assign({ id: newId(), name: '', char: 0, bgm: true, se: true, hint: true, fast: false, full: true, len: 4, level: 1 }, load('aojan_me', {}));
if (DEV) { const q = new URLSearchParams(location.search); if (q.get('id')) { P.id = q.get('id'); P.name = q.get('id'); P.char = +(q.get('char') || 0); P.test = true; } }   // 手元の確認：1台で何人分もまねる
if (!P.name) { try { P.name = (localStorage.getItem('aoringo_name_v1') || '').trim().slice(0, 8); } catch (e) { /* なし */ } }
const save = () => { if (!P.test) store('aojan_me', P); }; save();

// ---------- 音 ----------
let ac = null;
function audio() { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); AOBGM.start(ac); AOBGM.set('lantern'); AOBGM.on(P.bgm); } catch (e) { return; } } if (ac.state === 'suspended') ac.resume(); }
addEventListener('pointerdown', audio, true); addEventListener('pointerdown', e => { if (e.target.closest('button,.pop.on')) return; if (HANABI.showing) HANABI.skip(); else WAZA.skip(); });
let mixer = null; function bus() { if (!mixer) { mixer = ac.createDynamicsCompressor(); mixer.threshold.value = -14; mixer.ratio.value = 6; mixer.connect(ac.destination); } return mixer; }   // 音が重なっても割れないようにする
function tone(f, d, v, delay = 0, type = 'sine', to = f) { if (!ac || !P.se || document.hidden) return; const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(bus()); o.start(t); o.stop(t + d + 0.03); }
let nb = null; function tick(f, d, v, delay = 0) { if (!ac || !P.se || document.hidden) return; if (!nb) { nb = ac.createBuffer(1, 4410, 44100); const a = nb.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; } const t = ac.currentTime + delay, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 2.4; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(b); b.connect(g); g.connect(bus()); s.start(t); s.stop(t + d); }
function swish(f0, f1, d, v, delay = 0) { if (!ac || !P.se || document.hidden) return; tick(1000, 0.001, 0.0002); const t = ac.currentTime + delay, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.loop = true; b.type = 'bandpass'; b.Q.value = 1.3; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + d * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(b); b.connect(g); g.connect(bus()); s.start(t); s.stop(t + d + 0.02); }
const hz = n => 440 * Math.pow(2, (n - 69) / 12), seq = (l, d, v, type) => l.forEach((n, i) => tone(hz(n), 0.32, v, i * d, type || 'triangle'));
const snd = {
  tap: () => tick(2600, 0.035, 0.22), pick: () => tick(3200, 0.03, 0.16), draw: () => tick(1900, 0.04, 0.12), cut: () => { tick(2100, 0.05, 0.55); tone(620, 0.05, 0.07, 0, 'sine', 380); },
  turn: () => { tone(880, 0.12, 0.05); tone(1318, 0.18, 0.05, 0.09); }, ask: () => { tone(1046, 0.1, 0.07, 0, 'triangle'); tone(1396, 0.16, 0.07, 0.1, 'triangle'); },
  call: () => { tick(900, 0.09, 0.6); tone(440, 0.14, 0.12, 0, 'triangle', 660); }, riichi: () => seq([64, 69, 73, 76, 81], 0.07, 0.1), win: () => { seq([72, 76, 79, 84, 79, 84, 88], 0.09, 0.12); tone(hz(48), 0.7, 0.14, 0.02, 'triangle'); }, big: () => { seq([60, 67, 72, 76, 79, 84, 88, 91, 96], 0.1, 0.13); tone(hz(36), 1.4, 0.18, 0, 'triangle'); },
  draws: () => seq([67, 64, 60], 0.16, 0.08), deal: () => { for (let i = 0; i < 6; i++) tick(1700 + i * 130, 0.04, 0.25, i * 0.06); }, stamp: () => { tone(1174, 0.09, 0.06); tone(1568, 0.12, 0.05, 0.07); }, bang: () => { tone(150, 0.35, 0.06, 0, 'triangle', 45); },
  up: () => tone(rnd(620, 760), 0.62, 0.016, 0, 'sine', rnd(1700, 2100)), boom: (r, k) => { const v = clamp(r * 0.55, 0.08, 0.24); tone(135, 0.55, v, 0, 'triangle', 38); tick(420, 0.22, v * 2.2, 0.01); if (k === 'spark' || k === 'willow') for (let i = 0; i < 9; i++) tick(rnd(3200, 5200), 0.03, 0.1, 0.35 + i * 0.07 + rnd(0, 0.05)); },
  // 演出（waza.js）の音： don＝たたきつけ shu＝風を切る rise＝ためる bari＝稲妻 kira＝きらり stick＝棒が落ちる fan＝決め gan＝がっくり kachi＝牌が合わさる talk＝人ごとの声の高さで、しゃべる音
  don: p => { tone(150, 0.42, 0.3 * p, 0, 'triangle', 32); tone(70, 0.5, 0.26 * p, 0, 'sine', 28); tick(260, 0.1, 1.3 * p); tick(1500, 0.05, 0.6 * p); }, shu: n => { swish(n ? 500 : 300, n ? 5200 : 2600, n ? 0.22 : 0.34, 0.34); }, rise: () => { swish(240, 4200, 0.46, 0.4); tone(90, 0.46, 0.05, 0, 'sawtooth', 520); },
  bari: () => { for (let i = 0; i < 7; i++) tick(rnd(1400, 5200), 0.045, rnd(0.5, 0.9), i * 0.028); tone(1100, 0.3, 0.05, 0, 'sawtooth', 48); swish(5000, 300, 0.4, 0.4, 0.03); }, kira: () => [96, 100, 103, 108].forEach((n, i) => tone(hz(n), 0.4, 0.035, i * 0.045)), stick: () => { tone(1760, 0.2, 0.09, 0, 'triangle'); tone(2637, 0.3, 0.05, 0.01); tick(3400, 0.05, 0.5); },
  fan: n => { const l = [[45, 52, 57, 64], [48, 55, 60, 64, 67, 72], [48, 55, 60, 64, 67, 72, 76, 79]][n]; l.forEach((m, i) => { tone(hz(m), 0.75, 0.075, 0, i % 2 ? 'triangle' : 'sawtooth'); tone(hz(m + 12), 0.5, 0.03, 0.12 + i * 0.05, 'triangle'); }); }, gan: () => [58, 57, 56, 51].forEach((n, i) => tone(hz(n), i > 2 ? 0.6 : 0.2, 0.09, i * 0.15, 'triangle', i > 2 ? hz(46) : hz(n))), kachi: n => { for (let i = 0; i < n; i++) tick(2300 + i * 200, 0.05, 0.6, i * 0.028); },
  talk: (c, text) => { const m = CAST[c], n = Math.min(12, Math.ceil(text.length / 1.7)); for (let i = 0; i < n; i++) { const f = m.voice * (c === 0 ? 1.5 : 1) * Math.pow(2, [0, 3, -2, 5, 1, 4][(i * 5 + text.charCodeAt(i % text.length)) % 6] / 12); tone(f, 0.075, m.wave === 'square' ? 0.03 : 0.055, i * 0.068, m.wave, f * 1.1); } },
  yaku: i => tone(hz(76 + [0, 2, 4, 7, 9, 12, 14, 16][i % 8]), 0.2, 0.07, 0, 'triangle'),
};

// ---------- 部屋と対局 ----------
let room = ROOM.fresh(), pos = 0, pred = [], screen = 'title', me = -1, sentQ = -1, sel = null, mode = '', tip = null, holdUntil = 0, thinkQ = '', thinkAt = 0, waitKey = '', waitAt = 0, resShown = 0, lastNet = 0, hiddenHint = -1;
const link = new ROOM.Link(API, { log: () => { if (link.local && link.log.length > 1) store('aojan_solo', { at: Date.now(), log: link.log }); }, net: (ok, why) => { $('net').classList.toggle('on', !ok); if (why === 'room') { toast('この部屋は、もう片付けられました'); leave(); } } });
const S = () => room.S, mySeat = () => S() ? S().seats.findIndex(s => s.id === P.id) : -1, rel = s => (s - Math.max(0, me) + 4) % 4;
const label = s => { const x = S().seats[s]; return x.cpu ? CAST[x.char].name : x.name; };
const isAuto = s => S().seats[s].cpu || S().seats[s].away;

function reset() { room = ROOM.fresh(); pos = 0; pred = []; sentQ = -1; sel = null; mode = ''; tip = null; resShown = 0; fx.fly = null; fx.cut = null; fx.bub = []; thinkQ = ''; holdUntil = 0; HANABI.stop(); WAZA.stop(); }
function rebuild() {                                 // はじめから流し直して、今のところまで一気に進める
  room = ROOM.fresh(); pos = 0; pred = []; catchUp(); sentQ = -1; sel = null; mode = ''; tip = null; fx.fly = null;
}
function catchUp() { while (pos < link.log.length) { if (S()) { let a; while ((a = E.auto(S()))) E.apply(S(), a); S().out = []; } ROOM.feed(room, link.log[pos++]); } if (S()) S().out = []; thinkQ = ''; key = ''; }
let key = '';
function pump() {                                    // 1こまごとに呼ばれる。演出の合間に、出来事を1つずつ進める
  if (screen !== 'lobby' && screen !== 'game') return; const t = now();
  while (pred.length && pos < link.log.length) { const ev = link.log[pos]; if (ev[0] === 'M') { stamp(ev); pos++; continue; } if (ROOM.same(ev, pred[0])) { pred.shift(); pos++; } else { rebuild(); break; } }
  if (link.log.length - pos > 7 && !link.local) { catchUp(); }
  if (t >= holdUntil && !WAZA.big && !(document.hidden && link.local)) {
    const s = S(), a = s && s.phase !== 'over' ? E.auto(s) : null; if (s && s.phase === 'over' && screen === 'game' && me >= 0 && !$('fin').classList.contains('on')) { $('res').classList.remove('on'); fin(); }
    if (a) {
      const k = s.no + '/' + s.q + '/' + a[1]; if (thinkQ !== k) { thinkQ = k; const mine = a[1] === me; let d = a[2] === 'p' || a[2] === 'n' ? 0 : s.phase === 'claim' ? 380 : mine ? 420 : 560 + (s.level ? rnd(0, 380) : rnd(0, 260)); if (P.fast) d *= 0.4; thinkAt = t + d; }
      if (t >= thinkAt) { E.apply(s, a); show(); }
    } else if (!pred.length && pos < link.log.length) { const ev = link.log[pos++]; if (ev[0] === 'M') stamp(ev); else { const had = !!S(); ROOM.feed(room, ev); if (!had && S()) begin(); show(); } }
  }
  sync();
}
function act(ev, predict) {                          // 自分の操作。1人で決められる場面では、返事を待たずに先に進めて見せる
  if (link.local) { link.send(ev); return; }
  if (predict && S() && !pred.length && pos >= link.log.length) { const c = S(); if (E.apply(c, ev)) { pred.push(ev); show(); } } link.send(ev);
}
function play(k, a, b) {                             // 牌を切る・鳴くなど
  const s = S(); if (!s || sentQ === s.q) return; const ev = [s.q, me, k]; if (a != null) ev.push(a); if (b != null) ev.push(b); sentQ = s.q; sel = null; mode = ''; tip = null;
  const others = s.phase === 'claim' ? Object.keys(s.pend).some(x => +x !== me && !s.ans[x] && !isAuto(+x)) : s.phase === 'end'; act(ev, !others); key = '';
}

// ---------- 起きたことを、絵と音にする ----------
function hold(ms) { holdUntil = Math.max(holdUntil, now() + (P.fast ? ms * 0.55 : ms)); }
function show() {
  const s = S(); if (!s) return; me = mySeat();
  for (const o of s.out) {
    if (o.e === 'deal') { WAZA.stop(); fx.deal = now(); fx.cut = { text: kyokuName(s), t0: now(), dur: 1300 }; snd.deal(); hold(1300); AOBGM.set('walk'); resShown = 0; $('res').classList.remove('on'); }
    else if (o.e === 'draw') { snd.draw(); if (o.s === me && !s.seats[me].away) { fx.drawn = now(); snd.turn(); } hold(o.s === me ? 60 : 120); }
    else if (o.e === 'discard' || o.e === 'riichi') {
      fx.fly = { s: o.s, t: o.t, t0: now(), from: o.s === me ? lastXY : null }; snd.cut(); hold(300);
      if (o.e === 'riichi') { const line = say('riichi', o.s); waza('riichi', o.s, { line, end: () => { if (screen === 'game') bubble(o.s, line, 2400); } }); AOBGM.set('castle'); AOBGM.drums(1); }
    } else if (o.e === 'call') { const k = o.k === 'pon' || o.k === 'chi' ? o.k : 'kan', ms = s.meld[o.s], m = (o.k === 'kakan' && ms.filter(x => x.add != null).pop()) || ms[ms.length - 1]; waza(k, o.s, { at: callXY(o.s), tiles: m ? m.t.slice() : [] }); bubble(o.s, say(k, o.s), 3900); hold(k === 'kan' ? 1300 : 850); }
    else if (o.e === 'away') toast(label(o.s) + 'さんは「おまかせ」中です'); else if (o.e === 'back') toast(label(o.s) + 'さんがもどりました');
    else if (o.e === 'end') {
      const r = o.r; mode = ''; sel = null;
      if (r.wins) { const top = r.wins.some(w => w.v.yakuman); AOBGM.set('star'); AOBGM.drums(top ? 2 : 1); win(r, 0); }
      else { fx.cut = { text: r.name, t0: now(), dur: 1500 }; snd.draws(); hold(1500); }
      resShown = -1;
    } else if (o.e === 'over') { resShown = 0; $('res').classList.remove('on'); fin(); }
  }
  s.out = []; key = '';
}
// 演出（waza.js）を始める。人の場所・セリフ・音をそろえて渡す
const pickAt = s => S().no * 7 + S().q + s * 3, say = (k, i) => pick(WORDS[k][S().seats[i].char], pickAt(i));
function seatXY(i) { const { x, y, t } = L.tb, h = t / 2, u = t / 390, [sx, sy] = CORNER[rel(i)]; return [x + (sx > 0 ? 89 * u : -h + 30 * u), y + (sy > 0 ? 91 * u : -h + 32 * u)]; }
function callXY(i) { const { x, y, t } = L.tb, u = t / 390, [a, b] = [[0, 118], [92, 0], [0, -112], [-92, 0]][rel(i)]; return [clamp(x + a * u, 128 * u, W - 128 * u), y + b * u]; }
function waza(kind, i, o) { const s = S(), c = s.seats[i].char; fx.cut = null; WAZA.start({ kind, s: i, char: c, name: label(i), n: s.no + i, from: seatXY(i), mid: [L.tb.x, L.tb.y], fast: P.fast, calm, snd, ...o }); }
function win(r, n) {                                 // あがり：人ごとに順番に見せて、最後に花火へ
  const s = S(), w = r.wins[n], v = w.v, c = s.seats[w.s].char, ron = r.from >= 0, big = v.rank && !v.yakuman, line = big ? say('big', w.s) : say(ron ? 'ron' : 'tsumo', w.s), lf = ron ? s.seats[r.from].char : 0;
  waza(ron ? 'ron' : 'tsumo', w.s, { line, brief: n > 0, at: ron ? (fx.last ? fx.last.slice() : seatXY(r.from)) : [L.tb.x, L.tb.y], tile: w.win, rank: big ? v.rank : '', yaku: v.yakuman ? v.yaku[0][0] : '', yline: WORDS.yakuman[c], loser: ron && !n ? { char: lf, line: say('hit', r.from) } : null, rest: ron ? null : s.seats.map(x => x.char).filter((_, i) => i !== w.s),
    end: () => { if (screen !== 'game' || !S() || S().result !== r) return; if (n + 1 < r.wins.length) win(r, n + 1); else hanabi(r, 0.05); } });
}
// あがった時の花火大会。手が高いほど、長くにぎやかになる（絵と音だけで、進行には関わらない）
function hanabi(r, wait) {
  const s = S(), best = r.wins.reduce((a, w) => w.v.pay > a.v.pay ? w : a), v = best.v, level = v.yakuman ? 3 : ({ 満貫: 1, 跳満: 1 })[v.rank] || (v.rank ? 2 : 0), won = r.wins.map(w => w.s), nm = won.length > 2 ? '3人そろって' : won.map(i => label(i) + 'さん').join('と') + 'の';
  HANABI.start({ wait, level, fast: P.fast, calm, col: CAST[s.seats[best.s].char].col, cast: s.seats.map((x, i) => ({ char: x.char, win: won.includes(i) })), title: nm + (level ? (v.yakuman ? ' 役満' : ' ' + v.rank) + '大花火！' : ' 花火！'), up: snd.up, bang: snd.boom, end: () => { if (level && screen === 'game') burst(1); } });
}
const pick = (l, n) => l[Math.abs(n) % l.length], kyokuName = s => '東南西北'[E.roundWind(s)] + '一二三四'[s.kyoku % 4] + '局';
function bubble(s, text, dur) { fx.bub = fx.bub.filter(b => b.s !== s); fx.bub.push({ s, text, t0: now(), dur }); }
function stamp(ev) { const s = S(); if (screen !== 'game' || !s) return; const i = s.seats.findIndex(x => x.id === ev[1]); if (i >= 0 && WORDS.stamps[ev[2]]) { bubble(i, WORDS.stamps[ev[2]], 3600); snd.stamp(); } }
let toastT = 0; function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2600); }

// ---------- 画面の大きさ ----------
const cv = $('cv'), g = cv.getContext('2d'), fv = $('fx'), f = fv.getContext('2d'); let W = 0, H = 0, D = 1, L = null, PAD = false; const fx = { fly: null, cut: null, last: null, bub: [], deal: 0, drawn: 0 }; let lastXY = null;
function size() {
  W = innerWidth; H = innerHeight; PAD = HAI.pad(); D = Math.min(devicePixelRatio || 1, 3); if (W * H * D * D > 4.2e6) D = Math.sqrt(4.2e6 / (W * H)); for (const c of [cv, fv]) { c.width = Math.round(W * D); c.height = Math.round(H * D); }
  const p = getComputedStyle($('safe')), T = parseFloat(p.paddingTop) || 0, Rr = parseFloat(p.paddingRight) || 0, B = parseFloat(p.paddingBottom) || 0, Lf = parseFloat(p.paddingLeft) || 0, tall = H > W * 1.05; let tw;
  if (tall) {
    const w = Math.min(W, PAD ? 900 : 620), x = (W - w) / 2, bar = PAD ? 62 : 42, stat = PAD ? 38 : 24, ac2 = PAD ? 78 : 52, room2 = H - T - B - bar - stat - ac2 - 10; tw = Math.min((w - 18) / 7.5, PAD ? 96 : 60); let tb = room2 - 2 * (tw * R + 5);
    while (tb < Math.min(w, PAD ? 640 : 560) && tw > 38) { tw -= 0.5; tb = room2 - 2 * (tw * R + 5); } const t = Math.min(w, tb); const gap = Math.max(0, (room2 - t - 2 * (tw * R + 5)) / 2);
    L = { tall, tb: { x: W / 2, y: T + bar + gap + t / 2, t }, bar: [x, T, w, bar], stat: [x, T + bar + gap * 1.4 + t + 1, w, stat], act: [x, T + bar + gap * 1.4 + t + stat, w, ac2], hand: { x: W / 2, y: H - B - 8 - 2 * (tw * R + 5), w, tw } };
  } else {
    const t = Math.min(H - T - B - 4, (W - Lf - Rr) * 0.56), x0 = Lf + t + 8, w = W - Rr - x0 - 6, bar = PAD ? 62 : 42, stat = PAD ? 38 : 24, ac2 = PAD ? 78 : 52; tw = Math.min((w - 10) / 7.5, (H - T - B - bar - stat - ac2 - 14) / 2 / R - 5, PAD ? 96 : 66);
    const hy = H - B - 8 - 2 * (tw * R + 5); L = { tall, tb: { x: Lf + t / 2 + 2, y: T + (H - T - B) / 2, t }, bar: [x0, T + 2, w, bar], stat: [x0, hy - ac2 - stat - 2, w, stat], act: [x0, hy - ac2 - 2, w, ac2], hand: { x: x0 + w / 2, y: hy, w, tw } };
  }
  for (const [id, r] of [['bar', L.bar], ['stat', L.stat], ['act', L.act]]) { const e = $(id).style; e.left = r[0] + 'px'; e.top = r[1] + 'px'; e.width = r[2] + 'px'; e.height = r[3] + 'px'; } key = '';
}
addEventListener('resize', size); addEventListener('orientationchange', () => setTimeout(size, 250));

// ---------- 卓を描く ----------
const FONT = HAI.FONT, txt = (c, s, x, y, z, col, al = 'center', max) => { c.font = `800 ${z}px ${FONT}`; c.textAlign = al; c.textBaseline = 'middle'; c.fillStyle = col; if (max) c.fillText(s, x, y, max); else c.fillText(s, x, y); };
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
const LAMPS = ['#ff8fb1', '#ffe27a', '#9be15d', '#8fd3ff', '#d6a8ff'], STARS = Array.from({ length: 60 }, (_, i) => [Math.abs(Math.sin(i * 127.1) * 43758.5) % 1, Math.abs(Math.sin(i * 311.7) * 24634.6) % 1, i]);
function sky(t) { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#0b1030'); q.addColorStop(0.6, '#2a2670'); q.addColorStop(1, '#4a2f86'); g.fillStyle = q; g.fillRect(0, 0, W, H); for (const [x, y, i] of STARS) { g.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin((calm ? 0 : t * 1.3) + i)); g.fillStyle = i % 4 ? '#fff' : '#ffe27a'; g.fillRect(x * W, y * H, 1.8, 1.8); } g.globalAlpha = 1; }
// 川の i 番目の置き場（席ごとに向きを変える）。まん中からの位置と向き
function riverXY(r, i, side, shift) { const u = L.tb.t / 390, w = 20.4 * u, h = w * R, row = Math.min(3, Math.floor(i / 6)), col = i - row * 6, x = -61 * u + w / 2 + col * w + shift, y = 64 * u + h / 2 + row * (h + 0.6 * u) + (side ? (h - w) / 2 : 0); return r === 0 ? [x, y, 0] : r === 1 ? [y, -x, -Math.PI / 2] : r === 2 ? [-x, -y, 0] : [-y, x, Math.PI / 2]; }
function table(t) {
  const s = S(), { x: cx, y: cy, t: T } = L.tb, u = T / 390, h = T / 2; if (!s) return; g.save(); g.translate(cx, cy);
  let q = g.createRadialGradient(0, 0, 20 * u, 0, 0, h * 1.3); q.addColorStop(0, '#2f7a62'); q.addColorStop(0.62, '#1c5550'); q.addColorStop(1, '#123a44'); g.fillStyle = '#5a3a86'; rr(g, -h + 1, -h + 1, T - 2, T - 2, 17 * u); g.fill(); g.fillStyle = q; rr(g, -h + 6 * u, -h + 6 * u, T - 12 * u, T - 12 * u, 13 * u); g.fill();
  const n = 13; for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) { const a = -h + 3.5 * u, b = -h + (i + 0.5) * T / n, on = calm || (Math.floor(t * 2.2) + i + k * 3) % 4 !== 0, [x, y] = k === 0 ? [b, a] : k === 1 ? [-a, b] : k === 2 ? [-b, -a] : [a, -b]; g.fillStyle = on ? LAMPS[(i + k) % 5] : '#33245a'; g.beginPath(); g.arc(x, y, 2 * u, 0, TAU); g.fill(); }
  // まん中の盤
  const D0 = E.dealer(s), c = 59 * u; g.fillStyle = 'rgba(9,13,48,.92)'; rr(g, -c, -c, c * 2, c * 2, 12 * u); g.fill(); g.strokeStyle = '#b8f27a'; g.lineWidth = 1.6 * u; g.stroke();
  txt(g, kyokuName(s), 0, -15 * u, 21 * u, '#ffe27a'); txt(g, `のこり ${Math.max(0, E.left(s))}枚`, 0, 5 * u, 11.5 * u, '#e6e8ff'); const ex = []; if (s.honba) ex.push(s.honba + '本場'); if (s.sticks) ex.push('棒 ' + s.sticks); if (ex.length) txt(g, ex.join('  '), 0, 20 * u, 10.5 * u, '#ffb9cb');
  const turn = s.phase === 'act' ? s.turn : s.phase === 'claim' && s.last ? s.last.s : -1;
  for (let i = 0; i < 4; i++) { const r = rel(i); g.save(); g.rotate(-r * Math.PI / 2); if (i === turn) { g.globalAlpha = 0.65 + 0.35 * Math.sin(t * 6); g.fillStyle = '#b8f27a'; rr(g, -34 * u, 53 * u, 68 * u, 5 * u, 2.5 * u); g.fill(); g.globalAlpha = 1; } g.translate(44 * u, 44 * u); g.rotate(r === 2 ? Math.PI : 0); g.fillStyle = i === D0 ? '#ff4f79' : 'rgba(255,255,255,.16)'; g.beginPath(); g.arc(0, 0, 9.5 * u, 0, TAU); g.fill(); g.rotate(r === 2 ? 0 : r * Math.PI / 2); txt(g, '東南西北'[E.seatWind(s, i)], 0, 0.8 * u, 13 * u, '#fff'); g.restore();
    if (s.riichi[i] && s.rdecl !== i) { g.save(); g.rotate(-r * Math.PI / 2); g.fillStyle = '#fff'; rr(g, -25 * u, 44 * u, 56 * u, 5 * u, 2.4 * u); g.fill(); g.fillStyle = '#ff3d5e'; g.beginPath(); g.arc(3 * u, 46.5 * u, 1.9 * u, 0, TAU); g.fill(); g.restore(); } }
  // 川
  const w = 20.4 * u, live = s.phase === 'claim' && s.last && !s.last.chankan;
  for (let i = 0; i < 4; i++) {
    const r = rel(i); let shift = 0, side = false, row = -1, k = 0; for (let j = 0; j < s.river[i].length; j++) {
      const d = s.river[i][j]; if (d.rc) side = true; if (d.taken) continue; const ro = Math.min(3, Math.floor(k / 6)); if (ro !== row) { row = ro; shift = 0; } const sd = side, ex2 = sd ? w * (R - 1) / 2 : 0; side = false; const [x, y, a] = riverXY(r, k, sd, shift + ex2); shift += ex2 * 2; k++;
      const last = s.last && s.last.s === i && j === s.river[i].length - 1, fl = fx.fly && fx.fly.t === d.t ? clamp((now() - fx.fly.t0) / 240, 0, 1) : 1, rot = a + (sd ? Math.PI / 2 : 0), opt = { rot, dim: d.cut && !last ? 0.13 : 0 };
      if (last) fx.last = [cx + x, cy + y]; if (last && live) opt.glow = '#ffe27a'; if (fl < 1) { const v = outCubic(fl), from = fx.fly.from ? [fx.fly.from[0] - cx, fx.fly.from[1] - cy, fx.fly.from[2]] : [[0, h, w], [h, 0, w], [0, -h, w], [-h, 0, w]][r].slice(); HAI.draw(g, d.t, mix(from[0], x, v), mix(from[1], y, v), Math.round(mix(from[2], w, v)), { rot: rot * v }); } else HAI.draw(g, d.t, x, y, w, opt);
      if (last && s.phase !== 'end') { g.fillStyle = '#ffe27a'; const b = Math.sin(t * 7) * 1.6 * u; g.beginPath(); g.moveTo(x - 4 * u, y - 21 * u + b); g.lineTo(x + 4 * u, y - 21 * u + b); g.lineTo(x, y - 15 * u + b); g.fill(); }
    }
  }
  // 相手の手（裏向き。終わったら表）
  for (let i = 0; i < 4; i++) { const r = rel(i); if (!r) continue; const n2 = s.hand[i].length + (s.phase === 'act' && s.turn === i && s.drawn != null ? 1 : 0), bw = 9.6 * u; for (let j = 0; j < n2; j++) { const a = (j - (n2 - 1) / 2) * (bw + 0.4 * u) + (j === s.hand[i].length ? 3 * u : 0), b = h - 14 * u, [x, y, ro] = r === 1 ? [b, -a, -Math.PI / 2] : r === 2 ? [-a, -b, 0] : [-b, a, Math.PI / 2]; HAI.draw(g, -1, x, y, bw, { rot: ro }); } }
  for (let i = 0; i < 4; i++) corner(s, i, t, u, h);
  g.restore();
}
const CORNER = [[1, 1], [1, -1], [-1, -1], [-1, 1]];  // 席ごとの、角の場所（右下・右上・左上・左下）
function corner(s, i, t, u, h) {
  const r = rel(i), [sx, sy] = CORNER[r], x0 = sx > 0 ? 68 * u : -h + 9 * u, y0 = sy > 0 ? 68 * u : -h + 9 * u, p = s.seats[i], m = CAST[p.char], cxx = x0 + 21 * u, cyy = y0 + 23 * u, mv = WAZA.seat === i ? 'cheer' : 'idle';
  const turn = s.phase === 'act' && s.turn === i; if (s.riichi[i] && s.rdecl !== i) { g.save(); g.translate(cxx, cyy); g.rotate(calm ? 0 : t * 1.4); g.fillStyle = '#ffb52e'; g.beginPath(); for (let k = 0; k < 24; k++) { const a = k / 24 * TAU, z = (k % 2 ? 22 : 27.5 + (calm ? 0 : Math.sin(t * 9 + k * 1.7) * 2.2)) * u; g.lineTo(Math.cos(a) * z, Math.sin(a) * z); } g.fill(); g.restore(); } g.save(); g.beginPath(); g.arc(cxx, cyy, 21 * u, 0, TAU); g.fillStyle = turn ? '#5fae35' : 'rgba(9,13,48,.75)'; g.fill(); g.lineWidth = 2 * u; g.strokeStyle = m.col; g.stroke(); g.clip(); HAI.who(g, p.char, cxx, cyy + 47 * u, 0.52 * u, mv, t % 3, calm ? 1 : t + i, s.riichi[i] ? 'star' : p.away ? 'sleep' : 'n'); g.restore();
  txt(g, label(i), x0 + 46 * u, y0 + 10 * u, 12.5 * u, i === me ? '#ffe27a' : '#fff', 'left', 65 * u); txt(g, s.score[i].toLocaleString('en-US'), x0 + 46 * u, y0 + 26 * u, 15.5 * u, '#fff', 'left'); const tag = p.away ? 'おまかせ中' : s.riichi[i] && s.rdecl !== i ? 'リーチ' : p.cpu ? 'コンピューター' : ''; if (tag) txt(g, tag, x0 + 46 * u, y0 + 40 * u, 9.5 * u, tag === 'リーチ' ? '#ff9db4' : '#b7dfd2', 'left');
  let x = x0, y = y0 + 62 * u; const w = 16.6 * u; s.meld[i].forEach((o, j) => { const wd = o.t.length * w + 5 * u; if (j && x + wd > x0 + 127 * u) { x = x0; y += 26 * u; } o.t.forEach((q, k) => { HAI.draw(g, o.k === 'ankan' && (k === 0 || k === 3) ? -1 : q, x + w / 2, y, w, { glow: q === o.got ? '' : '', dim: q === o.got ? 0.14 : 0 }); x += w; }); x += 5 * u; });
}
// 自分の手。描きながら、さわれる場所も覚える
let zones = [];
function hand(t) {
  const s = S(); zones = []; if (!s || me < 0) return; const { x: cx, y, tw } = L.hand, mineTurn = s.phase === 'act' && s.turn === me, tiles = s.hand[me].slice(), dr = mineTurn && s.drawn != null ? s.drawn : null; if (dr != null) tiles.push(dr);
  const o = mineTurn && sentQ !== s.q ? myActs() : null, n = tiles.length, top = n > 7 ? 7 : n, deal = clamp((now() - fx.deal) / 900, 0, 1);
  tiles.forEach((q, i) => {
    const row = i < top ? 0 : 1, col = row ? i - top : i, cnt = row ? n - top : top, last = q === dr, x = cx - (cnt * (tw + 1)) / 2 + (col + 0.5) * (tw + 1) + (last && n > 1 ? 5 : dr != null && row === (n > 7 ? 1 : 0) ? -4 : 0), lift = sel === q ? tw * 0.24 : 0; let yy = y + row * (tw * R + 5) + tw * R / 2 - lift;
    if (deal < 1) { const v = clamp(deal * 2.2 - i * 0.08, 0, 1); if (v <= 0) return; yy += (1 - outCubic(v)) * 60; } if (last) { const v = clamp((now() - fx.drawn) / 200, 0, 1); yy -= (1 - outCubic(v)) * 34; }
    const ok = !o || (mode === 'riichi' ? o.riichi.includes(q) : o.discard.includes(q)); HAI.draw(g, q, x, yy, tw, { dim: ok ? 0 : 0.5, glow: sel === q ? '#ffe27a' : tip === q ? '#7dff9a' : mode === 'riichi' && ok ? '#ff9a3d' : '' });
    if (tip === q && PAD) { g.fillStyle = 'rgba(8,10,40,.88)'; rr(g, x - 48, yy - tw * R / 2 - 27, 96, 30, 15); g.fill(); txt(g, 'おすすめ', x, yy - tw * R / 2 - 11, 20, '#b8f27a'); } else if (tip === q) txt(g, 'おすすめ', x, yy - tw * R / 2 - 5, 11.5, '#b8f27a'); if (o && ok) zones.push({ q, x, y: yy, w: tw + 2, h: tw * R + 6 });
  });
}
let actsQ = '', actsV = null; function myActs() { const s = S(), k = s.no + '/' + s.q + '/' + s.phase; if (actsQ !== k) { actsQ = k; actsV = E.acts(s, me); } return actsV; }
function overlay(t) {
  const s = S(), n = now(); if (!s) return; const { x: cx, y: cy, t: T } = L.tb, u = T / 390;
  fx.bub = fx.bub.filter(b => n - b.t0 < b.dur); for (const b of fx.bub) {
    const v = clamp((n - b.t0) / 260, 0, 1), r = rel(b.s), [sx, sy] = CORNER[r], z = 13.5 * Math.max(0.92, u); f.font = `800 ${z}px ${FONT}`; const max = 176 * u, wd = Math.min(max, f.measureText(b.text).width), lines = wrap(b.text, max, z), w = Math.max(...lines.map(l => f.measureText(l).width)) + 20, h = lines.length * z * 1.35 + 12, x = sx > 0 ? cx + T / 2 - 6 - w : cx - T / 2 + 6, y0 = cy + (sy > 0 ? 68 : -T / 2 / u + 9) * u, y = sy > 0 ? y0 - h - 5 : y0 + 50 * u; f.save(); f.translate(x + w / 2, y + h / 2); f.scale(outBack(v), outBack(v)); f.fillStyle = '#fffdf5'; f.strokeStyle = CAST[s.seats[b.s].char].col; f.lineWidth = 2.5; rr(f, -w / 2, -h / 2, w, h, 11); f.fill(); f.stroke(); lines.forEach((l, i) => txt(f, l, 0, (i - (lines.length - 1) / 2) * z * 1.35 + 1, z, '#2a1f4a')); f.restore();
  }
  if (fx.cut) {
    const q = fx.cut, v = (n - q.t0) / q.dur; if (v > 1) { fx.cut = null; return; } const inn = outCubic(clamp(v * 5, 0, 1)), al = v > 0.86 ? (1 - v) / 0.14 : 1, y = H * 0.5 * (L.tall ? 0.86 : 1); f.save(); f.globalAlpha = al;
    const bh = PAD ? 120 : 74; f.fillStyle = 'rgba(8,10,40,.78)'; f.fillRect(0, y - bh / 2 * inn, W, bh * inn); txt(f, q.text, mix(W * 0.7, W / 2, inn), y + 1, PAD ? 64 : 38, '#ffe27a'); f.restore();
  }
}
function wrap(s, max, z) { if (f.measureText(s).width <= max) return [s]; const a = s.split(' '); if (a.length > 1) return a.flatMap(x => wrap(x, max, z)); let i = s.length; while (i > 1 && f.measureText(s.slice(0, i)).width > max) i--; return [s.slice(0, i), ...wrap(s.slice(i), max, z)]; }

// ---------- 花火と紙ふぶき ----------
let bits = []; const cues = [];
function burst(n) { for (let i = 0; i < n * (calm ? 1 : 2); i++) cues.push(now() + i * 320); }
function sparks(dt) {
  while (cues.length && cues[0] < now()) { cues.shift(); const x = rnd(0.15, 0.85) * W, y = rnd(0.12, 0.42) * H, c = LAMPS[Math.floor(rnd(0, 5))], n = calm ? 12 : 46; snd.bang(); for (let i = 0; i < n; i++) { const a = i / n * TAU, v = rnd(0.75, 1.1) * Math.min(W, H) * 0.42; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c, l: 1.15, m: 1.15, k: 0 }); } for (let i = 0; i < n / 3; i++) bits.push({ x: rnd(0, W), y: -10, vx: rnd(-30, 30), vy: rnd(70, 170), c: LAMPS[i % 5], l: 3, m: 3, k: 1, a: rnd(0, 6) }); }
  for (const b of bits) { b.l -= dt; if (b.k) { b.a += dt * 5; b.x += b.vx * dt + Math.sin(b.a) * 0.7; b.y += b.vy * dt; } else { b.vx *= 1 - dt * 2.3; b.vy = b.vy * (1 - dt * 2.3) + 90 * dt; b.x += b.vx * dt; b.y += b.vy * dt; } } bits = bits.filter(b => b.l > 0).slice(-700);
  for (const b of bits) { f.globalAlpha = clamp(b.l / b.m * 1.4, 0, 1); f.fillStyle = b.c; if (b.k) { f.save(); f.translate(b.x, b.y); f.rotate(b.a); f.scale(1, Math.cos(b.a * 1.7)); f.fillRect(-4, -3, 8, 6); f.restore(); } else { f.beginPath(); f.arc(b.x, b.y, 2.1, 0, TAU); f.fill(); } } f.globalAlpha = 1;
}
// はじめの画面のうしろ：牌がゴンドラの観覧車
function park(t) {
  const tall = H > W, r = Math.min(W * (tall ? 0.42 : 0.2), H * 0.36), x = tall ? W / 2 : W * 0.86, y = tall ? H * 0.2 + r * 0.35 : H * 0.42, k = 12; g.globalAlpha = tall || screen !== 'title' ? 0.3 : 0.6; g.strokeStyle = '#6d5fd0'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x - r * 0.5, y + r * 1.35); g.moveTo(x, y); g.lineTo(x + r * 0.5, y + r * 1.35); for (let i = 0; i < k; i++) { const a = i / k * TAU + (calm ? 0 : t * 0.07); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.stroke();
  for (let i = 0; i < k; i++) { const a = i / k * TAU + (calm ? 0 : t * 0.07), q = [0, 36, 72, 108, 112, 116, 120, 124, 128, 132, 52, 88][i]; HAI.draw(g, q, x + Math.cos(a) * r, y + Math.sin(a) * r + 8, Math.round(r * 0.19)); } g.globalAlpha = 1;
}
// 演出の揺れと寄りを、画面の板ごと動かして見せる
cv.style.willChange = fv.style.willChange = 'transform';   // 揺れはじめに引っかからないよう、先に板を用意しておく
let camOn = false; function camera() { const c = WAZA.cam, on = WAZA.on && (Math.abs(c.x) + Math.abs(c.y) > 0.05 || c.z > 1.001); AOBGM.duck(WAZA.big ? 0.35 : 1); if (!on && !camOn) return; camOn = on; for (const e of [cv, fv]) { e.style.transformOrigin = `${c.ox}px ${c.oy}px`; e.style.transform = on ? `translate(${c.x.toFixed(1)}px,${c.y.toFixed(1)}px) scale(${c.z.toFixed(4)})` : ''; } }
let lt = now(); function frame() {
  requestAnimationFrame(frame); const n = now(), dt = Math.min(0.05, (n - lt) / 1000); if (dt < 0.012) return; lt = n; const t = n / 1000; try { pump(); } catch (e) { if (DEV) throw e; }
  g.setTransform(D, 0, 0, D, 0, 0); f.setTransform(D, 0, 0, D, 0, 0); f.clearRect(0, 0, W, H); sky(t); if (screen === 'game') { table(t); hand(t); overlay(t); } else park(t); if (HANABI.on && (screen !== 'game' || !S() || S().phase !== 'end')) HANABI.stop(); HANABI.step(dt, f, W, H, t, HAI.who, txt); if (WAZA.on && screen !== 'game') WAZA.stop(); WAZA.step(dt, f, W, H, t); camera(); sparks(dt); for (const a of avs) if (a.cv.isConnected) a.draw(t); else a.dead = true; avs = avs.filter(a => !a.dead);
}
let avs = []; function avatar(char, w, h, z, mv, eye, talk) { const c = el('canvas'), d = HAI.pad() ? 3 : 2, t0 = now(); c.width = w * d; c.height = h * d; const q = c.getContext('2d'), one = t => { q.setTransform(d, 0, 0, d, 0, 0); q.clearRect(0, 0, w, h); const e = (now() - t0) / 1000; HAI.who(q, char, w / 2, h - 5, z, mv, e, t + char, eye, talk && e < 1.8 ? 0.3 + 0.7 * Math.abs(Math.sin(t * 15)) : 0); }; setTimeout(() => avs.push({ cv: c, draw: one }), 0); one(1); return c; }

// ---------- さわる ----------
let down = null;
cv.addEventListener('pointerdown', e => { if (screen !== 'game') return; const z = zones.filter(q => Math.abs(e.clientX - q.x) <= q.w / 2 && Math.abs(e.clientY - q.y) <= q.h / 2 + 4).pop(); down = z ? { q: z.q, y: e.clientY, was: sel === z.q } : null; if (z && sel !== z.q) { sel = z.q; snd.pick(); key = ''; } });
cv.addEventListener('pointerup', e => { if (!down || screen !== 'game') return; const d = down; down = null; const z = zones.find(q => q.q === d.q); if (!z) return; if (d.was || d.y - e.clientY > 36) cutTile(z); });
function cutTile(z) { lastXY = [z.x, z.y, L.hand.tw]; play(mode === 'riichi' ? 'r' : 'd', z.q); }

// ---------- ボタンと文 ----------
function waiting() { const s = S(); if (!s) return []; if (s.phase === 'act') return isAuto(s.turn) ? [] : [s.turn]; if (s.phase === 'claim') return Object.keys(s.pend || {}).map(Number).filter(i => !s.ans[i] && !isAuto(i)); if (s.phase === 'end') return [0, 1, 2, 3].filter(i => !s.ok[i] && !isAuto(i)); return []; }
const kinds = (ids, w) => { const e = el('span', 'tl'); ids.forEach(q => e.append(HAI.el(q, w))); return e; };
function sync() {
  if (screen === 'lobby') { lobby(); return; } const s = S(); if (!s) { if (screen === 'game') go('lobby'); return; } me = mySeat(); const w = waiting(), wk = s.no + '/' + s.q + '/' + w.join(); if (wk !== waitKey) { waitKey = wk; waitAt = now(); } const late = now() - waitAt > OSOI, busy = now() < holdUntil || WAZA.big;
  if (s.phase === 'end' && !busy && resShown <= 0 && !fx.cut && !WAZA.on && !HANABI.on) { resShown = 1; result(0); } if (s.phase === 'end' && s.ok[me] === 0 && resShown > 0 && now() - waitAt > 60000 && sentQ !== s.q) play('n');
  const k = [s.no, s.q, s.phase, s.turn, sel, mode, tip, sentQ, late, busy && s.phase !== 'act', w.join(), me, me >= 0 && s.seats[me].away, P.hint, Object.keys(s.ans).length, hiddenHint].join('|'); if (k === key) return; key = k;
  const A = $('act'), T = $('stat'); A.replaceChildren(); T.replaceChildren(); const d = $('dora'); d.replaceChildren(el('span', '', 'ドラ')); E.doraInd(s).forEach(q => { const x = J.doraOf(q >> 2); d.append(HAI.el(x * 4 + (x < 27 && x % 9 === 4 ? 1 : 0), PAD ? 32 : 21)); });
  $('back').classList.toggle('on', me >= 0 && s.seats[me].away && s.phase !== 'over'); if (s.phase === 'end') { waitNote(); return; } if (me < 0 || s.phase === 'over') return;
  const add = (cls, text, fn) => { const b = btn(cls, text, fn); A.append(b); return b; }, away = s.seats[me].away;
  if (s.phase === 'act' && s.turn === me && !away && sentQ !== s.q) {
    const o = myActs(); if (mode === 'kan') { o.kan.forEach(q => { const b = add('tiles', '', () => play('k', q)); b.append(kinds([q * 4 + (q < 27 && q % 9 === 4 ? 1 : 0)], PAD ? 38 : 27)); }); add('no', 'やめる', () => { mode = ''; }); }
    else {
      if (o.tsumo) add('win', 'ツモ', () => play('t')); if (o.riichi.length) { const b = add('rc', mode === 'riichi' ? 'やめる' : 'リーチ', () => { mode = mode === 'riichi' ? '' : 'riichi'; sel = null; tip = null; }); if (mode === 'riichi') b.classList.add('on'); }
      if (o.kan.length && mode !== 'riichi') add('', 'カン', () => { if (o.kan.length === 1) play('k', o.kan[0]); else mode = 'kan'; }); if (o.kyushu) add('', '九種九牌', () => play('x')); if (s.riichi[me]) add('no', 'そのまま切る', () => play('d', s.drawn));
      else if (P.hint && s.phase === 'act' && tip == null && mode !== 'riichi') add('hint', 'どれを切る？', () => { tip = E.choices(s, me)[0].t; sel = null; });
    }
    if (mode === 'riichi') T.append('光っている牌から、切る牌をえらぶ'); else info(T, s);
  } else if (s.phase === 'claim' && s.pend[me] && !s.ans[me] && !away && sentQ !== s.q) {
    if (busy) return; const o = s.pend[me]; if (hiddenHint !== s.q) { hiddenHint = s.q; snd.ask(); key = ''; }
    const from = label(s.last.s); if (mode === 'chi') { o.chi.forEach(p => { const b = add('tiles', '', () => play('C', p[0], p[1])); b.append(kinds(p.concat(s.last.t).sort((a, b2) => a - b2), PAD ? 36 : 24)); }); add('no', 'もどる', () => { mode = ''; }); T.append('どの組で チー しますか？'); return; }
    if (mode === 'pon') { o.pon.forEach(p => { const b = add('tiles', '', () => play('P', p[0], p[1])); b.append(kinds(p, PAD ? 38 : 27)); }); add('no', 'もどる', () => { mode = ''; }); T.append('どの牌で ポン しますか？'); return; }
    if (o.ron) add('win', 'ロン', () => play('R')); if (o.pon.length) add('', 'ポン', () => { if (o.pon.length === 1) play('P', ...o.pon[0]); else mode = 'pon'; }); if (o.chi.length) add('', 'チー', () => { if (o.chi.length === 1) play('C', ...o.chi[0]); else mode = 'chi'; }); if (o.kan) add('', 'カン', () => play('K')); add('no', 'パス', () => play('p'));
    T.append(from + 'さんの'); T.append(kinds([s.last.t], PAD ? 24 : 15)); T.append(o.ron ? 'で あがれます！' : 'を もらえます');
  } else {
    info(T, s); const o = w.filter(i => i !== me); if (away) { /* もどるボタンだけ */ } else if (o.length && !busy) {
      if (late) o.slice(0, 2).forEach(i => add('hint', label(i) + 'さんを おまかせに', () => act([0, i, 'a'], false))); else A.append(el('span', 'wait', (s.phase === 'act' ? label(o[0]) + 'さんの番です' : 'みんなの返事を待っています') + '…')); }
  }
}
function info(T, s) {                                // 手の進み具合・待ち
  if (!P.hint) return; const h = E.full(s, me), M = s.meld[me].length, c = J.count(h); if (h.length % 3 === 2 && sel != null) c[sel >> 2]--; else if (h.length % 3 === 2) { const sh = J.shanten(c, M); if (sh === -1) { const v = myActs() && actsV.tsumo; T.append(v ? 'そろいました！「ツモ」であがり' : '形はそろったけれど、役がありません'); return; } T.append(...prog(sh)); return; }
  const sh = J.shanten(c, M); if (sh > 0) { T.append(...prog(sh)); return; } const w = J.waits(c, M), vis = E.seen(s, me); if (!w.length) { T.append(...prog(1)); return; }
  T.append('待ち'); w.slice(0, 9).forEach(q => { T.append(HAI.el(q * 4 + (q < 27 && q % 9 === 4 ? 1 : 0), PAD ? 24 : 15)); }); const n = w.reduce((a, q) => a + Math.max(0, 4 - vis[q]), 0); T.append(` のこり${n}枚`);
  const riv = s.river[me].map(r => r.t >> 2).concat(sel != null && h.length % 3 === 2 ? [sel >> 2] : []); if (s.furi[me] || w.some(q => riv.includes(q))) T.append(el('span', 'warn', 'フリテン（ロンできない）'));
}
const prog = sh => sh <= 0 ? ['あと1枚の形（聴牌）！ 切る牌をえらぼう'] : ['聴牌まで あと', el('b', '', String(sh)), '枚'];

// ---------- 1局の結果 ----------
function waitNote() { const b = $('resNote'); if (!b) return; const s = S(), w = waiting(); b.textContent = me >= 0 && s.ok[me] === 0 && sentQ !== s.q ? '' : w.length ? w.map(label).join('さん・') + 'さんを待っています…' : ''; const n = $('resNext'); if (n && (sentQ === s.q || (me >= 0 && s.ok[me]))) n.style.display = 'none'; const l = $('resLate'); if (l) { l.replaceChildren(); if (now() - waitAt > OSOI) w.filter(i => i !== me).slice(0, 2).forEach(i => l.append(btn('sub', label(i) + 'さんを おまかせに', () => act([0, i, 'a'], false)))); } }
function result(n) {
  const s = S(), r = s.result, B = $('resBox'); B.replaceChildren(); const sw = Math.min(W - 60, L.tall || PAD ? 480 : 620);
  if (r.wins && n < r.wins.length) {
    const w = r.wins[n], v = w.v, m = CAST[s.seats[w.s].char], who = el('div', 'who'), say = el('div', 'say'); who.style.setProperty('--col', m.col); who.style.setProperty('--deep', m.deep || '#3d2f6b'); say.append(el('b', '', label(w.s) + (r.from < 0 ? 'の ツモあがり' : `の ロン ← ${label(r.from)}`)), pick(WORDS.win[s.seats[w.s].char], s.no + n)); who.append(avatar(s.seats[w.s].char, 92, 100, 0.78, ['cheer', 'jump', 'dance', 'spin'][s.no % 4], 'joy', true), say); B.append(who);
    const cnt = w.hand.length + 1 + w.meld.reduce((a, x) => a + x.t.length, 0), tw = Math.min(34, (sw - 26) / (cnt * 1.12 + 0.6)), row = el('div', 'tl'); w.hand.forEach(q => row.append(HAI.el(q, tw))); row.append(el('div', 'gap')); const win = HAI.el(w.win, tw); win.style.filter = 'drop-shadow(0 0 5px #ffe27a)'; row.append(win); w.meld.forEach(x => { row.append(el('div', 'gap')); x.t.forEach((q, i) => row.append(HAI.el(x.k === 'ankan' && (i === 0 || i === 3) ? -1 : q, tw))); }); B.append(row);
    const ind = el('div', 'ind'), tile = q => { const x = J.doraOf(q >> 2); return HAI.el(x * 4 + (x < 27 && x % 9 === 4 ? 1 : 0), 21); }; const a = el('div'); a.append(el('span', '', 'ドラ')); r.dora.forEach(q => a.append(tile(q))); ind.append(a); if (s.riichi[w.s]) { const b = el('div'); b.append(el('span', '', '裏ドラ')); r.ura.forEach(q => b.append(tile(q))); ind.append(b); } B.append(ind);
    const ul = el('ul', v.yaku.length > 6 ? 'two' : ''); v.yaku.forEach((y, i) => { const li = el('li', '', y[0]); li.append(el('em', '', v.yakuman ? '役満' : y[1] + '翻')); li.style.animationDelay = 0.25 + i * 0.22 + 's'; ul.append(li); setTimeout(() => { if (li.isConnected) snd.yaku(i); }, 250 + i * 220); }); B.append(ul);
    const pt = el('div', 'pt'); if (v.rank) pt.append(el('span', 'rk', v.rank)); if (!v.yakuman) pt.append(el('small', '', `${v.han}翻 ${v.fu}符`)); pt.append(v.pay.toLocaleString('en-US') + '点'); if (r.from < 0) pt.append(el('small', '', w.s === E.dealer(s) ? `　${v.each[0]}点ずつ` : `　子${v.each[0]}・親${v.each[1]}`)); B.append(pt);
    if (n + 1 < r.wins.length) { B.append(btn('main', 'つぎのロンを見る', () => result(n + 1))); $('res').classList.add('on'); return; }
  } else {
    B.append(el('h2', '', r.name)); const why = { 九種九牌: `${r.by != null ? label(r.by) : ''}さんの配られた牌に、1・9・字の牌が9種類以上ありました。`, 四家立直: '4人ともリーチしました。', 四開槓: 'カンが4回出ました。', 流し満貫: '捨てた牌が、ぜんぶ1・9・字の牌でした！' }[r.name] || ''; if (why) { const p = el('p', '', why); p.style.textAlign = 'center'; B.append(p); }
    if (r.ten) for (let i = 0; i < 4; i++) { const p = el('div', 'seat'); p.append(avatar(s.seats[i].char, 50, 54, 0.37, r.ten[i] ? 'cheer' : 'idle', r.ten[i] ? 'joy' : 'worry')); const q = el('span', '', label(i)); if (r.ten[i]) { const tw = Math.min(21, ((L.tall || PAD ? sw : sw / 2 + 14) - 80) / (s.hand[i].length * 1.12)); q.append(kinds(s.hand[i], tw)); q.lastChild.style.justifyContent = 'flex-start'; } else q.append(el('i', '', 'ノーテン（あと1枚の形ではない）')); p.append(q); B.append(p); }
  }
  const tb = el('table'); E.rank(s).forEach(i => { const tr = el('tr', i === me ? 'me' : ''), dl = r.delta[i]; tr.append(el('td', '', label(i)), el('td', '', r.before[i].toLocaleString('en-US')), el('td', dl > 0 ? 'g' : dl < 0 ? 'p' : '', dl ? (dl > 0 ? '+' : '−') + Math.abs(dl).toLocaleString('en-US') : '±0'), el('td', '', r.after[i].toLocaleString('en-US'))); tb.append(tr); }); B.append(tb);
  const nx = btn('main', r.over ? '最終結果へ' : 'つぎの局へ', () => { play('n'); waitNote(); }); nx.id = 'resNext'; const note = el('p', '', ''); note.id = 'resNote'; note.style.textAlign = 'center'; const lt2 = el('div', 'row'); lt2.id = 'resLate'; if (me >= 0 && !s.seats[me].away) B.append(nx); B.append(note, lt2); $('res').classList.add('on'); waitNote();
}
function fin() {
  const s = S(), B = $('finBox'), rk = E.rank(s), top = rk[0], m = CAST[s.seats[top].char]; B.replaceChildren(); burst(6); snd.big(); AOBGM.set('trio'); AOBGM.drums(2); B.append(el('h2', '', '最終結果'));
  rk.forEach((i, n) => { const d = el('div', 'r' + (n ? '' : ' first')); d.append(el('div', 'n', String(n + 1)), avatar(s.seats[i].char, 58, 62, 0.48, n ? (n === 3 ? 'idle' : 'wave') : 'cheer', n ? (n === 3 ? 'worry' : 'n') : 'joy'), el('span', '', label(i)), el('b', '', s.score[i].toLocaleString('en-US'))); B.append(d); });
  const q = el('p', '', `${m.name}「${WORDS.top[s.seats[top].char]}」`); q.style.cssText = 'text-align:center;margin:8px 0 2px;color:#ffe27a'; const q4 = el('p', '', `${CAST[s.seats[rk[3]].char].name}「${WORDS.last[s.seats[rk[3]].char]}」`); q4.style.cssText = 'text-align:center;margin:0 0 6px;color:#b9c4ff'; const wn = s.log.filter(l => l.wins.length).flatMap(l => l.wins).sort((a, b) => b.pay - a.pay)[0]; B.append(q, q4);
  if (wn) { const p = el('p', '', `きょう一番のあがり：${label(wn.s)} ${wn.rank || wn.han + '翻'} ${wn.pay.toLocaleString('en-US')}点（${wn.yaku.map(y => y[0]).slice(0, 4).join('・')}${wn.yaku.length > 4 ? ' など' : ''}）`); p.style.cssText = 'text-align:center;margin-bottom:12px'; B.append(p); }
  const r = el('div', 'row'); r.append(btn('sub', 'おわる', () => leave()), btn('main', 'もう一回', () => { if (link.local) { $('fin').classList.remove('on'); solo(); } else act(['N', room.game], false); })); B.append(r); $('fin').classList.add('on');
  if (link.local) store('aojan_solo', null);
}

// ---------- 画面の移り変わり ----------
function go(n) { screen = n; for (const x of ['title', 'join', 'lobby']) $(x).classList.toggle('on', x === n); $('game').classList.toggle('on', n === 'game'); if (n !== 'game') for (const x of ['res', 'fin', 'menu', 'help']) $(x).classList.remove('on'); key = ''; lobbyKey = ''; if (n === 'game') { awake(); $('fin').classList.remove('on'); $('res').classList.remove('on'); } else { AOBGM.set('lantern'); AOBGM.drums(0); } if (n === 'title') title(); }
function begin() { me = mySeat(); if (me < 0) return; go('game'); }
let lock = null; async function awake() { try { if (navigator.wakeLock && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch (e) { lock = null; } }
document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (screen === 'game') awake(); link.poke(); if (ac && ac.state !== 'running') ac.resume().catch(() => {}); });
const INAPP = matchMedia('(display-mode:standalone)').matches || matchMedia('(display-mode:fullscreen)').matches;        // アプリとして開いている時は、全画面を頼まない（頼むと Chrome が下に白い案内を出す）
function full() { const d = document.documentElement; if (!INAPP && P.full && !document.fullscreenElement && d.requestFullscreen && matchMedia('(pointer:coarse)').matches) d.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); }
function ready() { const n = $('name').value.trim().slice(0, 8); if (!n) { $('name').classList.add('need'); $('msg').textContent = 'なまえを入れてください'; $('name').focus(); return false; } P.name = n; save(); $('name').classList.remove('need'); $('msg').textContent = ''; return true; }
const joinMe = () => link.send(['J', P.id, P.name, P.char]);
async function wait(b, fn) { const t = b.textContent; b.disabled = true; b.textContent = 'おまちください…'; try { await fn(); } catch (e) { const no = e && e.message === 'room'; ($('join').classList.contains('on') ? $('jmsg') : $('msg')).textContent = no ? 'その番号の部屋は見つかりません' : e && e.message === 'full' ? '部屋がいっぱいです。しばらくしてからどうぞ' : 'つながりませんでした。電波を確かめて、もう一度どうぞ'; } b.disabled = false; b.textContent = t; }
function online() { if (API) return true; $('msg').textContent = 'いっしょに遊ぶ機能は、まだ準備中です（練習はできます）'; return false; }
$('bNew').addEventListener('click', e => { snd.tap(); if (!ready() || !online()) return; full(); wait(e.currentTarget, async () => { reset(); const r = await link.create([['O', P.len, P.level, 1], ['J', P.id, P.name, P.char]]); store2(r); go('lobby'); }); });
$('bJoin').addEventListener('click', () => { snd.tap(); if (!ready() || !online()) return; $('jmsg').textContent = ''; $('code').value = ''; go('join'); $('code').focus(); });
$('jBack').addEventListener('click', () => { snd.tap(); go('title'); });
$('jGo').addEventListener('click', e => { snd.tap(); enter(e.currentTarget, $('code').value); }); $('code').addEventListener('keydown', e => { if (e.key === 'Enter') $('jGo').click(); });
const digitsOf = v => String(v).replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/\D/g, '');
const store2 = r => { if (!P.test) store('aojan_room', { r, at: Date.now() }); };
function enter(b, v) {
  const r = digitsOf(v); if (!/^[1-9]\d{3}$/.test(r)) { $('jmsg').textContent = '4けたの番号を入れてください'; return; } full();
  wait(b, async () => { reset(); await link.join(r); store2(r); rebuild(); if (S() && mySeat() >= 0) { begin(); if (S().seats[me].away) act([0, me, 'b'], false); } else { go('lobby'); if (!S() && !room.people.some(p => p.id === P.id) && room.people.length < 4) joinMe(); } });
}
function leave() { if (!link.local && S() && mySeat() >= 0 && S().phase !== 'over' && !S().seats[mySeat()].away) { const r = link.r; fetch(API, { method: 'POST', keepalive: true, body: JSON.stringify({ op: 'add', r, n: 0, ev: [0, mySeat(), 'a'] }) }).catch(() => {}); } else if (!link.local && !S()) { fetch(API, { method: 'POST', keepalive: true, body: JSON.stringify({ op: 'add', r: link.r, n: 0, ev: ['L', P.id] }) }).catch(() => {}); } link.stop(); link.r = ''; reset(); if (lock) lock.release().catch(() => {}); $('net').classList.remove('on'); go('title'); }
function solo(log) { reset(); link.practice(newId() + newId(), log); if (!log) { link.send(['O', P.len, P.level, 1]); joinMe(); link.send(['S', 1]); go('lobby'); } else { rebuild(); if (S()) begin(); else go('title'); } }
$('bSolo').addEventListener('click', () => { snd.tap(); if (!ready()) return; full(); solo(); }); $('bHow').addEventListener('click', () => { snd.tap(); help(); });
const mark = () => { $('bBgm').textContent = '音楽 ' + (P.bgm ? 'オン' : 'オフ'); $('bBgm').classList.toggle('on', P.bgm); $('bFull').textContent = '全画面 ' + (P.full ? 'オン' : 'オフ'); $('bFull').classList.toggle('on', P.full); $('bFull').style.display = !INAPP && document.documentElement.requestFullscreen && matchMedia('(pointer:coarse)').matches ? '' : 'none'; };
$('bBgm').addEventListener('click', () => { P.bgm = !P.bgm; save(); AOBGM.on(P.bgm); mark(); }); $('bFull').addEventListener('click', () => { snd.tap(); P.full = !P.full; save(); mark(); if (!P.full && document.fullscreenElement) document.exitFullscreen(); });
$('back').addEventListener('click', () => { snd.tap(); act([0, me, 'b'], false); });
$('name').addEventListener('change', () => { P.name = $('name').value.trim().slice(0, 8); save(); $('name').classList.remove('need'); }); $('name').addEventListener('keydown', e => { if (e.key === 'Enter') $('name').blur(); });
function title() {
  $('name').value = P.name; const C = $('chars'); if (!C.children.length) NARABI.forEach(i => { const m = CAST[i], b = btn('ch', '', () => { P.char = i; save(); title(); }); b.setAttribute('aria-label', m.name); b.append(avatar(i, 56, 62, 0.48, 'idle', 'n'), el('span', m.name.length > 6 ? 'long' : '', m.name)); C.append(b); }); [...C.children].forEach((b, k) => { const on = NARABI[k] === P.char; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); mark();
  const A = $('again'); A.replaceChildren(); const o = P.test ? null : load('aojan_room', null), q = load('aojan_solo', null); if (o && API && Date.now() - o.at < 86400000) A.append(btn('sub on', `つづき（部屋 ${o.r}）`, b => { if (ready()) enter(b, o.r); })); if (q && Date.now() - q.at < 86400000 * 3) A.append(btn('sub on', '練習のつづき', () => { if (ready()) { full(); solo(q.log); } }));
}
{ const l = $('links'), base = DEV ? 'https://novtank-pixel.github.io/' : '../'; for (const [n, u] of [['ひとふでナイト', 'aoringo-hitofude/'], ['てわけナイト', 'aoringo-tewake/'], ['ナイトラン', 'aoringo-night-run/'], ['ダウンヒルナイト', 'aoringo-bike/'], ['かこいナイト', 'aoringo-kakoi/'], ['てつたびナイト', 'aoringo-sugoroku/']]) { const a = el('a', '', n); a.href = base + u; l.append(a); } l.append(el('span', 'ver', 'ver.' + VER)); }

// ---------- 待ち合わせ ----------
let lobbyKey = '';
function lobby() {
  if (S() && link.local) return; const k = JSON.stringify([room.people, room.opt, room.game, link.r, !!S(), S() && S().seats.map(x => [x.id, x.cpu, x.away])]); if (k === lobbyKey) return; lobbyKey = k; if (link.local) return; $('lCode').textContent = link.r; const L2 = $('lSeats'); L2.replaceChildren(); const mine = room.people.findIndex(p => p.id === P.id), O = $('lOpt'); O.replaceChildren();
  if (S()) {                                         // もう始まっている部屋：空いている席（コンピューターかおまかせ）に入れる
    if (mySeat() >= 0) { begin(); return; } $('lTitle').textContent = 'もう始まっています'; const fr = S().seats.map((x, i) => [x, i]).filter(([x]) => x.cpu || x.away);
    S().seats.forEach((x, i) => { const d = el('div', 'seat' + (x.cpu ? ' cpu' : '')); d.append(avatar(x.char, 50, 54, 0.42, 'idle', 'n')); const sp = el('span', '', label(i)); sp.append(el('i', '', S().score[i].toLocaleString('en-US') + '点' + (x.cpu ? '・コンピューター' : x.away ? '・おまかせ中' : ''))); d.append(sp); if (x.cpu || x.away) d.append(btn('sub on', 'この席に入る', () => act(['T', P.id, i, P.name], false))); L2.append(d); });
    $('lNote').textContent = fr.length ? 'コンピューターの席に、途中から入れます。点もそのまま引きつぎます。' : 'いまは満席です。だれかが席を外すと入れます。'; $('lStart').style.display = 'none'; return;
  }
  $('lTitle').textContent = '部屋の番号'; $('lStart').style.display = '';
  for (let i = 0; i < 4; i++) { const p = room.people[i], d = el('div', 'seat' + (p ? '' : ' cpu')); if (p) { d.append(avatar(p.char, 50, 54, 0.42, 'wave', 'joy')); const sp = el('span', '', p.name + (p.id === P.id ? '（あなた）' : '')); sp.append(el('i', '', CAST[p.char].name + (i ? '' : '・部屋をつくった人'))); d.append(sp); } else { const c = el('canvas'); c.style.opacity = 0; d.append(c, el('span', '', 'あき')); d.lastChild.append(el('i', '', 'コンピューターが入ります')); } L2.append(d); }
  const host = mine === 0, set = (n, v) => { if (!host) return; P[n] = v; save(); act(['O', P.len, P.level, 1], false); room.opt = { len: P.len, level: P.level, weak: 1 }; lobbyKey = ''; };
  for (const [t, n, v] of [['短い（東風戦）', 'len', 4], ['長い（半荘戦）', 'len', 8], ['相手 やさしい', 'level', 0], ['相手 ふつう', 'level', 1]]) { const b = btn('sub' + (room.opt[n] === v ? ' on' : ''), t, () => set(n, v)); b.disabled = !host && room.opt[n] !== v; O.append(b); }
  $('lNote').textContent = mine < 0 ? 'この部屋は満席です。' : host ? 'そろったら「はじめる」を押してください。' : `${room.people[0].name}さんが始めるのを待っています。`; $('lStart').disabled = !host; $('lStart').style.display = host ? '' : 'none';
}
$('lStart').addEventListener('click', () => { snd.tap(); full(); act(['S', room.game + 1], false); $('lStart').disabled = true; setTimeout(() => { $('lStart').disabled = false; }, 4000); }); $('lOut').addEventListener('click', () => { snd.tap(); leave(); });
$('lShare').addEventListener('click', async () => { snd.tap(); const url = location.origin + location.pathname + '#r=' + link.r, text = `まーじゃんナイトで遊ぼう！ 部屋の番号は ${link.r}`; try { if (navigator.share) { await navigator.share({ text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(text + '\n' + url); toast('コピーしました。LINEなどに貼ってください'); } catch (e) { toast('番号 ' + link.r + ' を伝えてください'); } });

// ---------- メニュー・ひとこと・説明 ----------
for (const id of ['menu', 'help']) $(id).addEventListener('click', e => { if (e.target === $(id)) $(id).classList.remove('on'); });
function menu() {
  const B = $('menuBox'), s = S(), m = el('div', 'menu'), x = me >= 0 ? s.seats[me] : null, redo = () => { save(); menu(); key = ''; }; B.replaceChildren(el('h2', '', link.local ? 'メニュー' : 'メニュー（部屋 ' + link.r + '）')); const t = (on, a, b, fn) => { const q = btn('sub' + (on ? ' on' : ''), on ? a : b, fn); m.append(q); };
  if (x) { t(x.away, 'おまかせ中（もどる）', 'おまかせにする', () => { act([0, me, x.away ? 'b' : 'a'], false); $('menu').classList.remove('on'); }); t(x.nocall, '鳴かない（オン）', '鳴かない（オフ）', () => { act([0, me, 'c', x.nocall ? 0 : 1], false); toast(x.nocall ? 'ポン・チーを聞くようにしました' : 'ポン・チーは聞かないようにしました'); $('menu').classList.remove('on'); }); }
  t(P.hint, 'ヒント オン', 'ヒント オフ', () => { P.hint = !P.hint; tip = null; redo(); }); t(P.fast, 'はやさ 2倍', 'はやさ ふつう', () => { P.fast = !P.fast; redo(); }); t(P.bgm, '音楽 オン', '音楽 オフ', () => { P.bgm = !P.bgm; AOBGM.on(P.bgm); redo(); }); t(P.se, '効果音 オン', '効果音 オフ', () => { P.se = !P.se; redo(); });
  m.append(btn('sub', 'あそびかた・役', () => { $('menu').classList.remove('on'); help(); }), btn('sub', 'やめて もどる', () => { $('menu').classList.remove('on'); leave(); })); const r = el('div', 'row'); r.style.marginTop = '12px'; r.append(btn('main', 'とじる', () => $('menu').classList.remove('on'))); B.append(m, r); $('menu').classList.add('on');
}
$('bMenu').addEventListener('click', () => { snd.tap(); menu(); });
$('bSay').addEventListener('click', () => { snd.tap(); const B = $('menuBox'), m = el('div', 'stamps'); B.replaceChildren(el('h2', '', 'ひとこと')); WORDS.stamps.forEach((t, i) => m.append(btn('sub', t, () => { $('menu').classList.remove('on'); if (link.local) stamp(['M', P.id, i]); else act(['M', P.id, i], false); }))); const r = el('div', 'row'); r.style.marginTop = '12px'; r.append(btn('main', 'とじる', () => $('menu').classList.remove('on'))); B.append(m, r); $('menu').classList.add('on'); });
function ids(s) { const out = [], used = {}; let ds = ''; for (const c of s) { if (/\d/.test(c)) { ds += c; continue; } for (const d of ds) { const k = 'mpsz'.indexOf(c) * 9 + +d - 1, n = used[k] = (used[k] == null ? (k < 27 && k % 9 === 4 ? 1 : 0) : used[k] + 1); out.push(k * 4 + n % 4); } ds = ''; } return out; }
function help(tab = 0) {
  const B = $('helpBox'), r = el('div', 'row'); B.replaceChildren(); r.append(btn('sub' + (tab ? '' : ' on'), 'あそびかた', () => help(0)), btn('sub' + (tab ? ' on' : ''), '役の一覧', () => help(1)), btn('sub', 'とじる', () => $('help').classList.remove('on'))); r.style.cssText = 'position:sticky;top:-14px;background:#1d2468;padding:8px 0;margin:-14px 0 0;z-index:1'; B.append(r);
  if (!tab) WORDS.howto.forEach(([h, p]) => B.append(el('h3', '', h), el('p', '', p))); else WORDS.yaku.forEach(([n, a, b, p, q]) => { const h = el('h3', '', n); h.append(el('em', '', a === 13 ? '役満' : a + '翻' + (b === 0 ? '（鳴いたら付かない）' : b < a ? `（鳴くと${b}翻）` : ''))); B.append(h, el('p', '', p)); if (q) { const t = kinds(ids(q), Math.min(26, (Math.min(W - 20, 540) - 40) / 15.8)); t.style.cssText = 'justify-content:flex-start;margin-top:3px'; B.append(t); } });
  $('help').classList.add('on'); B.scrollTop = 0;
}

size(); go('title'); requestAnimationFrame(frame);
const redraw = () => { HAI.clear(); key = ''; lobbyKey = ''; }; if (document.fonts && document.fonts.load) document.fonts.load('800 20px "Kaisei Decol"', '一二三四五六七八九萬東南西北白發中').then(redraw).catch(() => {});
{ const m = location.hash.match(/[#&]r=(\d{4})/); if (m) { history.replaceState(null, '', location.pathname + location.search); if (P.name && API) enter($('jGo'), m[1]); else { $('msg').textContent = `なまえとキャラを決めて「部屋にはいる」を押してください（番号 ${m[1]}）`; const j = $('bJoin'); j.addEventListener('click', () => { if (P.name) { $('code').value = m[1]; } }); } } }
// 画面が大きくなったまま戻らない時の守り。iPhone の Safari は「拡大しない」の指定を無視でき、いちど拡大すると読み直しても倍率が残る（別の宛先として開き直すと戻る）
// 大きさは「枠の幅 ÷ 見えている幅」で見る（Safari の「文字を大きく」は枠ごと変わるので、ここには出ない）
{
  const vv = window.visualViewport, root = document.documentElement, zoomOf = () => vv && vv.width ? root.clientWidth / vv.width : 1, isBig = () => zoomOf() > 1.04;
  const loose = DEV && /[?&]zoomok\b/.test(location.search);   // 手元の確認：わざと拡大できるようにして、戻り方を見る
  if (loose) document.head.insertAdjacentHTML('beforeend', '<style>*{touch-action:auto!important}</style>');
  // 1. つまんで拡大する動きを止める（大きくなってしまった後は、つまんで戻せるように通す）
  for (const t of ['gesturestart', 'gesturechange']) document.addEventListener(t, e => { if (!loose && !isBig()) e.preventDefault(); }, { passive: false });
  document.addEventListener('touchmove', e => { if (!loose && e.cancelable && e.touches.length > 1 && !isBig()) e.preventDefault(); }, { passive: false });
  // 2. 大きくなっていたら、開き直して戻す。対局の途中なら、戻った後で同じ対局（練習・部屋）を開く
  const mem = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { /* 覚えられない端末でも進む */ } return null; };
  const fix = () => { mem('aojan_back', screen === 'title' || screen === 'join' ? null : link.local ? (link.log.length > 1 ? 'solo' : null) : link.r || null); const q = new URLSearchParams(location.search); q.set('z', Date.now() % 100000); location.replace(location.pathname + '?' + q + location.hash); };
  // 自動で戻すのは1分に2回まで（うまく戻らない端末で、開き直しを繰り返さないため。覚えられない端末では自動にしない）
  const tried = () => { try { const a = (sessionStorage.getItem('aojan_zoom') || '').split(',').filter(t => t && Date.now() - t < 60000); if (a.length >= 2) return true; a.push(Date.now()); sessionStorage.setItem('aojan_zoom', a.join(',')); return false; } catch (e) { return true; } };
  // 題名の画面は、失う物がないので自動で戻す（なまえを打っている間・部屋へつないでいる間・あそびかたを開いている間は待つ）
  const canAuto = () => screen === 'title' && document.activeElement !== $('name') && !$('jGo').disabled && !document.querySelector('.pop.on');
  $('bigFix').addEventListener('click', fix);
  let timer = 0;
  const check = () => {
    const big = isBig(), bar = $('bigbar'); root.classList.toggle('bigview', big); bar.classList.toggle('on', big); clearTimeout(timer); if (!big) return;
    bar.style.transform = `translate(${vv.offsetLeft}px,${vv.offsetTop}px) scale(${1 / zoomOf()})`;
    timer = setTimeout(() => { if (isBig() && canAuto() && !tried()) fix(); }, 700);
  };
  if (vv) { vv.addEventListener('resize', check); vv.addEventListener('scroll', check); $('name').addEventListener('blur', check); check(); }
  // 開き直した後：宛先の印を消し、対局の途中だったら同じ対局を開く
  if (/[?&]z=\d/.test(location.search)) { const q = new URLSearchParams(location.search); q.delete('z'); const s = q.toString(); history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + location.hash); }
  const back = mem('aojan_back'); mem('aojan_back', null);
  if (back === 'solo') { const q = load('aojan_solo', null); if (q) solo(q.log); } else if (back && P.name && API) enter($('jGo'), back);
}
if (DEV) window.__game = { P, link, fx, E, hanabi, snd, win, waza, say, callXY, get S() { return S(); }, get me() { return me; }, get room() { return room; }, get screen() { return screen; }, get L() { return L; }, get zones() { return zones; }, get pred() { return pred; }, get pos() { return pos; }, get sentQ() { return sentQ; }, get holdUntil() { return holdUntil; }, play, act, waiting, solo, leave, enter, pump, result, fin, isAuto };
})();
