// 湯けむりダイスタウン ルール本体。画面とは独立していて、状態Sに操作を渡すと「起きたこと」の配列を返す。
// 乱数は外から渡すので、オンライン対戦では親の端末だけがこれを動かして結果を配ればよい。
const Game = (() => {
  // k: b=だれの番でも / g=自分の番だけ / r=ほかの人の番に、振った人からもらう / p=自分の番に全員からもらう
  const B = [null,
    { n: 'みかん畑', k: 'b', c: 1, v: 1 }, { n: 'まんじゅう屋', k: 'g', c: 1, v: 2 }, { n: '茶屋', k: 'r', c: 2, v: 2 },
    { n: '足湯', k: 'b', c: 3, v: 2 }, { n: '射的場', k: 'g', c: 3, v: 5 }, { n: '太鼓やぐら', k: 'p', c: 4, v: 2, max: 1 },
    { n: 'おみやげ屋', k: 'g', c: 5, v: 3, of: [1, 2] }, { n: '露天風呂', k: 'b', c: 5, v: 6 }, { n: 'カニ料亭', k: 'r', c: 3, v: 6 },
    { n: '竹林', k: 'b', c: 4, v: 7 }, { n: '大旅館', k: 'g', c: 4, v: 5, of: [4, 8] }, { n: '黄金の湯', k: 'b', c: 3, v: 15 }];
  const L = [{ n: '赤い大橋', c: 4 }, { n: '大ちょうちん', c: 12 }, { n: '五重塔', c: 20 }, { n: '湯けむり城', c: 28 }];
  const MAX = 2, GIFT = 1;
  const START = { 2: [3, 3], 3: [3, 4, 5], 4: [3, 4, 5, 5] }; // あとの番ほど少し多め
  const max = i => B[i].max || MAX;
  const create = (names, first = 0) => ({ p: names.map((x, i) => ({ ...x, coins: START[names.length][(i - first + names.length) % names.length], b: [0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], l: [0, 0, 0, 0] })), first, turn: first, count: 0, round: 1, phase: 'roll', dice: [], extra: false, last: -1, win: null });
  const done = p => p.l.every(Boolean);
  // 1軒ごとの収入(相手の持ち金は考えない)
  const unit = (p, i) => { const b = B[i]; return b.of ? b.v * b.of.reduce((s, j) => s + p.b[j], 0) : b.v + (p.l[1] && (b.k === 'g' || b.k === 'r') ? 1 : 0) };
  // 目sが出たときのお金の動き
  function payout(S, s) {
    const me = S.turn, n = S.p.length, coins = S.p.map(p => p.coins), ev = [], b = B[s], add = (to, from, v) => { if (from !== null) { v = Math.min(v, coins[from]); coins[from] -= v } if (v > 0) { coins[to] += v; ev.push({ t: 'pay', to, from, v, i: s }) } };
    if (b) for (let d = 0; d < n; d++) {
      const q = (me + d) % n, p = S.p[q], c = p.b[s]; if (!c) continue;
      if (b.k === 'b' || (b.k === 'g' && !d)) add(q, null, c * unit(p, s));
      if (b.k === 'r' && d) add(q, me, c * unit(p, s));
      if (b.k === 'p' && !d) for (let e = 1; e < n; e++) add(me, (me + e) % n, b.v);
    }
    if (!ev.some(e => e.to === me || e.from === me)) { coins[me] += GIFT; ev.push({ t: 'pay', to: me, from: null, v: GIFT, i: 0 }) }
    return { coins, ev };
  }
  const sum = S => S.dice.reduce((a, b) => a + b, 0);
  function settle(S, s) { const r = payout(S, s); S.p.forEach((p, i) => p.coins = r.coins[i]); S.phase = 'build'; return [{ t: 'hit', s }, ...r.ev] }
  const canB = (S, i) => { const p = S.p[S.turn]; return S.phase === 'build' && p.b[i] < max(i) && p.coins >= B[i].c };
  const canL = (S, i) => { const p = S.p[S.turn]; return S.phase === 'build' && !p.l[i] && p.coins >= L[i].c };
  function act(S, a, rnd = Math.random) {
    const p = S.p[S.turn];
    if (a.t === 'roll' && S.phase === 'roll') {
      const k = a.k === 2 && p.l[0] ? 2 : 1; S.dice = Array.from({ length: k }, () => 1 + Math.floor(rnd() * 6)); S.extra = k === 2 && !!p.l[2] && S.dice[0] === S.dice[1];
      const ev = [{ t: 'roll', dice: [...S.dice] }]; if (p.l[3]) { S.phase = 'shift'; return ev } return ev.concat(settle(S, sum(S)));
    }
    if (a.t === 'shift' && S.phase === 'shift' && [-1, 0, 1].includes(a.d)) { const s = sum(S) + a.d; if (s < 1 || s > 12) return []; return settle(S, s) }
    if (S.phase !== 'build') return [];
    const ev = [];
    if (a.t === 'b') { if (!canB(S, a.i)) return []; p.coins -= B[a.i].c; p.b[a.i]++; ev.push({ t: 'built', q: S.turn, i: a.i }) }
    else if (a.t === 'l') { if (!canL(S, a.i)) return []; p.coins -= L[a.i].c; p.l[a.i] = 1; ev.push({ t: 'mark', q: S.turn, i: a.i }); if (done(p) && S.last < 0) { S.last = S.turn; ev.push({ t: 'last', q: S.turn }) } }
    else if (a.t !== 'skip') return [];
    S.phase = 'roll'; S.dice = [];
    if (S.extra && !done(p)) { S.extra = false; ev.push({ t: 'again', q: S.turn }); return ev }
    S.extra = false; S.count++;
    if (S.count % S.p.length === 0) {
      if (S.last >= 0) { const c = S.p.filter(done).map(x => x.coins), m = Math.max(...c); S.win = S.p.map((x, i) => i).filter(i => done(S.p[i]) && S.p[i].coins === m); S.phase = 'over'; ev.push({ t: 'over' }); return ev }
      S.round++;
    }
    S.turn = (S.turn + 1) % S.p.length; ev.push({ t: 'turn', q: S.turn }); return ev;
  }
  // ---- コンピューター ----
  const P1 = Array.from({ length: 14 }, (_, s) => s >= 1 && s <= 6 ? 1 / 6 : 0), P2 = Array.from({ length: 14 }, (_, s) => s >= 2 && s <= 12 ? (6 - Math.abs(7 - s)) / 36 : 0);
  const own = (S, q, P) => { let t = 0; const p = S.p[q], n = S.p.length; for (let s = 1; s <= 12; s++) { let v = 0; const b = B[s]; if (b.k === 'p') v = p.b[s] * b.v * (n - 1) * .8; else if (b.k !== 'r') v = p.b[s] * unit(p, s); t += P[s] * (v || GIFT) } return t };
  const pick = (S, q) => S.p[q].l[0] && own(S, q, P2) >= own(S, q, P1) ? 2 : 1;
  function income(S, q, plan) {
    let t = 0; const p = S.p[q];
    S.p.forEach((_, o) => { const P = (o === q && plan ? plan : pick(S, o)) === 2 ? P2 : P1; if (o === q) { t += own(S, q, P) * (P === P2 && p.l[2] ? 7 / 6 : 1) * (p.l[3] ? 1.35 : 1); return } for (let s = 1; s <= 12; s++) { const b = B[s]; if (b.k === 'b') t += P[s] * p.b[s] * b.v; if (b.k === 'r') t += P[s] * p.b[s] * unit(p, s) * .8 } });
    return t;
  }
  function eta(S, q, plan) { const p = S.p[q], rem = L.reduce((a, l, i) => a + (p.l[i] ? 0 : l.c), 0), k = p.l.filter(x => !x).length; return Math.max(k, (rem - p.coins) / income(S, q, plan)) + k * .3 }
  function think(S, rnd = Math.random, o = {}) {
    const q = S.turn, p = S.p[q], ok = o.ok || (() => true), noise = o.noise ?? .4, plan = o.plan;
    if (S.phase === 'roll') return { t: 'roll', k: o.dice || pick(S, q) };
    if (S.phase === 'shift') { let best = 0, bv = -1e9; for (const d of [0, 1, -1]) { const s = sum(S) + d; if (s < 1 || s > 12) continue; const r = payout(S, s).coins, v = r[q] * 1.0 - r.reduce((a, c, i) => i === q ? a : a + c, 0) * .35; if (v > bv) { bv = v; best = d } } return { t: 'shift', d: best } }
    let best = { t: 'skip' }, bv = eta(S, q, plan) + rnd() * noise;
    const at = (a, f, g, c) => { p.coins -= c; f(); const v = eta(S, q, plan) + rnd() * noise; g(); p.coins += c; if (v < bv) { bv = v; best = a } };
    for (let i = 1; i <= 12; i++) if (canB(S, i) && ok(i)) { at({ t: 'b', i }, () => p.b[i]++, () => p.b[i]--, B[i].c) }
    for (let i = 0; i < 4; i++) if (canL(S, i)) { if (p.l.filter(Boolean).length === 3) return { t: 'l', i }; at({ t: 'l', i }, () => p.l[i] = 1, () => p.l[i] = 0, L[i].c) }
    return best;
  }
  return { B, L, max, create, act, think, canB, canL, unit, payout, sum, done, GIFT };
})();
if (typeof module !== 'undefined') module.exports = Game;
