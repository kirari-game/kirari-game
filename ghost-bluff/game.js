// あまからオバケ: ルールとコンピューターの考え方。画面には触らない。
// 6×6の盤。甘いオバケ4ひき・辛いオバケ4ひきの正体をかくして、1手に1マスずつ動かす。
//   勝ち: 相手の甘いオバケを4ひき食べる / 自分の甘いオバケを相手側の角(出口)から逃がす / 相手に自分の辛いオバケを4ひき食べさせる
//   80手(夜明け)で終わり: 甘いのを多く食べた方 → 同じなら辛いのを食べた数が少ない方 → それも同じなら引き分け
// 「side」= 0(盤の下) か 1(盤の上)。「席」= 部屋の人の番号。3人以上なら、対戦する2人のほかは観戦して、負けた人と交代する。
const Game = (() => {
  const N = 6, LIMIT = 80, EXIT = [[0, 5], [30, 35]], HOME = [25, 26, 27, 28, 31, 32, 33, 34];
  const rnd = () => typeof crypto !== 'undefined' && crypto.getRandomValues ? crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32 : Math.random();
  const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a };
  const NEAR = Array.from({ length: 36 }, (_, p) => { const x = p % 6, y = p / 6 | 0, o = []; if (y) o.push(p - 6); if (x < 5) o.push(p + 1); if (y < 5) o.push(p + 6); if (x) o.push(p - 1); return o });
  const DIST = Array.from({ length: 36 }, (_, a) => Array.from({ length: 36 }, (_, b) => Math.abs(a % 6 - b % 6) + Math.abs((a / 6 | 0) - (b / 6 | 0))));
  const at = (S, p) => S.pcs.find(c => c.p === p), shuffle = () => mix([1, 1, 1, 1, 0, 0, 0, 0]).map(Boolean);

  function create(n, first) {
    const S = { n, F: [0, 1], q: Array.from({ length: n - 2 }, (_, i) => i + 2), wins: Array(n).fill(0), hit: Array(n).fill(0), match: 0 };
    return lay(S, first ?? (rnd() < .5 ? 0 : 1));
  }
  function lay(S, first) {
    S.match++; S.phase = 'set'; S.first = S.turn = first; S.ply = 0; S.ready = [false, false]; S.guess = {}; S.res = null; S.last = null; S.last2 = [null, null];
    S.ate = [{ a: 0, k: 0 }, { a: 0, k: 0 }]; // a=甘いのを食べた数, k=辛いのを食べた数
    S.pcs = [0, 1].flatMap(s => HOME.map((p, i) => ({ id: s * 8 + i, s, w: null, p: s ? 35 - p : p, h: 0 }))); return S; // w=甘いか, h=動きから見た甘さの手がかり(みんなに見えることだけで決まる)
  }
  const side = (S, seat) => S.F.indexOf(seat);
  const waiting = S => S.phase === 'set' ? [...S.F.filter((_, i) => !S.ready[i]), ...S.q.filter(p => !(p in S.guess))] : S.phase === 'play' ? [S.F[S.turn]] : [0];
  const moves = (S, s) => S.pcs.filter(c => c.s === s && c.p >= 0).flatMap(c => NEAR[c.p].filter(t => { const o = at(S, t); return !o || o.s !== s }).map(t => ({ id: c.id, to: t })));
  const danger = (S, p, s) => S.pcs.some(c => c.s !== s && c.p >= 0 && DIST[c.p][p] === 1);
  const canFlee = (S, c) => S.phase === 'play' && c.s === S.turn && c.w === true && EXIT[c.s].includes(c.p);

  // a = {t:'set',w:[8個のtrue/false]} | {t:'guess',s} | {t:'mv',id,to} | {t:'flee',id} | {t:'next'}
  function act(S, seat, a, live) {
    if (!a || !waiting(S).includes(seat)) return null; const s = side(S, seat);
    if (S.phase === 'over') { if (a.t !== 'next') return null; again(S, live); return [{ t: 'lay' }] }
    if (S.phase === 'set') {
      if (s < 0) { if (a.t !== 'guess' || a.s !== 0 && a.s !== 1) return null; S.guess[seat] = a.s; return begin(S, [{ t: 'guess', p: seat }]) }
      if (a.t !== 'set' || !Array.isArray(a.w) || a.w.length !== 8 || a.w.some(x => typeof x !== 'boolean') || a.w.filter(Boolean).length !== 4) return null;
      a.w.forEach((w, i) => S.pcs[s * 8 + i].w = w); S.ready[s] = true; return begin(S, [{ t: 'set', s }]);
    }
    const c = S.pcs.find(c => c.id === a.id); if (!c || c.s !== s || c.p < 0) return null;
    if (a.t === 'flee') { if (!canFlee(S, c)) return null; const from = c.p; c.p = -2; return [{ t: 'flee', id: c.id, s, from }, over(S, s, 'flee')] }
    if (a.t !== 'mv' || !NEAR[c.p].includes(a.to)) return null; const o = at(S, a.to); if (o?.s === s) return null;
    // 手がかり: ねらわれて逃げた=甘そう、自分から近づいた・ねらわれても放っておいた=辛そう
    for (const x of S.pcs) if (x.s === s && x.p >= 0) { if (x === c) { const was = danger(S, x.p, s); if (o) continue; x.h += (was ? .45 : 0) - (danger(S, a.to, s) ? .45 : 0) } else if (danger(S, x.p, s)) x.h -= .3; x.h = Math.max(-1.6, Math.min(1.6, x.h)) }
    const from = c.p, ev = [{ t: 'mv', id: c.id, s, from, to: a.to, eat: o ? { id: o.id, w: o.w } : null }]; if (o) { o.p = -1; o.by = s; S.ate[s][o.w ? 'a' : 'k']++ } c.p = a.to; S.last = { from, to: a.to }; S.last2 = S.last2 || [null, null]; S.last2[s] = { id: c.id, from }; S.ply++; S.turn = 1 - s;
    if (S.ate[s].a === 4) ev.push(over(S, s, 'sweet')); else if (S.ate[s].k === 4) ev.push(over(S, 1 - s, 'hot'));
    else if (S.ply >= LIMIT) { const [x, y] = S.ate, d = x.a - y.a || y.k - x.k; ev.push(over(S, d > 0 ? 0 : d < 0 ? 1 : -1, 'dawn')) }
    return ev;
  }
  const begin = (S, ev) => { if (S.ready[0] && S.ready[1] && S.q.every(p => p in S.guess)) { S.phase = 'play'; ev.push({ t: 'go', s: S.turn }) } return ev };
  function over(S, w, why) { S.phase = 'over'; S.res = { w, why }; if (w >= 0) { S.wins[S.F[w]]++; for (const p in S.guess) if (S.guess[p] === w) S.hit[p]++ } return { t: 'over', w, why } }
  function again(S, live) { // 3人以上なら、負けた人(引き分けなら先に入っていた人)が、待っている人と交代
    if (!S.q.length) return lay(S, 1 - S.first); const out = S.res.w < 0 ? 0 : 1 - S.res.w, i = Math.max(0, S.q.findIndex(p => !live || live.includes(p))), inn = S.q.splice(i, 1)[0]; S.q.push(S.F[out]); S.F = [S.F[1 - out], inn]; return lay(S, 1);
  }
  // その席に見せてよいものだけにする。決着したら全部見せる
  function mask(S, seat) { const s = side(S, seat); if (S.phase !== 'over') S.pcs.forEach(c => { if (c.s !== s && c.p >= 0) c.w = null }); return S }

  // ---- コンピューター。見えている動きと自分のオバケだけで考える(相手の w は読まない) ----
  // side s のオバケがそれぞれ甘い確率。残っている数に合うようにそろえる
  function belief(S, s) {
    const L = S.pcs.filter(c => c.s === s && c.p >= 0), left = 4 - S.ate[1 - s].a, out = {}; let lo = -12, hi = 12; const sig = (c, k) => 1 / (1 + Math.exp(-c.h - k));
    if (left <= 0 || left >= L.length) { L.forEach(c => out[c.id] = left > 0 ? 1 : 0); return out } for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; L.reduce((t, c) => t + sig(c, m), 0) > left ? hi = m : lo = m } L.forEach(c => out[c.id] = sig(c, lo)); return out;
  }
  const SW = [2.2, 3, 5, 60], HOT = [1.2, 2.4, 6, 60], WIN = 60; // 食べた数が増えるほど重くなる
  const gain = (A, p) => p * SW[Math.min(3, A.a)] - (1 - p) * HOT[Math.min(3, A.k)];
  function think(S, seat, noise = .25) {
    const s = side(S, seat); if (S.phase === 'over') return { t: 'next' }; if (S.phase === 'set') return s < 0 ? { t: 'guess', s: rnd() < .5 ? 0 : 1 } : { t: 'set', w: shuffle() };
    const me = S.pcs.filter(c => c.s === s && c.p >= 0).map(c => ({ id: c.id, p: c.p, w: c.w })), run = me.find(c => c.w && EXIT[s].includes(c.p)); if (run) return { t: 'flee', id: run.id };
    const P = belief(S, 1 - s), Q = belief(S, s), foe = S.pcs.filter(c => c.s !== s && c.p >= 0).map(c => ({ id: c.id, p: c.p, w: P[c.id] })), mine = { ...S.ate[s] }, his = { ...S.ate[1 - s] }, X = EXIT[s], Y = EXIT[1 - s];
    const reach = (c, ex) => Math.min(DIST[c.p][ex[0]], DIST[c.p][ex[1]]), guard = (L, e) => L.reduce((m, c) => c.p < 0 ? m : Math.min(m, DIST[c.p][e]), 99);
    // 自分の番がまわってきた時の形のよさ
    function value() {
      let v = 0, best = 0;
      for (const c of me) if (c.p >= 0) {
        if (c.w) { for (const e of X) { const d = DIST[c.p][e]; if (!d) return WIN; if (guard(foe, e) > d) v += WIN * .55 / d ** .5 } v += .1 * (8 - reach(c, X)) } else v += .07 * (8 - reach(c, X));
      }
      for (const f of foe) if (f.p >= 0) {
        for (const e of Y) { const d = DIST[f.p][e], g = guard(me, e); if (!d) { v -= f.w * WIN * (g > 1 ? 1 : .12) } else if (g > d + 1) v -= f.w * WIN * .4 / d ** .5 } v -= .1 * f.w * (8 - reach(f, Y));
        if (me.some(c => c.p >= 0 && DIST[c.p][f.p] === 1)) best = Math.max(best, gain(mine, f.w));
      } return v + best * .6;
    }
    // 相手の返し。相手は、こちらの正体を動きから見た確率 Q でしか知らない
    function reply() {
      const R = []; let threat = 0; for (const c of me) if (c.p >= 0 && X.includes(c.p)) threat += Q[c.id] * WIN;
      for (const f of foe) if (f.p >= 0) { if (f.w > .02 && Y.includes(f.p)) return -WIN * f.w + (1 - f.w) * value(); for (const t of NEAR[f.p]) { if (foe.some(o => o.p === t)) continue; const e = me.find(c => c.p === t); R.push({ f, t, e, u: (e ? gain(his, Q[e.id]) + (X.includes(t) ? Q[e.id] * WIN : 0) : 0) - threat + .12 * f.w * (reach(f, Y) - Math.min(DIST[t][Y[0]], DIST[t][Y[1]])) }) } }
      if (!R.length) return value(); const top = Math.max(...R.map(r => r.u)); let sum = 0, v = 0;
      for (const r of R) { const k = Math.exp((r.u - top) * 1.6); if (k < .01) continue; const o = r.f.p; let x; r.f.p = r.t; if (r.e) { r.e.p = -1; const n = his[r.e.w ? 'a' : 'k']++; x = n === 3 ? (r.e.w ? -WIN : WIN) : value() + (r.e.w ? -SW[n] : HOT[n]); his[r.e.w ? 'a' : 'k']--; r.e.p = r.t } else x = value(); r.f.p = o; sum += k; v += k * x } return v / sum;
    }
    let pick = null; const late = S.ply > LIMIT - 24, lead = mine.a - his.a || his.k - mine.k;
    for (const m of moves(S, s)) {
      const c = me.find(c => c.id === m.id), f = foe.find(f => f.p === m.to), o = c.p; c.p = m.to; let v;
      if (f) { f.p = -1; const p = f.w, A = mine; const g = gain(A, p); A.a += p > .5; A.k += p <= .5; v = g + reply(); A.a -= p > .5; A.k -= p <= .5; f.p = m.to; if (late && lead <= 0) v += p * 3 } else v = reply();
      if (S.last2?.[s] && S.last2[s].id === m.id && S.last2[s].from === m.to) v -= .6; // 行ったり来たりをさける
      c.p = o; v += (rnd() + rnd() + rnd() - 1.5) * noise * 4; if (!pick || v > pick.v) pick = { v, m };
    } return { t: 'mv', ...pick.m };
  }
  return { N, LIMIT, EXIT, HOME, NEAR, DIST, create, act, mask, side, waiting, moves, canFlee, think, belief, shuffle, danger, at };
})();
if (typeof module !== 'undefined') module.exports = Game;
