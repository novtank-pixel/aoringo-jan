// まーじゃんナイト：手の形・役・点数の計算（画面や通信には関わらない）
// 牌の番号は 0〜135。4で割った商が種類：0-8 萬子／9-17 筒子／18-26 索子／27-33 東南西北白發中。赤い5は 16・52・88
(function (root) {
'use strict';
const RED = new Set([16, 52, 88]), YAO = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
const ty = t => t >> 2, isYao = k => k >= 27 || k % 9 === 0 || k % 9 === 8;
const count = ids => { const c = new Array(34).fill(0); for (const t of ids) c[t >> 2]++; return c; };

// ---------- あと何枚で聴牌か（向聴数。-1＝あがり、0＝聴牌） ----------
// 1つの種類（9枚分）について「頭あり・なし」「面子の数」ごとに、作れる「あと1枚」の組の最大数を覚えておく
const memo = [new Map(), new Map()];
function part(c, from, honor) {
  const n = honor ? 7 : 9; let key = 0; for (let i = 0; i < n; i++) key = key * 5 + c[from + i];
  const M = memo[honor ? 1 : 0]; let r = M.get(key); if (r) return r;
  const a = []; for (let i = 0; i < n; i++) a.push(c[from + i]);
  r = [[-1, -1, -1, -1, -1], [-1, -1, -1, -1, -1]];
  (function go(i, p, m, t) {
    while (i < n && !a[i]) i++;
    if (i >= n) { if (m < 5 && r[p][m] < t) r[p][m] = t; return; }
    if (a[i] >= 3) { a[i] -= 3; go(i, p, m + 1, t); a[i] += 3; }
    if (a[i] >= 2) { a[i] -= 2; if (!p) go(i, 1, m, t); go(i, p, m, t + 1); a[i] += 2; }
    if (!honor) {
      const b = i + 1 < 9 && a[i + 1], d = i + 2 < 9 && a[i + 2];
      if (b && d) { a[i]--; a[i + 1]--; a[i + 2]--; go(i, p, m + 1, t); a[i]++; a[i + 1]++; a[i + 2]++; }
      if (b) { a[i]--; a[i + 1]--; go(i, p, m, t + 1); a[i]++; a[i + 1]++; }
      if (d) { a[i]--; a[i + 2]--; go(i, p, m, t + 1); a[i]++; a[i + 2]++; }
    }
    a[i]--; go(i, p, m, t); a[i]++;
  })(0, 0, 0, 0);
  M.set(key, r); return r;
}
function shanten(c, melds) {
  let dp = [[0, -1, -1, -1, -1], [-1, -1, -1, -1, -1]];
  for (let s = 0; s < 4; s++) {
    const q = part(c, s * 9, s === 3), nx = [[-1, -1, -1, -1, -1], [-1, -1, -1, -1, -1]];
    for (let p = 0; p < 2; p++) for (let m = 0; m < 5; m++) { const v = dp[p][m]; if (v < 0) continue;
      for (let p2 = 0; p2 + p < 2; p2++) for (let m2 = 0; m2 + m < 5; m2++) { const w = q[p2][m2]; if (w >= 0 && nx[p + p2][m + m2] < v + w) nx[p + p2][m + m2] = v + w; } }
    dp = nx;
  }
  let best = 8;
  for (let p = 0; p < 2; p++) for (let m = 0; m + melds < 5; m++) { const t = dp[p][m]; if (t < 0) continue; const M = m + melds; best = Math.min(best, 8 - 2 * M - Math.min(t, 4 - M) - p); }
  if (!melds) {
    let pair = 0, kind = 0, yk = 0, yp = 0; for (let i = 0; i < 34; i++) if (c[i]) { kind++; if (c[i] > 1) pair++; }
    for (const i of YAO) if (c[i]) { yk++; if (c[i] > 1) yp = 1; }
    best = Math.min(best, 6 - pair + Math.max(0, 7 - kind), 13 - yk - yp);
  }
  return best;
}
// 聴牌している13枚（鳴きの分は少ない）の、待ちの種類
function waits(c, melds) {
  if (shanten(c, melds) !== 0) return [];
  const w = []; for (let i = 0; i < 34; i++) if (c[i] < 4) { c[i]++; if (shanten(c, melds) === -1) w.push(i); c[i]--; } return w;
}

// ---------- 面子に分ける ----------
function split(c) {
  const out = [], sets = [];
  const go = (i, pair) => {
    while (i < 34 && !c[i]) i++;
    if (i >= 34) { out.push({ pair, sets: sets.slice() }); return; }
    if (c[i] >= 3) { c[i] -= 3; sets.push({ r: 0, i }); go(i, pair); sets.pop(); c[i] += 3; }
    if (i < 27 && i % 9 < 7 && c[i + 1] && c[i + 2]) { c[i]--; c[i + 1]--; c[i + 2]--; sets.push({ r: 1, i }); go(i, pair); sets.pop(); c[i]++; c[i + 1]++; c[i + 2]++; }
  };
  for (let p = 0; p < 34; p++) if (c[p] >= 2) { c[p] -= 2; go(0, p); c[p] += 2; }
  return out;
}

// ---------- 役と点数 ----------
// x = { hand:[あがり牌も入れた手の中の牌], melds:[{k:'chi'|'pon'|'kan'|'ankan', t:[牌]}], win:牌, tsumo, riichi:0|1|2, ippatsu, rinshan, chankan, last, first,
//       seat:自分の風(0-3), round:場の風(0-3), dora:[種類], ura:[種類], honba, dealer:親か }
function best(x) {
  const open = x.melds.some(m => m.k !== 'ankan'), men = !open, w = ty(x.win), c = count(x.hand), all = count(x.hand.concat(...x.melds.map(m => m.t)));
  const res = [], M = x.melds.map(m => ({ r: m.k === 'chi' ? 1 : 0, i: Math.min(...m.t.map(ty)), kan: m.k === 'kan' || m.k === 'ankan', open: m.k !== 'ankan' }));
  const base = [];
  if (x.riichi) base.push(x.riichi === 2 ? ['ダブル立直', 2] : ['立直', 1]);
  if (x.ippatsu && x.riichi) base.push(['一発', 1]);
  if (x.tsumo && men) base.push(['門前清自摸和', 1]);
  if (x.rinshan) base.push(['嶺上開花', 1]); if (x.chankan) base.push(['槍槓', 1]);
  if (x.last && !x.rinshan) base.push([x.tsumo ? '海底摸月' : '河底撈魚', 1]);
  const kinds = []; for (let i = 0; i < 34; i++) if (all[i]) kinds.push(i);
  const suits = new Set(kinds.filter(k => k < 27).map(k => Math.floor(k / 9))), hon = kinds.some(k => k >= 27);
  const tanyao = !kinds.some(isYao), yaoOnly = kinds.every(isYao);
  if (tanyao) base.push(['断么九', 1]);
  const flush = suits.size === 1 ? (hon ? ['混一色', men ? 3 : 2] : ['清一色', men ? 6 : 5]) : null;
  const sky = x.first ? [[x.dealer ? '天和' : '地和', 1]] : [];
  const honors = !suits.size, term = !hon && yaoOnly;

  if (!x.melds.length) {
    let yk = 0, pr = 0; for (const i of YAO) if (c[i]) { yk++; if (c[i] > 1) pr = 1; }
    if (yk === 13 && pr) res.push(make(x, [], 0, sky.concat([['国士無双', 1]])));
    if (kinds.length === 7 && kinds.every(k => c[k] === 2)) {
      const ym = sky.concat(honors ? [['字一色', 1]] : []), y = base.concat([['七対子', 2]]); if (flush) y.push(flush); if (yaoOnly) y.push(['混老頭', 2]);
      res.push(make(x, y, 25, ym));
    }
  }
  for (const d of split(c)) {
    if (d.sets.length + M.length !== 4) continue;
    // あがり牌が、頭・どの面子に入ったと見るかを全部ためす
    const spots = []; if (d.pair === w) spots.push(-1); const seen = new Set();
    d.sets.forEach((s, j) => { const has = s.r ? w >= s.i && w <= s.i + 2 : s.i === w, k = s.r + ':' + s.i; if (has && !seen.has(k)) { seen.add(k); spots.push(j); } });
    for (const sp of spots) {
      const sets = d.sets.map((s, j) => ({ r: s.r, i: s.i, kan: false, open: false, ron: !x.tsumo && j === sp && !s.r })).concat(M);
      res.push(one(x, sets, d.pair, sp < 0 ? null : d.sets[sp], w, { base, men, flush, sky, honors, term, yaoOnly, all, suits, hon }));
    }
  }
  let top = null; for (const r of res) if (r && (!top || r.pay > top.pay || (r.pay === top.pay && (r.han > top.han || (r.han === top.han && r.fu > top.fu))))) top = r;
  return top;
}
function one(x, sets, pair, ws, w, k) {
  const { men, flush } = k, runs = sets.filter(s => s.r), trip = sets.filter(s => !s.r), y = k.base.slice(), ym = k.sky.slice();
  const val = p => (p >= 31 ? 1 : 0) + (p === 27 + x.seat ? 1 : 0) + (p === 27 + x.round ? 1 : 0);
  // 待ちの形
  let wait = 'tanki'; if (ws) { if (!ws.r) wait = 'shanpon'; else { const n = w - ws.i, p = ws.i % 9; wait = n === 1 ? 'kanchan' : (n === 2 && p === 0) || (n === 0 && p === 6) ? 'penchan' : 'ryanmen'; } }
  const pinfu = men && runs.length === 4 && !val(pair) && wait === 'ryanmen';
  if (pinfu) y.push(['平和', 1]);
  // 符
  let fu = 20; if (pinfu) fu = x.tsumo ? 20 : 30; else {
    if (men && !x.tsumo) fu += 10; if (x.tsumo) fu += 2;
    for (const s of trip) { let f = isYao(s.i) ? 4 : 2; if (!s.open && !s.ron) f *= 2; if (s.kan) f *= 4; fu += f; }
    fu += 2 * val(pair); if (wait !== 'ryanmen' && wait !== 'shanpon') fu += 2;
    fu = Math.ceil(fu / 10) * 10; if (fu < 30) fu = 30;
  }
  // 順子の役
  const rc = {}; for (const s of runs) rc[s.i] = (rc[s.i] || 0) + 1;
  if (men) { const dbl = Object.values(rc).reduce((a, n) => a + Math.floor(n / 2), 0); if (dbl === 2) y.push(['二盃口', 3]); else if (dbl === 1) y.push(['一盃口', 1]); }
  for (let n = 0; n < 7; n++) if (rc[n] && rc[n + 9] && rc[n + 18]) { y.push(['三色同順', men ? 2 : 1]); break; }
  for (let s = 0; s < 27; s += 9) if (rc[s] && rc[s + 3] && rc[s + 6]) { y.push(['一気通貫', men ? 2 : 1]); break; }
  // 刻子の役
  const ti = new Set(trip.map(s => s.i)), anko = trip.filter(s => !s.open && !s.ron).length, kans = trip.filter(s => s.kan).length;
  for (const [i, n] of [[31, '白'], [32, '發'], [33, '中']]) if (ti.has(i)) y.push(['役牌 ' + n, 1]);
  if (ti.has(27 + x.round)) y.push(['場風 ' + '東南西北'[x.round], 1]); if (ti.has(27 + x.seat)) y.push(['自風 ' + '東南西北'[x.seat], 1]);
  if (trip.length === 4) y.push(['対々和', 2]); if (anko === 3) y.push(['三暗刻', 2]); if (kans === 3) y.push(['三槓子', 2]);
  for (let n = 0; n < 9; n++) if (ti.has(n) && ti.has(n + 9) && ti.has(n + 18)) { y.push(['三色同刻', 2]); break; }
  const dr = [31, 32, 33].filter(i => ti.has(i)).length, wd = [27, 28, 29, 30].filter(i => ti.has(i)).length;
  if (dr === 2 && pair >= 31) y.push(['小三元', 2]);
  if (k.yaoOnly) y.push(['混老頭', 2]);
  else if (isYao(pair) && sets.every(s => s.r ? s.i % 9 === 0 || s.i % 9 === 6 : isYao(s.i))) y.push(k.hon ? ['混全帯么九', men ? 2 : 1] : ['純全帯么九', men ? 3 : 2]);
  if (flush) y.push(flush);
  // 役満
  if (anko === 4) ym.push(['四暗刻', 1]); if (dr === 3) ym.push(['大三元', 1]); if (wd === 4) ym.push(['大四喜', 1]); else if (wd === 3 && pair >= 27 && pair <= 30) ym.push(['小四喜', 1]);
  if (k.honors) ym.push(['字一色', 1]); if (k.term) ym.push(['清老頭', 1]); if (kans === 4) ym.push(['四槓子', 1]);
  if (k.all.every((n, i) => !n || [19, 20, 21, 23, 25, 32].includes(i))) ym.push(['緑一色', 1]);
  if (men && !x.melds.length && k.suits.size === 1 && !k.hon) { const s = [...k.suits][0] * 9; let ok = true; for (let i = 0; i < 9; i++) if (k.all[s + i] < (i === 0 || i === 8 ? 3 : 1)) ok = false; if (ok) ym.push(['九蓮宝燈', 1]); }
  return make(x, y, fu, ym);
}
const up = n => Math.ceil(n / 100) * 100;
function make(x, y, fu, ym) {
  if (!ym.length && !y.length) return null;                                  // 役なし
  let han = 0, yaku, b, rank = '';
  if (ym.length) { yaku = ym.map(v => [v[0], 13]); han = 13 * ym.length; b = 8000 * ym.length; rank = ym.length > 1 ? ['', '', '二倍', '三倍', '四倍', '五倍', '六倍'][ym.length] + '役満' : '役満'; }
  else {
    yaku = y.slice(); const tiles = x.hand.concat(...x.melds.map(m => m.t)), n = l => l.reduce((a, d) => a + tiles.filter(t => ty(t) === d).length, 0);
    const d = n(x.dora), r = tiles.filter(t => RED.has(t)).length, u = x.riichi ? n(x.ura) : 0;
    if (d) yaku.push(['ドラ', d]); if (r) yaku.push(['赤ドラ', r]); if (u) yaku.push(['裏ドラ', u]);
    han = yaku.reduce((a, v) => a + v[1], 0);
    b = han >= 13 ? 8000 : han >= 11 ? 6000 : han >= 8 ? 4000 : han >= 6 ? 3000 : Math.min(2000, fu * Math.pow(2, 2 + han));
    rank = han >= 13 ? '数え役満' : han >= 11 ? '三倍満' : han >= 8 ? '倍満' : han >= 6 ? '跳満' : b === 2000 ? '満貫' : '';
  }
  // pay＝本場をのぞいた点。ツモの時は [子の払い, 親の払い]
  const each = x.tsumo ? (x.dealer ? [up(b * 2), up(b * 2)] : [up(b), up(b * 2)]) : null;
  const pay = x.tsumo ? (x.dealer ? each[0] * 3 : each[0] * 2 + each[1]) : up(b * (x.dealer ? 6 : 4));
  return { yaku, han, fu, rank, pay, each, yakuman: ym.length };
}
const doraOf = i => i < 27 ? Math.floor(i / 9) * 9 + (i % 9 + 1) % 9 : i < 31 ? 27 + (i - 26) % 4 : 31 + (i - 30) % 3;
root.JYAKU = { RED, YAO, ty, isYao, count, shanten, waits, split, best, doraOf };
})(typeof window !== 'undefined' ? window : globalThis);
