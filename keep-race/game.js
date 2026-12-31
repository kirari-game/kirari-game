// おんぶダービー: ルールとコンピューターの考え方。画面には触らない。
// 5頭がサイコロで走る。同じマスに着くと上に乗り、下の動物が走ると上の動物もいっしょに運ばれる。
// 動物ごとにサイコロの目がちがう(平均はどれも2)。走らせるのでなく、だれが勝つかを当ててコインをふやす。
const Game = (() => {
  const LAST = 16, PAY = [5, 3, 2], FIN = [8, 5, 3, 2, 1], COINS = 3, MISS = 1, FMISS = 2, BON = { 2: [0, 1], 3: [0, 0, 1], 4: [0, 0, 1, 1], 5: [0, 0, 1, 1, 1], 6: [0, 0, 1, 1, 2, 2] };
  const ANI = [
    { id: 'kame', n: 'カメ', d: [2, 2, 2, 2, 2, 2] }, { id: 'usagi', n: 'ウサギ', d: [1, 1, 1, 3, 3, 3] }, { id: 'ino', n: 'イノシシ', d: [1, 1, 1, 1, 4, 4] },
    { id: 'neko', n: 'ネコ', d: [0, 0, 3, 3, 3, 3] }, { id: 'pen', n: 'ペンギン', d: [1, 1, 2, 2, 3, 3] }
  ], N = ANI.length;
  const real = () => typeof crypto !== 'undefined' && crypto.getRandomValues ? crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32 : Math.random();
  const ri = (n, r = real) => Math.floor(r() * n), mix = (a, r = real) => { for (let i = a.length - 1; i > 0; i--) { const j = ri(i + 1, r);[a[i], a[j]] = [a[j], a[i]] } return a };
  const range = n => Array.from({ length: n }, (_, i) => i);

  // sq[マス] = 下から上の順。LAST より先は全部ゴール(LAST+1)
  const bonus = (n, i) => BON[n][i]; // あとの番の人ほど、はじめのコインが多い(先の番の得をうめる)
  function create(n, first) {
    first ??= ri(n);
    const sq = Array.from({ length: LAST + 2 }, () => []); for (const a of mix(range(N))) sq[1 + ri(3)].push(a);
    return { sq, ran: Array(N).fill(null), left: Array(N).fill(PAY.length), P: range(n).map(i => ({ coins: COINS + bonus(n, (i - first + n) % n), tk: [], trap: null })), fin: [], turn: first, leg: 1, phase: 'play', win: [] };
  }
  const order = sq => { const o = []; for (let c = sq.length - 1; c > 0; c--) for (let i = sq[c].length - 1; i >= 0; i--) o.push(sq[c][i]); return o };
  // 走らせる。trap(c) はそのマスのしかけ {d, p} か null
  function run(sq, a, v, trap) {
    let c = 1; while (!sq[c].includes(a)) c++; if (!v) return { from: c, mid: c, to: c, hit: null, unit: [a] };
    const i = sq[c].indexOf(a), unit = sq[c].splice(i), mid = Math.min(LAST + 1, c + v), hit = mid <= LAST ? trap(mid) : null, to = hit ? mid + hit.d : mid;
    if (hit && hit.d < 0) sq[to].unshift(...unit); else sq[to].push(...unit); return { from: c, mid, to, hit, unit };
  }
  const trapAt = G => c => { const p = G.P.findIndex(x => x.trap && x.trap.c === c); return p < 0 ? null : { p, d: G.P[p].trap.d } };
  const canTrap = (G, p, c) => Number.isInteger(c) && c >= 2 && c <= LAST && !G.sq[c].length && G.P.every((x, i) => i === p || !x.trap || Math.abs(x.trap.c - c) > 1);
  const used = (G, p) => G.fin.filter(f => f.p === p).map(f => f.a), value = (G, a) => G.left[a] ? PAY[PAY.length - G.left[a]] : 0;
  const waiting = G => G.phase === 'play' ? [G.turn] : [];

  // a = {t:'run'} | {t:'take',a} | {t:'trap',c,d} | {t:'fin',w:1か-1,a}
  function act(G, p, m) {
    if (!m || G.phase !== 'play' || G.turn !== p) return null; const P = G.P[p], ev = [], ok = Number.isInteger(m.a) && m.a >= 0 && m.a < N;
    if (m.t === 'take') { if (!ok || !G.left[m.a]) return null; const v = value(G, m.a); G.left[m.a]--; P.tk.push({ a: m.a, v }); ev.push({ t: 'take', p, a: m.a, v }) }
    else if (m.t === 'trap') { if (Math.abs(m.d) !== 1 || !canTrap(G, p, m.c) || P.trap && P.trap.c === m.c && P.trap.d === m.d) return null; const old = P.trap; P.trap = { c: m.c, d: m.d }; ev.push({ t: 'trap', p, c: m.c, d: m.d, old }) }
    else if (m.t === 'fin') { if (!ok || Math.abs(m.w) !== 1 || used(G, p).includes(m.a)) return null; G.fin.push({ p, w: m.w, a: m.a }); ev.push({ t: 'fin', p, w: m.w, a: m.a }) }
    else if (m.t === 'run') {
      const rest = range(N).filter(a => G.ran[a] == null), a = rest[ri(rest.length)], v = ANI[a].d[ri(6)], r = run(G.sq, a, v, trapAt(G)); G.ran[a] = v; P.coins++; if (r.hit) G.P[r.hit.p].coins++;
      ev.push({ t: 'run', p, a, v, rest, ...r }); const goal = G.sq[LAST + 1].length > 0; if (goal || G.ran.every(x => x != null)) leg(G, ev, goal);
    } else return null;
    if (G.phase === 'play') G.turn = (p + 1) % G.P.length; return ev;
  }
  function leg(G, ev, goal) {
    const o = order(G.sq), pay = G.P.map((x, p) => { const l = x.tk.map(k => ({ ...k, g: k.a === o[0] ? k.v : k.a === o[1] ? 1 : -MISS })); x.coins = Math.max(0, x.coins + l.reduce((s, k) => s + k.g, 0)); return { p, l } });
    ev.push({ t: 'leg', n: G.leg, o, pay, coins: G.P.map(x => x.coins), goal }); G.P.forEach(x => { x.tk = []; x.trap = null });
    if (!goal) { G.leg++; G.ran.fill(null); G.left.fill(PAY.length); return }
    const settle = (w, t) => { let k = 0; return G.fin.filter(f => f.w === w).map(f => { const y = f.a === t, g = y ? FIN[Math.min(k++, FIN.length - 1)] : -FMISS; G.P[f.p].coins = Math.max(0, G.P[f.p].coins + g); return { p: f.p, a: f.a, y, g, coins: G.P[f.p].coins } }) };
    ev.push({ t: 'final', first: o[0], last: o[N - 1], a: settle(1, o[0]), b: settle(-1, o[N - 1]) });
    const m = Math.max(...G.P.map(x => x.coins)); G.win = range(G.P.length).filter(i => G.P[i].coins === m); G.phase = 'over'; ev.push({ t: 'over' });
  }
  // ほかの人の「優勝・ビリ予想」は中身を見せない
  const mask = (G, me) => { if (G.phase === 'play') G.fin.forEach(f => { if (f.p !== me) f.a = -1 }); return G }, maskEv = (e, me) => { if (e.t === 'fin' && e.p !== me) e.a = -1; return e };

  // ---- コンピューター: この先を何回も頭の中で走らせてみる。見えているものしか使わない ----
  function look(G, K, traps, legOnly) {
    const f = traps || trapAt(G), R = { a: Array(N).fill(0), b: Array(N).fill(0), w: Array(N).fill(0), l: Array(N).fill(0), hit: Array(LAST + 2).fill(0), own: Array(6).fill(0), K }, none = () => null, M = Math.random;
    for (let k = 0; k < K; k++) {
      const sq = G.sq.map(s => s.slice()), rest = mix(range(N).filter(a => G.ran[a] == null), M);
      for (const a of rest) { const r = run(sq, a, ANI[a].d[ri(6, M)], f); if (r.mid !== r.from) R.hit[r.mid]++; if (r.hit) R.own[r.hit.p]++; if (sq[LAST + 1].length) break }
      const o = order(sq); R.a[o[0]]++; R.b[o[1]]++; if (legOnly) continue;
      while (!sq[LAST + 1].length) for (const a of mix(range(N), M)) { run(sq, a, ANI[a].d[ri(6, M)], none); if (sq[LAST + 1].length) break }
      const e = order(sq); R.w[e[0]]++; R.l[e[N - 1]]++;
    } return R;
  }
  const worth = (R, a, v) => (R.a[a] * v + R.b[a] - (R.K - R.a[a] - R.b[a]) * MISS) / R.K;
  function think(G, p, easy, K = 260) {
    const R = look(G, K), P = G.P[p], jit = easy ? 1.1 : .12, z = () => (Math.random() + Math.random() - 1) * jit, L = [{ m: { t: 'run' }, v: 1 + z() }], mine = used(G, p);
    for (let a = 0; a < N; a++) {
      if (G.left[a]) L.push({ m: { t: 'take', a }, v: worth(R, a, value(G, a)) + z() });
      if (!mine.includes(a)) for (const w of [1, -1]) { // 先に出ている予想の4割は当たりと見て、もらえる枚数を見つもる
        const q = (w > 0 ? R.w : R.l)[a] / K, n = G.fin.filter(f => f.w === w && f.p !== p).length * .4, i = Math.min(3, Math.floor(n)), g = FIN[i] + (FIN[i + 1] - FIN[i]) * Math.min(1, n - i); L.push({ m: { t: 'fin', w, a }, v: q * g - (1 - q) * FMISS - .5 + z() });
      }
    }
    if (!P.trap || easy && Math.random() < .1) {
      const cs = range(LAST + 1).filter(c => canTrap(G, p, c)).sort((x, y) => R.hit[y] - R.hit[x]).slice(0, 2), now = P.tk.reduce((s, t) => s + worth(R, t.a, t.v), 0);
      for (const c of cs) for (const d of [1, -1]) { if (P.trap && P.trap.c === c && P.trap.d === d) continue; if (easy) { L.push({ m: { t: 'trap', c, d }, v: R.hit[c] / K + z() }); continue } const Q = look(G, K >> 1, x => x === c ? { p, d } : trapAt(G)(x), true); L.push({ m: { t: 'trap', c, d }, v: Q.own[p] / Q.K + P.tk.reduce((s, t) => s + worth(Q, t.a, t.v), 0) - now + z() }) }
    }
    return L.sort((x, y) => y.v - x.v)[0].m;
  }
  return { LAST, PAY, FIN, COINS, MISS, FMISS, ANI, N, create, act, order, waiting, canTrap, used, value, mask, maskEv, think, look, worth, run };
})();
if (typeof module !== 'undefined') module.exports = Game;
