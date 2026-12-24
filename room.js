// まーじゃんナイト：部屋。出来事の列を中継係とやりとりし、順番どおりに対局へ流す。
// 出来事：['H',種] ['J',id,名前,キャラ] ['L',id] ['O',長さ,強さ,みにぃを弱くするか（ver.7から1。前の版で始めた対局は無しのまま続けられる）] ['S',何試合目] ['N',何試合目] ['M',id,ひとこと] ['T',id,席,名前]  と、対局の出来事 [番,席,種類,…]
(function (root) {
'use strict';
const E = root.JAN, same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// 部屋のようす（だれがいるか・対局中か）。出来事を1つずつ入れる
function fresh() { return { seed: '', people: [], opt: { len: 4, level: 1 }, game: 0, S: null }; }
function feed(R, ev) {                               // 通ったら true
  const k = ev[0];
  if (k === 'H') { R.seed = String(ev[1]); return true; }
  if (k === 'J') { const p = R.people.find(x => x.id === ev[1]); if (R.S) return false; const name = String(ev[2]).slice(0, 8), char = Math.max(0, Math.min(6, ev[3] | 0)); if (p) { p.name = name; p.char = char; return true; } if (R.people.length >= 4) return false; R.people.push({ id: String(ev[1]), name, char }); return true; }
  if (k === 'L') { if (R.S) return false; const n = R.people.length; R.people = R.people.filter(x => x.id !== ev[1]); return R.people.length < n; }
  if (k === 'O') { if (R.S) return false; R.opt = { len: ev[1] === 8 ? 8 : 4, level: ev[2] ? 1 : 0, weak: ev[3] ? 1 : 0 }; return true; }
  if (k === 'S') { if (R.S || ev[1] !== R.game + 1 || !R.people.length) return false; R.game++; R.S = E.start(R.seed + '#' + R.game, R.people, R.opt); return true; }
  if (k === 'N') { if (!R.S || R.S.phase !== 'over' || ev[1] !== R.game) return false; R.S = null; return true; }
  // 途中から：コンピューターか「おまかせ」の席に、人が入る ['T', id, 席, 名前]
  if (k === 'T') { const q = R.S && R.S.seats[ev[2]]; if (!q || !(q.cpu || q.away) || R.S.seats.some(x => x.id === ev[1])) return false; const old = R.people.find(x => x.id && x.id === q.id), name = String(ev[3]).slice(0, 8); if (old) { old.id = String(ev[1]); old.name = name; } else R.people.push({ id: String(ev[1]), name, char: q.char }); q.id = String(ev[1]); q.name = name; q.cpu = false; q.away = false; return true; }
  if (k === 'M') return true;
  return !!R.S && E.apply(R.S, ev);
}

// api＝中継係の宛先。空なら、この端末だけの練習（通信しない）
class Link {
  constructor(api, on) { this.api = api; this.on = on; this.r = ''; this.log = []; this.queue = []; this.sending = false; this.live = false; this.bad = 0; this.gen = 0; }
  get local() { return !this.r; }
  async post(o) { const c = new AbortController(), t = setTimeout(() => c.abort(), 25000); try { const a = await fetch(this.api, { method: 'POST', body: JSON.stringify(o), signal: c.signal }); return await a.json(); } finally { clearTimeout(t); } }
  practice(seed, log) { this.stop(); this.r = ''; this.log = log || [['H', seed]]; this.on.log(); }
  async create(evs) { this.stop(); const a = await this.post({ op: 'new', evs }); if (!a.ok) throw new Error(a.why); this.r = a.r; this.log = a.log; this.run(); this.on.log(); return a.r; }
  async join(r) { this.stop(); const c = new AbortController(), t = setTimeout(() => c.abort(), 25000); let a; try { a = await (await fetch(`${this.api}?r=${r}&n=0`, { signal: c.signal })).json(); } finally { clearTimeout(t); } if (!a.ok) throw new Error(a.why); this.r = r; this.log = a.log; this.run(); this.on.log(); }
  take(a) {                                          // 返ってきた続きを、重ならないようにつなぐ
    if (!a || !a.ok || !Array.isArray(a.log)) return; const skip = this.log.length - a.from; if (skip < 0) return; const add = a.log.slice(skip); if (!add.length) return; this.log.push(...add); this.on.log();
  }
  send(ev) { if (this.local) { this.log.push(ev); this.on.log(); return; } this.queue.push(ev); this.flush(); }
  async flush() {
    if (this.sending) return; this.sending = true; const g = this.gen;
    while (this.queue.length && g === this.gen) {
      try { const a = await this.post({ op: 'add', r: this.r, n: this.log.length, ev: this.queue[0] }); if (g !== this.gen) break; if (a.ok) { this.queue.shift(); this.good(); this.take(a); } else if (a.why === 'busy') await nap(400); else { this.queue.shift(); this.fail(a.why); } }
      catch (e) { if (g !== this.gen) break; this.fail('net'); await nap(1500); }
    }
    this.sending = false; if (this.queue.length && g !== this.gen) this.flush();
  }
  good() { if (this.bad) { this.bad = 0; this.on.net(true); } }
  fail(why) { this.bad++; this.on.net(false, why); }
  async run() {                                      // 新しい出来事を待ち続ける（画面を閉じている間は休む）
    const g = ++this.gen; this.live = true;
    while (this.live && g === this.gen) {
      if (document.hidden) { await nap(500); continue; }
      const c = this.ac = new AbortController(), t = setTimeout(() => c.abort(), 32000);
      try { const a = await (await fetch(`${this.api}?r=${this.r}&n=${this.log.length}&w=1`, { signal: c.signal })).json(); if (g !== this.gen) break; if (a.ok) { this.good(); this.take(a); } else { this.fail(a.why); if (a.why === 'room') { this.live = false; break; } await nap(2000); } }
      catch (e) { if (g !== this.gen) break; if (!this.poked) { this.fail('net'); await nap(1500); } this.poked = false; }
      finally { clearTimeout(t); }
    }
  }
  poke() { if (this.live && this.ac) { this.poked = true; this.ac.abort(); } }   // 画面に戻った時、すぐ取り直す
  stop() { this.gen++; this.live = false; if (this.ac) this.ac.abort(); this.queue = []; this.log = []; this.sending = false; this.bad = 0; }
}
const nap = ms => new Promise(r => setTimeout(r, ms));
root.ROOM = { fresh, feed, Link, same };
})(typeof window !== 'undefined' ? window : globalThis);
