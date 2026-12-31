// だれだ？シーツおばけ: ルールとコンピューターの考え方。画面には触らない。
// 手札は1枚だけで、それが「シーツの中の正体」。番が来たら1枚引いて、2枚のうち1枚を使い、残したほうが新しい正体になる。
const Game = (() => {
  // n=名前 a=技の名前 k=枚数 to=相手をえらぶ札
  const CARD = {
    1: { n: 'コウモリ', a: 'あてる', k: 6, to: 1 }, 2: { n: 'ひとつめ', a: 'のぞく', k: 2, to: 1 }, 3: { n: 'オオカミ', a: 'くらべる', k: 2, to: 1 }, 4: { n: 'ミイラ', a: 'まもる', k: 2 },
    5: { n: 'カボチャ', a: 'ドカン', k: 2, to: 1 }, 6: { n: 'まじょ', a: 'いれかえ', k: 2, to: 1 }, 7: { n: 'くろねこ', a: 'ぐるぐる', k: 1 }, 8: { n: '王さま', a: '使えない', k: 1 }
  };
  const GOAL = 6, WIN = 2, N = [1, 2, 3, 4, 5, 6, 7, 8], opt = { calm: true };
  const rnd = () => typeof crypto !== 'undefined' && crypto.getRandomValues ? crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32 : Math.random();
  const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a };
  const alive = G => { const a = []; G.P.forEach((p, i) => p.out || a.push(i)); return a };
  const next = (G, s) => { do s = (s + 1) % G.P.length; while (G.P[s].out); return s };

  function create(players, first) {
    const G = { P: players.map(p => ({ ...p, candy: 0 })), round: 0, first: first ?? Math.floor(rnd() * players.length), winner: -1 }; G.open0 = deal(G); return G;
  }
  function deal(G) {
    const n = G.P.length, d = mix(N.flatMap(c => Array(CARD[c].k).fill(c)));
    G.round++; G.aside = d.pop(); G.open = n === 2 ? d.splice(0, 3) : []; G.stock = d; G.phase = 'play'; G.turn = G.first; G.log = [];
    // know[見る人][相手] = その人だけが知っている相手の正体(0=知らない)。min = みんなが知っている「これより強い」
    G.know = G.P.map(() => Array(n).fill(0));
    // はじめはみんな寝ている(safe)。自分の番が来て起きるまでは、だれにもねらわれない
    for (const p of G.P) Object.assign(p, { hand: [d.pop()], used: [], out: false, safe: opt.calm, acted: false, min: 0, low: 0, cheer: -1 });
    const ev = [{ t: 'deal', p: G.turn, open: G.open }]; draw(G, ev); return ev;
  }
  function draw(G, ev) { const p = G.turn, P = G.P[p], c = G.stock.pop(); P.safe = false; P.hand.push(c); ev.push({ t: 'draw', p, c }) }
  // その札でねらえる相手。カボチャは自分もえらべる
  const foes = (G, s) => alive(G).filter(p => p !== s && !G.P[p].safe); // まもっている人と、まだ寝ている人はねらえない
  const targets = (G, s, c) => { if (!CARD[c].to) return []; const a = foes(G, s); return c === 5 ? [...a, s] : a };
  const playable = (G, s) => G.P[s].hand.filter(c => c !== 8);
  const waiting = G => G.phase === 'play' || G.phase === 'cheer' ? [G.turn] : [];

  // a = {t:'play', c, to, g} | {t:'cheer', to}。できごとの一覧を返す。だめな手なら null
  function act(G, s, a) {
    if (!a || !waiting(G).includes(s)) return null; const P = G.P[s], ev = [];
    if (G.phase === 'cheer') {
      if (a.t !== 'cheer' || !G.P[a.to] || G.P[a.to].out) return null; P.cheer = a.to; ev.push({ t: 'cheer', p: s, to: a.to }); G.phase = 'play'; G.turn = G.back; after(G, ev); return ev;
    }
    const c = a.c; if (a.t !== 'play' || !playable(G, s).includes(c)) return null;
    const T = targets(G, s, c), to = T.length ? a.to : -1; if (T.length && !T.includes(to)) return null; if (c === 1 && T.length && !(Number.isInteger(a.g) && a.g >= 2 && a.g <= 8)) return null;
    const i = P.hand.lastIndexOf(c), kept = P.hand[1 - i]; P.hand = [kept]; P.used.push(c); P.acted = true;
    G.P.forEach((_, v) => { if (G.know[v][s] === c) G.know[v][s] = 0 }); if (c >= P.min) P.min = 0; if (!P.low || i === 0) P.low = c; else P.low = Math.max(P.low, c);
    ev.push({ t: 'play', p: s, c, to, g: c === 1 && to >= 0 ? a.g : 0 }); G.log.push({ p: s, c, to, g: c === 1 && to >= 0 ? a.g : 0 });
    const Q = G.P[to], my = P.hand[0], out = (p, why) => { const X = G.P[p]; X.out = true; X.safe = false; X.used.push(X.hand[0]); ev.push({ t: 'out', p, c: X.hand[0], why }); X.hand = []; G.lost = p }; G.lost = -1;
    if (CARD[c].to && to < 0) ev.push({ t: 'none', p: s, c });
    else if (c === 1) { const ok = Q.hand[0] === a.g; ev.push({ t: 'guess', p: s, to, g: a.g, ok }); if (ok) out(to, 'guess'); else Q.no = a.g }
    else if (c === 2) { G.know[s][to] = Q.hand[0]; ev.push({ t: 'look', p: s, to, c: Q.hand[0] }) }
    else if (c === 3) {
      const o = Q.hand[0], w = my === o ? -1 : my > o ? s : to; ev.push({ t: 'cmp', p: s, to, a: my, b: o, w }); G.know[s][to] = o; G.know[to][s] = my;
      if (w >= 0) { const l = w === s ? to : s, m = G.P[l].hand[0] + 1; out(l, 'cmp'); G.P[w].min = Math.max(G.P[w].min, m) }
    } else if (c === 4) { P.safe = true; ev.push({ t: 'safe', p: s }) }
    else if (c === 5) {
      const o = Q.hand[0]; ev.push({ t: 'toss', p: s, to, c: o }); if (o === 8) out(to, 'toss');
      else { Q.used.push(o); const nc = G.stock.length ? G.stock.pop() : G.aside; if (!G.stock.length && nc === G.aside) G.aside = 0; Q.hand = [nc]; Q.min = Q.low = 0; G.know.forEach(k => k[to] = 0); ev.push({ t: 'redraw', p: to, c: nc }) }
    } else if (c === 6 || c === 7) move(G, c === 6 ? [s, to] : ring(G, s), ev, c);
    G.back = s; if (G.lost >= 0 && alive(G).length > 1) { G.phase = 'cheer'; G.turn = G.lost } else after(G, ev); return ev;
  }
  const ring = (G, s) => alive(G).filter(p => p === s || !G.P[p].safe); // まもられている人はとばす
  // order の順に、手札を次の人へわたす
  function move(G, order, ev, c) {
    const n = order.length, H = order.map(p => G.P[p].hand[0]), M = order.map(p => [G.P[p].min, G.P[p].low]), K = G.know.map(k => order.map(p => k[p])); ev.push({ t: c === 6 ? 'swap' : 'spin', p: order.includes(G.turn) ? G.turn : order[0], order, H }); if (n < 2) return;
    order.forEach((p, i) => { const j = (i + n - 1) % n; G.P[p].hand = [H[j]]; [G.P[p].min, G.P[p].low] = M[j]; G.know.forEach((k, v) => k[p] = v === p ? 0 : v === order[j] ? H[j] : K[v][j]) });
  }
  function after(G, ev) {
    const L = alive(G); if (L.length > 1 && G.stock.length) { G.turn = next(G, G.turn); draw(G, ev); return }
    const show = L.length > 1, m = Math.max(...L.map(p => G.P[p].hand[0])), w = L.filter(p => G.P[p].hand[0] === m), gain = G.P.map(() => 0);
    // 最後の1個は、ひとりで回戦に勝たないともらえない。だから優勝が2人になることはない
    if (w.length === 1) gain[w[0]] = WIN; else w.forEach(p => gain[p] = 1); G.P.forEach((p, i) => { if (p.out && w.includes(p.cheer)) gain[i] = 1 });
    G.P.forEach((p, i) => { p.candy = i === w[0] && w.length === 1 ? Math.min(GOAL, p.candy + gain[i]) : Math.max(p.candy, Math.min(GOAL - 1, p.candy + gain[i])) });
    ev.push({ t: 'round', show, hands: G.P.map(p => p.hand[0] || 0), w, gain, candy: G.P.map(p => p.candy), cheer: G.P.map(p => p.cheer), n: G.round, aside: G.aside });
    if (w.length === 1 && G.P[w[0]].candy >= GOAL) { G.winner = w[0]; G.phase = 'over'; ev.push({ t: 'over', p: w[0] }); return }
    G.first = (G.first + 1) % G.P.length; ev.push(...deal(G));
  }

  // ---- その席に見せてよいものだけにする ----
  function mask(G, me) { G.stock = G.stock.map(() => 0); G.aside = 0; G.open0 = 0; G.P.forEach((p, i) => { if (i !== me && G.phase !== 'over') p.hand = p.hand.map(() => 0) }); G.know = G.know.map((k, i) => i === me ? k : k.map(() => 0)); return G }
  function maskEv(e, me) {
    if ((e.t === 'draw' || e.t === 'redraw') && e.p !== me) e.c = 0; if (e.t === 'look' && e.p !== me && e.to !== me) e.c = 0;
    if (e.t === 'cmp' && e.p !== me && e.to !== me) { if (e.w === e.p || e.w < 0) e.a = 0; if (e.w === e.to || e.w < 0) e.b = 0 }
    if (e.t === 'swap' || e.t === 'spin') { const n = e.order.length; e.H = e.H.map((h, i) => e.order[i] === me || e.order[(i + 1) % n] === me ? h : 0) }
    if (e.t === 'round') e.aside = 0; return e;
  }
  // me から見て、まだどこにあるか分からない札の枚数。left[c]
  function left(G, me) { const L = [0, ...N.map(c => CARD[c].k)]; for (const p of G.P) for (const c of p.used) L[c]--; for (const c of G.open) L[c]--; for (const c of G.P[me].hand) L[c]--; return L }

  // ---- コンピューター。自分の手札・場に出た札・自分がのぞいた札だけで考える ----
  function bel(G, me, t, L) { // t の正体の見こみ(重み)
    const k = G.know[me][t], w = Array(9).fill(0); if (k) { w[k] = 1; return w } const P = G.P[t];
    let s = 0; for (const c of N) { if (L[c] <= 0 || c < P.min) continue; let v = L[c]; if (P.used.length) { if (c < P.low) v *= .45; if (c === 1) v *= .6 } if (P.no === c) v *= .55; w[c] = v; s += v } if (!s) { for (const c of N) w[c] = Math.max(0, L[c]), s += w[c]; if (!s) { w[1] = s = 1 } }
    for (const c of N) w[c] /= s; return w;
  }
  const draws = w => { let r = Math.random(); for (const c of N) if ((r -= w[c]) < 0) return c; return N.reduce((b, c) => w[c] > w[b] ? c : b, 1) };
  function guessL(G, me) { const L = left(G, me); for (let t = 0; t < G.P.length; t++) if (t !== me && !G.P[t].out && G.know[me][t]) L[G.know[me][t]]--; return L }
  function fork(G, me, L0) { // 見えないところを、見こみに合わせてでたらめに決めた写し
    const L = [...L0], H = { turn: G.turn, back: G.back, phase: G.phase, first: G.first, round: G.round, winner: -1, open: G.open, log: [], sim: true, know: G.know.map(k => [...k]), P: G.P.map(p => ({ ...p, hand: [...p.hand], used: [...p.used] })) };
    for (let t = 0; t < H.P.length; t++) if (t !== me && !H.P[t].out) { const k = G.know[me][t]; if (k) H.P[t].hand = [k]; else { const c = draws(bel(G, me, t, L)); H.P[t].hand = [c]; L[c]-- } }
    const d = []; for (const c of N) for (let i = 0; i < L[c]; i++) d.push(c); for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[d[i], d[j]] = [d[j], d[i]] } H.aside = d.pop() || 1; H.stock = d.slice(0, G.stock.length); while (H.stock.length < G.stock.length) H.stock.push(1); return H;
  }
  function quick(G, me) { // 先読みの中で使う、早い打ち方
    if (G.phase === 'cheer') { const A = alive(G); return { t: 'cheer', to: A[Math.floor(Math.random() * A.length)] } }
    const h = G.P[me].hand, k = G.know[me]; let c = Math.min(...h), o = Math.max(...h); if (o === 8) c = Math.min(...h);
    const F = foes(G, me); if (h.includes(1) && F.some(t => k[t] > 1)) c = 1; else if (h.includes(3) && F.some(t => k[t] && k[t] < (h[0] === 3 ? h[1] : h[0]))) c = 3; else if (h.includes(5) && F.some(t => k[t] === 8)) c = 5; else if (c === 3 && o < 5 && o !== 3 && Math.random() < .7) c = o; if (c === 8) c = Math.min(...h);
    const T = targets(G, me, c); if (!T.length) return { t: 'play', c }; let to = T[Math.floor(Math.random() * T.length)], g = 0;
    if (c === 1) { const s = T.find(t => k[t] > 1); if (s != null) { to = s; g = k[s] } else { const L = left(G, me); let r = 0; for (let x = 2; x < 9; x++) r += x >= G.P[to].min && L[x] > 0 ? L[x] : 0; r *= Math.random(); for (let x = 2; x < 9 && !g; x++) if (x >= G.P[to].min && L[x] > 0 && (r -= L[x]) < 0) g = x; g ||= 8 } }
    if (c === 3) { const s = T.find(t => k[t] && k[t] < o); if (s != null) to = s; else { const u = T.filter(t => !(k[t] > o)); if (u.length) to = u[Math.floor(Math.random() * u.length)] } }
    if (c === 5) { const s = T.find(t => k[t] >= 7); if (s != null) to = s; else if (o > 3 && T.length > 1) to = T[Math.floor(Math.random() * (T.length - 1))] }
    return { t: 'play', c, to, g };
  }
  function moves(G, me, L) {
    const out = []; for (const c of new Set(playable(G, me))) {
      const T = targets(G, me, c); if (!T.length) { out.push({ t: 'play', c }); continue }
      for (const to of T) if (c === 1) { const w = bel(G, me, to, L); [2, 3, 4, 5, 6, 7, 8].sort((a, b) => w[b] - w[a]).slice(0, 2).forEach(g => out.push({ t: 'play', c, to, g })) } else out.push({ t: 'play', c, to });
    } return out;
  }
  // 1回戦の終わりまで何度も空想して、いちばん勝てそうな手をえらぶ
  function think(G, me, easy, reps) {
    const L = guessL(G, me);
    if (G.phase === 'cheer') { const A = alive(G), v = p => { const w = bel(G, me, p, L); return N.reduce((s, c) => s + w[c] * c, 0) + (G.P[p].candy + WIN >= GOAL ? -4 : 0) + Math.random() * (easy ? 6 : 1.5) }; return { t: 'cheer', to: A.map(p => [v(p), p]).sort((a, b) => b[0] - a[0])[0][1] } }
    const M = moves(G, me, L); if (M.length === 1) return M[0]; const R = reps || (easy ? 5 : 70); let best = null;
    const danger = p => G.P[p].candy + WIN >= GOAL ? .25 : 0;
    for (const m of M) {
      let v = 0; for (let i = 0; i < R; i++) {
        const H = fork(G, me, L); let ev = act(H, me, m), k = 0; while (ev && !ev.some(e => e.t === 'round') && k++ < 40) { const s = H.turn; ev = act(H, s, quick(H, s)) }
        const r = ev && ev.find(e => e.t === 'round'); if (r) v += r.gain[me] - r.w.reduce((s, p) => s + (p !== me ? danger(p) : 0), 0);
      } v = v / R + Math.random() * .02; if (!best || v > best.v) best = { v, m };
    } return best.m;
  }
  return { CARD, GOAL, WIN, opt, create, act, mask, maskEv, waiting, targets, foes, playable, alive, next, left, guessL, bel, think, quick, moves, ring };
})();
if (typeof module !== 'undefined') module.exports = Game;
