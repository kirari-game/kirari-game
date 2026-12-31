// おかしな町つなぎ: ルールとコンピューター。画面のことは何も知らない。状態 S はただのJSON。
// 辺は 0上 1右 2下 3左。r=右に90度まわした回数。
const Game = (() => {
  // f = タイルの中の「場所」。k: c=ケーキの町 r=チョコの道 t=ソフトクリームの塔 / e: つながる辺 / s: いちごの数。m: 道がまん中の広場で止まる。n: 枚数
  const C = (...e) => ({ k: 'c', e }), B = (...e) => ({ k: 'c', e, s: 1 }), R = (...e) => ({ k: 'r', e }), T = { k: 't', e: [] };
  const TILE = [
    { n: 3, f: [T] }, { n: 3, f: [T, R(2)] },
    { n: 1, f: [B(0, 1, 2, 3)] }, { n: 2, f: [C(3, 0, 1)] }, { n: 1, f: [B(3, 0, 1)] }, { n: 2, f: [C(3, 0, 1), R(2)] }, { n: 1, f: [B(3, 0, 1), R(2)] },
    { n: 3, f: [C(3, 0)] }, { n: 2, f: [B(3, 0)] }, { n: 3, f: [C(3, 0), R(1, 2)] }, { n: 2, f: [B(3, 0), R(1, 2)] },
    { n: 2, f: [C(3, 1)] }, { n: 1, f: [B(3, 1)] }, { n: 2, f: [C(0), C(3)] }, { n: 2, f: [C(0), C(2)] },
    { n: 4, f: [C(0)] }, { n: 4, f: [C(0), R(3, 1)] }, { n: 3, f: [C(0), R(1, 2)] }, { n: 3, f: [C(0), R(2, 3)] }, { n: 2, f: [C(0), R(2)] },
    { n: 3, f: [C(0), R(1), R(2), R(3)], m: 1 }, { n: 5, f: [R(0, 2)] }, { n: 5, f: [R(2, 3)] }, { n: 3, f: [R(1), R(2), R(3)], m: 1 }, { n: 1, f: [R(0), R(1), R(2), R(3)], m: 1 },
    { n: 2, f: [R(0, 2), R(1, 3)] } // ウエハースの橋: 2本の道がまざらずに交差する
  ];
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], START = 16, GUMMY = 5, TRAY = 3, CANDY = 2, TURNS = { 2: 16, 3: 13, 4: 11 };
  const EDGE = TILE.map(t => { const a = ['f', 'f', 'f', 'f']; t.f.forEach(f => f.e.forEach(e => a[e] = f.k)); return a }), AT = TILE.map(t => { const a = [-1, -1, -1, -1]; t.f.forEach((f, i) => f.e.forEach(e => a[e] = i)); return a });
  const edge = (k, r, e) => EDGE[k][(e - r + 4) % 4], part = (k, r, e) => AT[k][(e - r + 4) % 4], key = (x, y) => (x + 99) * 200 + y + 99;
  const TURN = EDGE.map(a => { const seen = {}, o = []; for (let r = 0; r < 4; r++) { const s = [0, 1, 2, 3].map(e => a[(e - r + 4) % 4]).join('') + (r > 0 && r < 2 && 0); const w = [0, 1, 2, 3].map(e => a[(e - r + 4) % 4]).join(''); if (!seen[w]) { seen[w] = 1; o.push(r) } } return o }); // 見た目がちがう向きだけ
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]] } return a };

  /* ---- 盤を調べる ---- */
  const grid = S => { const m = new Map(); S.tiles.forEach((t, i) => m.set(key(t.x, t.y), i)); return m };
  // つながった場所をまとめる。{k, cells:[タイル番号], s, open, own:[席ごとのグミ数], g:[タイル番号]}
  function comps(S, m = grid(S)) {
    const of = S.tiles.map(t => TILE[t.k].f.map(() => null)), list = [];
    S.tiles.forEach((t0, i0) => TILE[t0.k].f.forEach((f0, j0) => {
      if (of[i0][j0]) return; const c = { k: f0.k, cells: new Set(), s: 0, open: 0, own: S.P.map(() => 0), g: [] }, st = [[i0, j0]]; of[i0][j0] = c; list.push(c);
      while (st.length) {
        const [i, j] = st.pop(), t = S.tiles[i], f = TILE[t.k].f[j]; c.cells.add(i); c.s += f.s || 0; if (t.g && t.g.f === j) { c.own[t.g.p]++; c.g.push(i) }
        for (const b of f.e) { const e = (b + t.r) % 4, q = m.get(key(t.x + DX[e], t.y + DY[e])); if (q == null) { c.open++; continue } const u = S.tiles[q], l = part(u.k, u.r, (e + 2) % 4); if (!of[q][l]) { of[q][l] = c; st.push([q, l]) } }
      }
      if (f0.k === 't') { let n = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (m.has(key(t0.x + a, t0.y + b))) n++; c.around = n; c.open = 9 - n }
    })); return { of, list };
  }
  const points = (c, done = !c.open) => c.k === 't' ? c.around : c.k === 'r' ? c.cells.size : (c.cells.size + c.s) * (done ? 2 : 1);
  const owners = c => { const m = Math.max(...c.own); return m ? c.own.flatMap((n, p) => n === m ? [p] : []) : [] };
  const free = (S, m = grid(S)) => { const o = new Map(); for (const t of S.tiles) for (let e = 0; e < 4; e++) { const x = t.x + DX[e], y = t.y + DY[e], k = key(x, y); if (!m.has(k)) o.set(k, [x, y]) } return [...o.values()] };
  const need = (S, m, x, y) => [0, 1, 2, 3].map(e => { const q = m.get(key(x + DX[e], y + DY[e])); return q == null ? '' : edge(S.tiles[q].k, S.tiles[q].r, (e + 2) % 4) });
  const fits = (k, r, w) => w.every((c, e) => !c || c === edge(k, r, e)), turns = (S, k, x, y, m = grid(S)) => { if (m.has(key(x, y))) return []; const w = need(S, m, x, y); return w.some(Boolean) ? TURN[k].filter(r => fits(k, r, w)) : [] };
  const spots = (S, k, m = grid(S)) => free(S, m).filter(([x, y]) => turns(S, k, x, y, m).length);
  // (x,y) に k を r の向きで置いたとき、それぞれの場所がどうなるか
  function look(S, k, r, x, y, m = grid(S), cs = comps(S, m)) {
    return TILE[k].f.map((f, j) => {
      if (f.k === 't') { let n = 1; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if ((a || b) && m.has(key(x + a, y + b))) n++; return { k: 't', cells: { size: 1 }, s: 0, around: n, open: 9 - n, own: S.P.map(() => 0), was: [], j } }
      const was = [], o = { k: f.k, cells: { size: 1 }, s: f.s || 0, open: 0, own: S.P.map(() => 0), was, j };
      for (const b of f.e) { const e = (b + r) % 4, q = m.get(key(x + DX[e], y + DY[e])); if (q == null) { o.open++; continue } const u = S.tiles[q], c = cs.of[q][part(u.k, u.r, (e + 2) % 4)]; o.open--; if (was.includes(c)) continue; was.push(c); o.open += c.open; o.cells.size += c.cells.size; o.s += c.s; c.own.forEach((n, p) => o.own[p] += n) }
      return o;
    });
  }

  /* ---- 進める ---- */
  function create(n, first = Math.random() * n | 0) {
    const all = shuffle(TILE.flatMap((t, k) => Array(t.n - (k === START)).fill(k))), T = TURNS[n] * n;
    const S = { P: Array.from({ length: n }, () => ({ pt: 0, g: GUMMY, by: { c: 0, r: 0, t: 0, k: 0 } })), tiles: [{ x: 0, y: 0, k: START, r: 0, p: -1, g: null }], tray: all.splice(0, TRAY).map(k => ({ k, c: 0 })), deck: all.slice(0, T - 1), turn: first, first, left: T, over: false };
    return S;
  }
  const waiting = S => S.over ? [] : [S.turn];
  function act(S, p, a) {
    if (S.over || p !== S.turn || !a || a.t !== 'put') return null; const o = S.tray[a.i], { x, y, r } = a, g = a.g ?? -1;
    if (!o || ![x, y, r, g].every(Number.isInteger) || Math.abs(x) > 60 || Math.abs(y) > 60 || r < 0 || r > 3) return null; const m = grid(S); if (!turns(S, o.k, x, y, m).includes(r)) return null;
    if (g >= 0) { const l = look(S, o.k, r, x, y, m)[g]; if (!l || !S.P[p].g || l.own.some(Boolean)) return null }
    S.tiles.push({ x, y, k: o.k, r, p, g: g >= 0 ? { p, f: g } : null }); if (g >= 0) S.P[p].g--; const add = (q, n, k) => { S.P[q].pt += n; S.P[q].by[k] += n }; add(p, o.c, 'k');
    const ev = [{ t: 'put', p, i: a.i, k: o.k, x, y, r, g, c: o.c }], cs = comps(S), last = S.tiles.length - 1;
    for (const c of cs.list) if (!c.open && (c.cells.has(last) || c.k === 't' && c.g.length)) { // 完成
      if (c.k === 't' && !c.g.length) continue; const w = owners(c), v = points(c); w.forEach(q => add(q, v, c.k)); const back = c.g.map(i => ({ i, p: S.tiles[i].g.p, f: S.tiles[i].g.f })); back.forEach(b => { S.P[b.p].g++; S.tiles[b.i].g = null });
      ev.push({ t: 'done', k: c.k, cells: [...c.cells], v, s: c.s, w, back, own: c.own });
    }
    S.left--; S.tray.splice(a.i, 1); if (S.left) { S.tray.forEach(q => q.c = Math.min(CANDY, q.c + 1)); if (S.deck.length) S.tray.splice(a.i, 0, { k: S.deck.pop(), c: 0 }) } 
    if (S.left) { const m2 = grid(S); while (S.deck.length && !S.tray.some(q => spots(S, q.k, m2).length)) S.tray[0] = { k: S.deck.pop(), c: S.tray[0].c }; S.turn = (p + 1) % S.P.length; ev.push({ t: 'turn', p: S.turn }) }
    if (!S.left || !S.tray.some(q => spots(S, q.k).length)) { // おしまい: できていない場所も、今ある分だけ点になる
      const cs = comps(S), items = cs.list.filter(c => c.g.length).map(c => { const w = owners(c), v = points(c, false); w.forEach(q => add(q, v, c.k)); return { k: c.k, cells: [...c.cells], v, s: c.s, w, own: c.own } }); S.over = true;
      const top = Math.max(...S.P.map(q => q.pt)); S.win = S.P.flatMap((q, i) => q.pt === top ? [i] : []); ev.push({ t: 'final', items });
    }
    return ev;
  }

  /* ---- コンピューター ---- 見えているタイルだけから、まだ出ていないタイルを数えて考える */
  function think(S, p, easy, W = {}) {
    const m = grid(S), cs = comps(S, m), n = S.P.length, rest = TILE.map(t => t.n); S.tiles.forEach(t => rest[t.k]--); S.tray.forEach(t => rest[t.k]--); const tot = rest.reduce((a, b) => a + b, 0), my = Math.ceil(S.left / n) - 1, memo = {};
    const rate = w => memo[w] ??= w.every(c => !c) ? 1 : rest.reduce((a, c, k) => a + (c && TURN[k].some(r => fits(k, r, w)) ? c : 0), 0) / tot;
    const chance = (c, bad) => { if (!c.open) return 1; const L = S.left - 1; if (L <= 0) return 0; return Math.max(0, Math.min(.97, c.k === 't' ? 1 - .75 * c.open / (L * .34 + .4) : (1 - Math.exp(-L / (6 * n ** .3 * c.open))) * .95)) * bad };
    const worth = (c, bad = 1) => { const a = chance(c, bad); return c.k === 't' ? c.around + (9 - c.around) * a * .9 : a * points(c, true) + (1 - a) * points(c, false) + (c.open ? Math.min(my, 4) * a * (c.k === 'c' ? .75 : .45) : 0) };
    const val = (c, q, w) => { const x = Math.max(...c.own); return x && c.own[q] === x ? w : 0 }, noise = easy ? 3.6 : .15, hold = [9, 3.6, 2.2, 1.4, .9, .6][S.P[p].g] * Math.min(1, my / 5), risk = W.block ?? (n === 2 ? .8 : .45);
    const score = c => { const w = c.open ? worth(c) : points(c); let v = 0; for (let q = 0; q < n; q++) v += val(c, q, w) * (q === p ? 1 : -risk / (n - 1) * (n > 2 ? 1.5 : 1)); return v };
    const before = new Map(cs.list.map(c => [c, c.g.length ? score(c) : 0])), tow = cs.list.filter(c => c.k === 't' && c.g.length).map(c => ({ c, t: S.tiles[[...c.cells][0]] })); let best = null, bv = -1e9;
    S.tray.forEach((o, i) => { for (const [x, y] of free(S, m)) for (const r of turns(S, o.k, x, y, m)) {
      const L = look(S, o.k, r, x, y, m, cs); let base = o.c * (W.candy ?? 1);
      for (const { c, t } of tow) if (Math.abs(t.x - x) < 2 && Math.abs(t.y - y) < 2) base += score({ ...c, around: c.around + 1, open: c.open - 1 }) - before.get(c);
      // となりのマスがうまりにくくなるなら、完成しにくいとみなす
      const hard = TILE[o.k].f.map(f => { let b = 1; for (const q of f.e) { const e = (q + r) % 4, X = x + DX[e], Y = y + DY[e]; if (m.has(key(X, Y))) continue; const w = need(S, m, X, Y); w[(e + 2) % 4] = f.k; b *= Math.min(1, .25 + rate(w) * 6) } return b });
      let back = 0; for (const c of L) { for (const q of c.was) base -= before.get(q); if (c.own.some(Boolean)) { base += score(c) * (c.open ? .55 + .45 * hard[c.j] : 1); if (!c.open) back += c.own[p] } }
      base += back * hold * .8; let gv = 0, g = -1;
      if (S.P[p].g + 0) for (const c of L) if (!c.own.some(Boolean)) { const w = (c.open ? worth(c, .3 + .7 * hard[c.j]) - (W.hold ?? 1) * hold : points(c)) + (W[c.k] || 0); if (w > gv) { gv = w; g = c.j } }
      const v = base + gv + Math.random() * noise; if (v > bv) { bv = v; best = { t: 'put', i, x, y, r, g } }
    } }); return best;
  }
  const mask = S => { S.deck = S.deck.length; return S };
  return { TILE, DX, DY, GUMMY, TRAY, CANDY, TURNS, START, create, waiting, act, think, mask, grid, comps, points, owners, turns, spots, look, edge, part, key };
})();
if (typeof module !== 'undefined') module.exports = Game;
