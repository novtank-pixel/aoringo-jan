// まーじゃんナイト：対局の進行。同じ「種」と同じ「出来事の列」からは、どのスマホでも必ず同じ対局になる。
//   JAN.start(seed, people, opt) → 対局   JAN.apply(S, [番, 席, 種類, 中身…]) → 通ったか   JAN.auto(S) → コンピューターが今する出来事（なければ null）
// 出来事の種類：d 切る  r リーチして切る  t ツモ  k カン  x 九種九牌 ／ p パス  R ロン  P ポン  C チー  K カン ／ n 次へ ／ a おまかせ  b もどる  c 鳴きなし
(function (root) {
'use strict';
const J = root.JYAKU, { ty, isYao, count, shanten, waits, best, doraOf } = J;

// ---------- 乱数（種から決まる） ----------
function rng(str) {
  let h = 1779033703 ^ str.length; for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
  const sd = () => { h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return (h ^= h >>> 16) >>> 0; };
  let a = sd(), b = sd(), c = sd(), d = sd();
  const f = () => { a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0; let t = (a + b) | 0; a = b ^ b >>> 9; b = c + (c << 3) | 0; c = c << 21 | c >>> 11; d = d + 1 | 0; t = t + d | 0; c = c + t | 0; return (t >>> 0) / 4294967296; };
  for (let i = 0; i < 15; i++) f(); return f;
}
const shuffle = (a, f) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sortHand = h => h.sort((a, b) => a - b);

// people = [{id, name, char}]（1〜4人）。足りない席は、だれも選んでいないキャラのコンピューター
function start(seed, people, opt) {
  const f = rng(seed + '/seat'), used = new Set(people.map(p => p.char)), free = shuffle([0, 1, 2, 3, 4, 5, 6].filter(c => !used.has(c)), f);
  while (free.length < 4) free.push(Math.floor(f() * 7));
  const seats = people.slice(0, 4).map(p => ({ id: p.id, name: p.name, char: p.char, cpu: false, away: false, nocall: false }));
  while (seats.length < 4) seats.push({ id: '', name: '', char: free.shift(), cpu: true, away: false, nocall: false });
  shuffle(seats, f);
  const S = { seed, q: 0, seats, len: opt.len === 8 ? 8 : 4, level: opt.level ? 1 : 0, weak: opt.weak ? 1 : 0, kyoku: 0, honba: 0, sticks: 0, score: [25000, 25000, 25000, 25000], no: 0, out: [], log: [] };
  deal(S); return S;
}
const dealer = S => S.kyoku % 4, seatWind = (S, s) => (s - dealer(S) + 4) % 4, roundWind = S => Math.floor(S.kyoku / 4);
const left = S => 122 - S.kans - S.pos;
const yowai = (S, s) => S.weak && S.seats[s].cpu && S.seats[s].char === 2;   // みにぃ（コンピューターの時）だけ、うんと弱い
const auto1 = (S, s) => S.seats[s].cpu || S.seats[s].away;

function deal(S) {
  S.no++; const w = []; for (let i = 0; i < 136; i++) w.push(i); shuffle(w, rng(S.seed + '/' + S.no));
  S.wall = w; S.pos = 52; S.kans = 0; S.kanBy = [];
  S.hand = [0, 1, 2, 3].map(s => sortHand(w.slice(s * 13, s * 13 + 13)));
  S.drawn = null; S.river = [[], [], [], []]; S.meld = [[], [], [], []]; S.riichi = [0, 0, 0, 0]; S.ipp = [0, 0, 0, 0]; S.furi = [0, 0, 0, 0]; S.wait = [[], [], [], []];
  S.virgin = true; S.forbid = []; S.last = null; S.pend = null; S.ans = {}; S.rdecl = -1; S.result = null; S.ok = [0, 0, 0, 0]; S.abort4 = false;
  for (let s = 0; s < 4; s++) S.wait[s] = waits(count(S.hand[s]), 0);
  S.out.push({ e: 'deal' }); S.turn = dealer(S); draw(S, S.turn, false);
}
const doraInd = S => { const a = []; for (let i = 0; i <= S.kans; i++) a.push(S.wall[130 - i * 2]); return a; };
const uraInd = S => { const a = []; for (let i = 0; i <= S.kans; i++) a.push(S.wall[131 - i * 2]); return a; };

function draw(S, s, rin) {
  S.turn = s; S.phase = 'act'; S.forbid = []; S.rin = rin; if (S.furi[s] === 1) S.furi[s] = 0;
  S.drawn = rin ? S.wall[136 - S.kans] : S.wall[S.pos++]; S.q++; S.out.push({ e: 'draw', s, rin });
}
const full = (S, s) => S.drawn != null && S.turn === s ? S.hand[s].concat(S.drawn) : S.hand[s].slice();
function value(S, s, win, o) {
  return best({ hand: o.tsumo ? full(S, s) : S.hand[s].concat(win), melds: S.meld[s], win, tsumo: !!o.tsumo, riichi: S.riichi[s], ippatsu: !!S.ipp[s], rinshan: !!o.tsumo && !!S.rin, chankan: !!o.chankan, last: !o.chankan && left(S) === 0,
    first: !!o.tsumo && S.virgin && !S.river[s].length, seat: seatWind(S, s), round: roundWind(S), dora: doraInd(S).map(t => doraOf(ty(t))), ura: uraInd(S).map(t => doraOf(ty(t))), dealer: s === dealer(S), honba: S.honba });
}

// ---------- 今できること ----------
function acts(S, s) {                                // 自分の番
  const o = { discard: [], riichi: [], tsumo: null, kan: [], kyushu: false }; if (S.phase !== 'act' || S.turn !== s) return o;
  const h = full(S, s), M = S.meld[s].length, closed = !S.meld[s].some(m => m.k !== 'ankan');
  if (S.riichi[s]) o.discard = [S.drawn]; else o.discard = h.filter(t => !S.forbid.includes(ty(t)));
  if (S.drawn == null) return o;
  const c = count(h); if (shanten(c, M) === -1) o.tsumo = value(S, s, S.drawn, { tsumo: true });
  if (!S.riichi[s] && closed && S.score[s] >= 1000 && left(S) >= 4) for (const t of h) { const k = ty(t); if (o.riichi.some(x => ty(x) === k)) { o.riichi.push(t); continue; } c[k]--; if (shanten(c, M) === 0 && waits(c, M).length) o.riichi.push(t); c[k]++; }
  if (left(S) > 0 && S.kans < 4) for (let k = 0; k < 34; k++) {
    if (c[k] === 4) {
      if (!S.riichi[s]) o.kan.push(k);
      else if (ty(S.drawn) === k) { const d = c.slice(); d[k] = 0; const w = waits(d, M + 1); if (w.length === S.wait[s].length && w.every(x => S.wait[s].includes(x))) o.kan.push(k); }
    } else if (c[k] && !S.riichi[s] && S.meld[s].some(m => m.k === 'pon' && ty(m.t[0]) === k)) o.kan.push(k);
  }
  if (S.virgin && !S.river[s].length) o.kyushu = J.YAO.filter(k => c[k]).length >= 9;
  return o;
}
function claims(S, from, t, chankan) {               // だれかが切った牌に、だれが何をできるか
  const P = {}, k = ty(t);
  for (let i = 1; i < 4; i++) {
    const s = (from + i) % 4, o = { ron: null, pon: [], chi: [], kan: false };
    if (S.wait[s].includes(k) && !S.furi[s] && !S.river[s].some(r => S.wait[s].includes(ty(r.t)))) o.ron = value(S, s, t, { chankan });
    if (!chankan && !S.riichi[s] && left(S) > 0 && !S.seats[s].nocall) {
      const same = S.hand[s].filter(x => ty(x) === k);
      if (same.length >= 2 && canCut(S, s, same.slice(0, 2), [k])) { const seen = new Set(); for (let a = 0; a < same.length; a++) for (let b = a + 1; b < same.length; b++) { const r = (J.RED.has(same[a]) ? 1 : 0) + (J.RED.has(same[b]) ? 1 : 0); if (!seen.has(r)) { seen.add(r); o.pon.push([same[a], same[b]]); } } }
      if (same.length === 3 && S.kans < 4) o.kan = true;
      if (i === 1 && k < 27) for (const [a, b] of [[-2, -1], [-1, 1], [1, 2]]) {
        const n = k % 9; if (n + a < 0 || n + b > 8) continue; const A = S.hand[s].filter(x => ty(x) === k + a), B = S.hand[s].filter(x => ty(x) === k + b); if (!A.length || !B.length) continue;
        const pick = l => { const r = l.find(x => J.RED.has(x)), q = l.find(x => !J.RED.has(x)); return [q, r].filter(x => x != null); };
        for (const x of pick(A)) for (const y of pick(B)) if (canCut(S, s, [x, y], swap(k, a, b))) o.chi.push([x, y]);
      }
    }
    if (o.ron || o.pon.length || o.chi.length || o.kan) P[s] = o;
  }
  return P;
}
const swap = (k, a, b) => { const f = [k], n = k % 9; if (a === 1 && n + 3 <= 8) f.push(k + 3); if (b === -1 && n - 3 >= 0) f.push(k - 3); return f; };   // 喰い替えになる牌
const canCut = (S, s, use, forbid) => S.hand[s].some(x => !use.includes(x) && !forbid.includes(ty(x)));

// ---------- 出来事を進める ----------
function apply(S, ev) {
  const [q, s, k, a, b] = ev; if (!(s >= 0 && s < 4)) return false;
  const seat = S.seats[s];
  if (k === 'a') { if (seat.cpu || seat.away) return false; seat.away = true; S.out.push({ e: 'away', s }); return true; }
  if (k === 'b') { if (seat.cpu || !seat.away) return false; seat.away = false; S.out.push({ e: 'back', s }); return true; }
  if (k === 'c') { if (seat.cpu) return false; seat.nocall = !!a; return true; }
  if (q !== S.q) return false;
  if (S.phase === 'act') {
    if (s !== S.turn) return false; const o = acts(S, s);
    if (k === 'd') { if (!o.discard.includes(a)) return false; discard(S, s, a, false); return true; }
    if (k === 'r') { if (!o.riichi.includes(a)) return false; discard(S, s, a, true); return true; }
    if (k === 't') { if (!o.tsumo) return false; win(S, [{ s, v: o.tsumo }], -1, S.drawn); return true; }
    if (k === 'k') { if (!o.kan.includes(a)) return false; kan(S, s, a); return true; }
    if (k === 'x') { if (!o.kyushu) return false; finish(S, { type: 'abort', name: '九種九牌', by: s, delta: [0, 0, 0, 0] }); return true; }
    return false;
  }
  if (S.phase === 'claim') {
    const o = S.pend[s]; if (!o || S.ans[s]) return false; let r = null;
    if (k === 'p') r = { rank: 0 };
    else if (k === 'R' && o.ron) r = { rank: 3, ron: o.ron };
    else if (k === 'P' && o.pon.some(p => p[0] === a && p[1] === b)) r = { rank: 2, k: 'pon', use: [a, b] };
    else if (k === 'K' && o.kan) r = { rank: 2, k: 'kan' };
    else if (k === 'C' && o.chi.some(p => p[0] === a && p[1] === b)) r = { rank: 1, k: 'chi', use: [a, b] };
    if (!r) return false; S.ans[s] = r; settle(S); return true;
  }
  if (S.phase === 'end') { if (k !== 'n' || S.ok[s]) return false; S.ok[s] = 1; if (S.ok.every(Boolean)) next(S); return true; }
  return false;
}
function rewait(S, s) { S.wait[s] = waits(count(S.hand[s]), S.meld[s].length); }
function discard(S, s, t, rc) {
  const cut = t === S.drawn && S.drawn != null; if (!cut) { S.hand[s].splice(S.hand[s].indexOf(t), 1); if (S.drawn != null) S.hand[s].push(S.drawn); sortHand(S.hand[s]); }
  S.drawn = null; S.forbid = []; S.ipp[s] = 0;
  if (rc) { S.riichi[s] = S.virgin && !S.river[s].length ? 2 : 1; S.ipp[s] = 1; S.rdecl = s; }
  S.river[s].push({ t, cut, rc, taken: false }); if (s === (dealer(S) + 3) % 4 || S.river[s].length > 1) S.virgin = false;
  rewait(S, s); S.last = { s, t, chankan: false }; S.out.push({ e: rc ? 'riichi' : 'discard', s, t, cut }); open(S, claims(S, s, t, false));
}
function open(S, P) { S.phase = 'claim'; S.pend = P; S.ans = {}; S.q++; if (!Object.keys(P).length) passed(S); }
function settle(S) {                                 // 返事がそろったか、そろわなくても結果が決まったら進める
  const P = S.pend, rank = o => o.ron ? 3 : o.pon.length || o.kan ? 2 : 1, wait = Object.keys(P).filter(s => !S.ans[s]).map(s => rank(P[s])), top = Math.max(0, ...Object.values(S.ans).map(r => r.rank));
  if (wait.length && Math.max(...wait) >= top) return;
  if (!top) return passed(S);
  const from = S.last.s, order = [1, 2, 3].map(i => (from + i) % 4);
  if (top === 3) { win(S, order.filter(s => S.ans[s] && S.ans[s].rank === 3).map(s => ({ s, v: S.ans[s].ron })), from, S.last.t); return; }
  const s = order.find(x => S.ans[x] && S.ans[x].rank === top), r = S.ans[s], t = S.last.t; settleRiichi(S); missed(S);
  const use = r.k === 'kan' ? S.hand[s].filter(x => ty(x) === ty(t)) : r.use; S.hand[s] = S.hand[s].filter(x => !use.includes(x));
  S.river[from][S.river[from].length - 1].taken = true; S.virgin = false; S.ipp = [0, 0, 0, 0];
  S.meld[s].push({ k: r.k, t: sortHand(use.concat(t)), got: t, from }); S.pend = null; S.last = null; S.out.push({ e: 'call', s, k: r.k, from });
  if (r.k === 'kan') { rewait(S, s); S.kans++; S.kanBy.push(s); S.abort4 = S.kans === 4 && new Set(S.kanBy).size > 1; draw(S, s, true); return; }
  S.turn = s; S.phase = 'act'; S.drawn = null; S.rin = false; S.q++;
  const k = ty(t); S.forbid = r.k === 'pon' ? [k] : swap(k, ty(use[0]) - k, ty(use[1]) - k);
}
function settleRiichi(S) { if (S.rdecl >= 0) { S.score[S.rdecl] -= 1000; S.sticks++; S.out.push({ e: 'stick', s: S.rdecl }); S.rdecl = -1; } }
function missed(S) { if (!S.last) return; for (let s = 0; s < 4; s++) if (s !== S.last.s && S.wait[s].includes(ty(S.last.t))) S.furi[s] = S.riichi[s] ? 2 : Math.max(1, S.furi[s]); }   // 見のがすとフリテン
function passed(S) {
  settleRiichi(S); missed(S); const l = S.last; S.pend = null;
  if (l.chankan) { S.last = null; S.kans++; S.kanBy.push(l.s); S.abort4 = S.kans === 4 && new Set(S.kanBy).size > 1; draw(S, l.s, true); return; }
  if (S.abort4) return finish(S, { type: 'abort', name: '四開槓', delta: [0, 0, 0, 0] });
  if (S.riichi.every(Boolean)) return finish(S, { type: 'abort', name: '四家立直', delta: [0, 0, 0, 0] });
  if (left(S) === 0) return exhaust(S);
  draw(S, (l.s + 1) % 4, false);
}
function kan(S, s, k) {
  const h = full(S, s), four = h.filter(x => ty(x) === k); S.virgin = false; S.ipp = [0, 0, 0, 0];
  const rest = h.filter(x => ty(x) !== k); S.hand[s] = sortHand(rest); S.drawn = null;
  if (four.length === 4) { S.meld[s].push({ k: 'ankan', t: four, got: null, from: s }); S.kans++; S.kanBy.push(s); S.abort4 = S.kans === 4 && new Set(S.kanBy).size > 1; rewait(S, s); S.out.push({ e: 'call', s, k: 'ankan', from: s }); draw(S, s, true); return; }
  const m = S.meld[s].find(x => x.k === 'pon' && ty(x.t[0]) === k); m.k = 'kan'; m.add = four[0]; m.t = sortHand(m.t.concat(four)); rewait(S, s); S.out.push({ e: 'call', s, k: 'kakan', from: s });
  S.last = { s, t: four[0], chankan: true }; open(S, claims(S, s, four[0], true));
}
function win(S, ws, from, t) {
  const d = [0, 0, 0, 0], D = dealer(S);
  if (S.rdecl >= 0 && from === S.rdecl) S.rdecl = -1;                        // リーチの牌でロンされたら、棒は出さない
  ws.forEach(({ s, v }, i) => {
    const hb = i === 0 ? S.honba : 0;
    if (from < 0) for (let o = 0; o < 4; o++) { if (o === s) continue; const p = (o === D ? v.each[1] : v.each[0]) + hb * 100; d[o] -= p; d[s] += p; }
    else { d[from] -= v.pay + hb * 300; d[s] += v.pay + hb * 300; }
    if (i === 0) d[s] += S.sticks * 1000;
  });
  const wins = ws.map(({ s, v }) => ({ s, v, hand: sortHand(from < 0 ? S.hand[s].slice() : S.hand[s].slice()), meld: S.meld[s], win: t }));
  finish(S, { type: from < 0 ? 'tsumo' : 'ron', from, wins, delta: d, sticks: S.sticks, honba: S.honba }); S.sticks = 0;
}
function exhaust(S) {
  const ten = [0, 1, 2, 3].map(s => S.wait[s].length > 0), n = ten.filter(Boolean).length, d = [0, 0, 0, 0], D = dealer(S);
  const nag = [0, 1, 2, 3].filter(s => S.river[s].length && S.river[s].every(r => !r.taken && isYao(ty(r.t))));
  if (nag.length) for (const s of nag) for (let o = 0; o < 4; o++) { if (o === s) continue; const p = s === D || o === D ? 4000 : 2000; d[o] -= p; d[s] += p; }
  else if (n > 0 && n < 4) for (let s = 0; s < 4; s++) d[s] = ten[s] ? 3000 / n : -3000 / (4 - n);
  finish(S, { type: 'draw', name: nag.length ? '流し満貫' : '流局', ten, nag, delta: d });
}
function finish(S, r) {
  S.phase = 'end'; S.pend = null; S.q++; r.before = S.score.slice(); S.score = S.score.map((v, i) => v + r.delta[i]); r.after = S.score.slice(); r.dora = doraInd(S); r.ura = uraInd(S); r.kyoku = S.kyoku; r.honba0 = S.honba; S.result = r; S.ok = [0, 0, 0, 0];
  const D = dealer(S), won = r.wins && r.wins.some(w => w.s === D); r.again = !!won || r.type === 'abort' || (r.type === 'draw' && r.ten[D]);
  const topD = S.score.every((v, i) => i === D || v < S.score[D]), lastK = S.kyoku >= S.len - 1;
  r.over = S.score.some(v => v < 0) || (lastK && (!r.again || (r.type !== 'abort' && topD)));
  S.log.push({ kyoku: S.kyoku, honba: S.honba, type: r.type, name: r.name || '', wins: (r.wins || []).map(w => ({ s: w.s, yaku: w.v.yaku, han: w.v.han, fu: w.v.fu, rank: w.v.rank, pay: w.v.pay })), from: r.from, delta: r.delta });
  S.out.push({ e: 'end', r });
}
function next(S) {
  const r = S.result; S.q++;
  if (r.over) { if (S.sticks) { const top = rank(S)[0]; S.score[top] += S.sticks * 1000; S.sticks = 0; } S.phase = 'over'; S.out.push({ e: 'over' }); return; }
  if (r.again || r.type === 'draw') S.honba++; else S.honba = 0;
  if (!r.again) S.kyoku++; deal(S);
}
const rank = S => [0, 1, 2, 3].sort((a, b) => S.score[b] - S.score[a] || a - b);   // 同点は、はじめの親に近い席が上

// ---------- コンピューター ----------
function seen(S, s) {                                // 自分から見えている枚数
  const c = count(full(S, s)); for (const i of doraInd(S)) c[ty(i)]++;
  for (let o = 0; o < 4; o++) { for (const r of S.river[o]) if (!r.taken) c[ty(r.t)]++; for (const m of S.meld[o]) for (const t of m.t) c[ty(t)]++; }
  return c;
}
const worth = (S, s, k) => { let v = 0; if (k >= 31) v++; if (k === 27 + seatWind(S, s)) v++; if (k === 27 + roundWind(S)) v++; return v; };
function danger(S, s, k, vis) {                      // リーチしている人への危なさ（0＝安全）
  let d = 0;
  for (let o = 0; o < 4; o++) { if (o === s || !S.riichi[o]) continue;
    if (S.river[o].some(r => ty(r.t) === k)) continue; let p;
    const after = S.river[o].findIndex(r => r.rc); let safe = false; for (let e = 0; e < 4 && !safe; e++) if (e !== o) for (const r of S.river[e]) if (r.n > after && ty(r.t) === k && r.sinceR && r.sinceR.includes(o)) { safe = true; break; }
    if (safe) continue;
    if (k >= 27) p = vis[k] >= 3 ? 1 : vis[k] === 2 ? 3 : 6;
    else { const n = k % 9, b = k - n, has = m => m >= 0 && m < 9 && S.river[o].some(r => ty(r.t) === b + m), lo = n < 3 || has(n - 3), hi = n > 5 || has(n + 3); p = lo && hi ? (n === 0 || n === 8 ? 2 : 4) : n === 0 || n === 8 ? 6 : n === 1 || n === 7 ? 8 : 10; }
    d += p * (o === dealer(S) ? 1.4 : 1);
  }
  return d;
}
// 切る牌の候補を良い順に。各候補に、あと何枚で聴牌か(sh)・受け入れの枚数(uke)・点(score) を付ける
function choices(S, s, calm) {                        // calm＝リーチを気にしない
  const h = full(S, s), M = S.meld[s].length, vis = seen(S, s), c = count(h), dora = doraInd(S).map(t => doraOf(ty(t))), okT = acts(S, s).discard, kinds = new Map();
  for (const t of okT) { const k = ty(t); if (!kinds.has(k) || (J.RED.has(kinds.get(k)) && !J.RED.has(t))) kinds.set(k, t); }   // 同じなら赤は残す
  const open = S.meld[s].some(m => m.k !== 'ankan'), yk = S.meld[s].some(m => m.k !== 'chi' && worth(S, s, ty(m.t[0]))), handYk = [27, 28, 29, 30, 31, 32, 33].some(k => c[k] >= 2 && worth(S, s, k));
  const tan = open && !yk && !handYk, threat = !calm && [0, 1, 2, 3].some(o => o !== s && S.riichi[o]), L = [];
  for (const [k, t] of kinds) { c[k]--; const sh = shanten(c, M); L.push({ k, t, sh, uke: 0, list: [] }); c[k]++; }
  const min = Math.min(...L.map(x => x.sh));
  for (const x of L) {
    c[x.k]--; if (x.sh <= min + (threat ? 1 : 0)) for (let i = 0; i < 34; i++) { const n = 4 - vis[i]; if (n <= 0 || c[i] >= 4) continue; if (i < 27 || c[i]) { c[i]++; if (shanten(c, M) < x.sh) { x.uke += n; x.list.push([i, n]); } c[i]--; } else if (x.sh >= 5) { c[i]++; if (shanten(c, M) < x.sh) { x.uke += n; x.list.push([i, n]); } c[i]--; } }
    c[x.k]++;
    let v = -x.sh * 120 + x.uke * (x.sh <= 1 ? 1.6 : 1);
    v -= dora.filter(d => d === x.k).length * 14 + (J.RED.has(x.t) ? 14 : 0);
    if (x.k >= 27) { const w = worth(S, s, x.k); if (c[x.k] >= 2) v -= w * 10; else v += vis[x.k] >= 3 ? 7 : w ? 2 : 5; } else { const n = x.k % 9; v += n === 0 || n === 8 ? 3 : n === 1 || n === 7 ? 1.5 : 0; if (n === 4) v -= 1; }
    if (tan) v += isYao(x.k) ? 60 : 0;
    if (threat) { const dg = danger(S, s, x.k, vis); x.dg = dg; v -= min >= 2 ? dg * 40 : min === 1 ? dg * 9 : dg * 2.5; }
    x.score = v;
  }
  return L.sort((a, b) => b.score - a.score || a.t - b.t);
}
const WEAK = [0.4, 3, 0.5];                          // みにぃ：良くない牌を切る割合・何番目までの牌を切るか・リーチを忘れる割合
function auto(S) {
  if (S.phase === 'act') {
    const s = S.turn;
    if (!auto1(S, s)) {                              // 人がリーチしたあとは、何もできない牌なら自動で切る
      if (S.riichi[s] && S.drawn != null) { const o = acts(S, s); if (!o.tsumo && !o.kan.length) return [S.q, s, 'd', S.drawn]; } return null;
    }
    const o = acts(S, s), weak = yowai(S, s), easy = weak || S.seats[s].cpu && !S.level, f = rng(S.seed + '/c/' + S.no + '/' + S.q);
    if (o.tsumo) return [S.q, s, 't']; if (S.riichi[s]) return [S.q, s, 'd', S.drawn];
    if (o.kyushu && shanten(count(full(S, s)), 0) > 3) return [S.q, s, 'x'];
    const threat = [0, 1, 2, 3].some(x => x !== s && S.riichi[x]);
    if (o.kan.length && !threat && !easy) for (const k of o.kan) { const c = count(full(S, s)), M = S.meld[s].length, before = shanten(c, M), an = c[k] === 4; c[k] = 0; if (shanten(c, M + (an ? 1 : 0)) <= before) return [S.q, s, 'k', k]; }
    const L = choices(S, s, weak); let x = L[0]; if (weak) { const r = f(); if (x.sh > 0 && r < WEAK[0]) x = L[Math.min(L.length - 1, 1 + Math.floor(f() * WEAK[1]))]; } else if (easy && L[1] && L[1].sh === x.sh && x.sh > 0 && f() < 0.35) x = L[1];
    if (o.riichi.includes(x.t) && x.uke > 0 && !(easy && f() < (weak ? WEAK[2] : 0.4))) return [S.q, s, 'r', x.t];
    return [S.q, s, 'd', x.t];
  }
  if (S.phase === 'claim') { for (let i = 1; i < 4; i++) { const s = (S.last.s + i) % 4; if (S.pend[s] && !S.ans[s] && auto1(S, s)) return claim(S, s, S.pend[s]); } return null; }
  if (S.phase === 'end') { for (let s = 0; s < 4; s++) if (!S.ok[s] && auto1(S, s)) return [S.q, s, 'n']; }
  return null;
}
function claim(S, s, o) {
  const pass = [S.q, s, 'p']; if (o.ron) return [S.q, s, 'R']; if (S.seats[s].cpu && !S.level || S.seats[s].away || yowai(S, s)) return pass;   // やさしい相手は鳴かない
  if ([0, 1, 2, 3].some(x => x !== s && S.riichi[x])) return pass;
  const k = ty(S.last.t), c = count(S.hand[s]), M = S.meld[s].length, now = shanten(c, M), had = S.meld[s].some(m => m.k !== 'chi' && worth(S, s, ty(m.t[0]))), w = worth(S, s, k);
  const after = use => { const d = c.slice(); for (const t of use) d[ty(t)]--; let b = 9; for (let i = 0; i < 34; i++) if (d[i]) { d[i]--; b = Math.min(b, shanten(d, M + 1)); d[i]++; } return b; };
  const simple = use => !isYao(k) && use.every(t => !isYao(ty(t))) && S.meld[s].every(m => m.t.every(t => !isYao(ty(t)))) && S.hand[s].filter(t => isYao(ty(t))).length <= 2;
  if (o.pon.length) { const u = o.pon[o.pon.length - 1]; if (w && (after(u) < now || now <= 2 && after(u) <= now)) return [S.q, s, 'P', u[0], u[1]]; if ((had || simple(u)) && now <= 3 && after(u) < now) return [S.q, s, 'P', u[0], u[1]]; }
  for (const u of o.chi) if ((had || simple(u)) && now <= 3 && after(u) < now) return [S.q, s, 'C', u[0], u[1]];
  return pass;
}
// リーチの後に通った牌（安全牌）を覚える
const apply0 = apply;
function applyMark(S, ev) { const l0 = S.last, r = apply0(S, ev); if (r && S.last && S.last !== l0 && !S.last.chankan) { const v = S.river[S.last.s], x = v[v.length - 1]; if (x && !x.sinceR) { x.sinceR = [0, 1, 2, 3].filter(o => S.riichi[o] && o !== S.last.s); x.n = 99; } } return r; }
root.JAN = { start, apply: applyMark, auto, acts, choices, seen, rank, dealer, seatWind, roundWind, left, doraInd, uraInd, full, rng };
})(typeof window !== 'undefined' ? window : globalThis);
