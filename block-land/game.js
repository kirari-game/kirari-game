// カドピタ王国のルールとコンピューター。画面のことは知らない。状態 S はただのJSON。
const Game = (() => {
  // ブロックの形。1〜4マスの全部9種と、5マスを6種 (合計59マス)
  const SHAPES = ['#', '##', '###', '##/#.', '####', '##/##', '###/.#.', '###/#..', '##./.##', '####/#...', '###/##.', '###/#.#', '##./.##/..#', '.#./###/.#.', '###/.#./.#.'];
  const norm = c => { const x = Math.min(...c.map(p => p[0])), y = Math.min(...c.map(p => p[1])); return c.map(p => [p[0] - x, p[1] - y]).sort((a, b) => a[1] - b[1] || a[0] - b[0]) };
  // O[形][むき] = マスの一覧。むき = 回す回数 + 裏返しなら4 (同じ見た目の重複も残す: ボタンの動きを素直にするため)。UNI = 重複のないむき
  const O = SHAPES.map(s => { let c = []; s.split('/').forEach((r, y) => [...r].forEach((q, x) => q === '#' && c.push([x, y]))); const out = []; for (let f = 0; f < 2; f++) { let k = f ? c.map(([x, y]) => [-x, y]) : c; for (let r = 0; r < 4; r++) { out.push(norm(k)); k = k.map(([x, y]) => [-y, x]) } } return out });
  const UNI = O.map(a => { const seen = new Set(); return a.map((c, i) => [i, c.join(';')]).filter(([, k]) => !seen.has(k) && seen.add(k)).map(([i]) => i) }), SIZE = O.map(a => a[0].length);
  const STAR = 3, FULL = 10, W = { 2: 12, 3: 15, 4: 16 }, LAKE = 9;
  const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], DX = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const rnd = n => Math.floor(Math.random() * n);
  const starts = n => { const w = W[n], e = w - 1; return n === 2 ? [[0, e], [e, 0]] : n === 3 ? [[0, e], [0, 0], [e, 0]] : [[0, e], [0, 0], [e, 0], [e, e]] };

  // 盤: g[y*w+x] = 0 あき / 1〜4 その席のブロック / LAKE 池
  function create(n, first = rnd(n)) {
    const w = W[n], g = Array(w * w).fill(0), e = w - 1, st = starts(n), stars = [];
    if (n === 3) lake3(w, (x, y) => g[y * w + x] = LAKE);
    // 星は毎回ちがう場所。どの席から見ても同じ条件になるよう、回した位置に置く
    const rot = n === 2 ? (x, y) => [[x, y], [e - x, e - y]] : n === 4 ? (x, y) => [[x, y], [e - y, x], [e - x, e - y], [y, e - x]] : (x, y) => [[x, y], [y, x]];
    const want = { 2: 4, 3: 6, 4: 8 }[n];
    for (let t = 0; stars.length < want && t < 900; t++) {
      const c = rot(rnd(w), rnd(w)), far = c.every(([x, y]) => !g[y * w + x] && st.every(s => Math.abs(s[0] - x) + Math.abs(s[1] - y) > 4)) && c.every(([x, y], i) => c.every((d, j) => i === j || Math.max(Math.abs(d[0] - x), Math.abs(d[1] - y)) > 1) && stars.every(s => Math.max(Math.abs(s % w - x), Math.abs(Math.floor(s / w) - y)) > 1));
      if (far) stars.push(...c.map(([x, y]) => y * w + x));
    }
    return { n, w, g, stars, st: st.map(([x, y]) => y * w + x), P: Array.from({ length: n }, () => ({ left: SHAPES.map((_, i) => i), sc: 0, star: 0, out: false })), first, no: 0, turn: first, log: [], over: false };
  }
  function lake3(w, put) { for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) if ((w - 1 - x) + (w - 1 - y) < 8) put(x, y) }
  // 1周ごとに、順番を逆まわりにする (1234 4321 1234 …)。先に置く得を消すため
  const seatAt = (S, i) => { const r = Math.floor(i / S.n), k = i % S.n; return (S.first + (r % 2 ? S.n - 1 - k : k)) % S.n };

  const cells = (S, a) => O[a.k][a.o].map(([x, y]) => [x + a.x, y + a.y]);
  // だめな理由: out はみだし / full 重なり / side 辺がくっつく / corner かどがつながらない / start スタートをふくまない
  function why(S, p, a) {
    const { w, g } = S, me = p + 1, first = S.P[p].left.length === SHAPES.length; let cor = false, side = false, full = false;
    for (const [x, y] of cells(S, a)) {
      if (x < 0 || y < 0 || x >= w || y >= w) return 'out'; if (g[y * w + x]) full = true;
      if (first) { if (y * w + x === S.st[p]) cor = true } else {
        for (const [i, j] of D4) if (x + i >= 0 && x + i < w && y + j >= 0 && y + j < w && g[(y + j) * w + x + i] === me) side = true;
        for (const [i, j] of DX) if (x + i >= 0 && x + i < w && y + j >= 0 && y + j < w && g[(y + j) * w + x + i] === me) cor = true;
      }
    }
    return full ? 'full' : side ? 'side' : cor ? '' : first ? 'start' : 'corner';
  }
  // 次につなげられる「かど」のマス
  function anchors(S, p, g = S.g) {
    const { w } = S, me = p + 1; if (S.P[p].left.length === SHAPES.length && !g.includes(me)) return g[S.st[p]] ? [] : [S.st[p]]; const out = [];
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (g[i] || x && g[i - 1] === me || x < w - 1 && g[i + 1] === me || y && g[i - w] === me || y < w - 1 && g[i + w] === me) continue;
      if (x && y && g[i - w - 1] === me || x < w - 1 && y && g[i - w + 1] === me || x && y < w - 1 && g[i + w - 1] === me || x < w - 1 && y < w - 1 && g[i + w + 1] === me) out.push(i);
    }
    return out;
  }
  // 自分が置けるマスだけの地図
  function okMap(S, p, g = S.g) { const { w } = S, me = p + 1, ok = new Uint8Array(w * w); for (let i = 0; i < w * w; i++) { const x = i % w; ok[i] = g[i] || x && g[i - 1] === me || x < w - 1 && g[i + 1] === me || i >= w && g[i - w] === me || i < w * w - w && g[i + w] === me ? 0 : 1 } return ok }
  function moves(S, p, { g = S.g, only = null, one = false } = {}) {
    const { w } = S, an = anchors(S, p, g), ok = okMap(S, p, g), out = [], seen = new Set();
    for (const k of only || S.P[p].left) for (const o of UNI[k]) { const c = O[k][o]; for (const i of an) for (const [cx, cy] of c) {
      const x = i % w - cx, y = Math.floor(i / w) - cy, key = ((k * 8 + o) * 32 + x + 5) * 32 + y + 5; if (x < 0 || y < 0 || seen.has(key)) continue; seen.add(key);
      let f = true; for (const [a, b] of c) { const X = x + a, Y = y + b; if (X >= w || Y >= w || !ok[Y * w + X]) { f = false; break } }
      if (f) { out.push({ k, o, x, y }); if (one) return out }
    } }
    return out;
  }
  const can = (S, p, only) => moves(S, p, { only, one: true }).length > 0;
  const usable = (S, p) => S.P[p].left.filter(k => can(S, p, [k]));

  function act(S, p, a) {
    if (S.over || S.turn !== p || !a || ![a.k, a.o, a.x, a.y].every(Number.isInteger) || a.o < 0 || a.o > 7 || !S.P[p].left.includes(a.k) || why(S, p, a)) return null;
    const P = S.P[p], c = cells(S, a).map(([x, y]) => y * S.w + x), got = c.filter(i => S.stars.includes(i)), ev = [];
    c.forEach(i => S.g[i] = p + 1); P.left = P.left.filter(k => k !== a.k); P.sc += c.length + got.length * STAR; P.star += got.length; S.log.push({ p, c });
    ev.push({ t: 'put', p, c, got }); if (!P.left.length) { P.sc += FULL; P.full = P.out = true; ev.push({ t: 'full', p }) }
    S.P.forEach((q, i) => { if (!q.out && !can(S, i)) { q.out = true; ev.push({ t: 'out', p: i }) } }); // 置けるかどうかは、あとから良くなることがない
    if (S.P.every(q => q.out)) { S.over = true; ev.push({ t: 'over' }) } else do S.turn = seatAt(S, ++S.no); while (S.P[S.turn].out);
    return ev;
  }
  const waiting = S => S.over ? [] : [S.turn];
  const upcoming = (S, k) => { const out = []; for (let i = S.no + 1; out.length < k && i < S.no + 200; i++) { const p = seatAt(S, i); if (!S.P[p].out) out.push(p) } return out };
  const ranks = S => S.P.map((q, p) => ({ p, ...q, r: 1 + S.P.filter(o => o.sc > q.sc).length })).sort((a, b) => a.r - b.r);

  /* ---- コンピューター ---- */
  // 「かど」から何手くらいで届くかを全員ぶん調べ、いちばん近い人の陣地とみなす
  function land(S, g, p) {
    const { w, n } = S, N = w * w, best = new Uint8Array(N).fill(99), own = new Int8Array(N).fill(-1); let mine = 0, rest = 0, reach = 0;
    for (let q = 0; q < n; q++) {
      if (S.P[q].out) continue; const ok = okMap(S, q, g), d = new Uint8Array(N).fill(99); let f = anchors(S, q, g).filter(i => ok[i]); f.forEach(i => d[i] = 0);
      for (let k = 1; f.length && k < 9; k++) { const nx = []; for (const i of f) { const x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < N && ok[j] && d[j] === 99) { d[j] = k; nx.push(j) } } f = nx }
      for (let i = 0; i < N; i++) if (d[i] < 99) { if (q === p) reach++; if (d[i] < best[i]) { best[i] = d[i]; own[i] = q } else if (d[i] === best[i]) own[i] = -2 }
    }
    for (let i = 0; i < N; i++) if (own[i] === p) mine++; else if (own[i] >= 0) rest++;
    return [mine, rest / Math.max(1, n - 1), reach];
  }
  function think(S, p, easy = false, T = {}) {
    const ms = moves(S, p); if (!ms.length) return null; const { w } = S, left = S.P[p].left.length, late = left <= 8;
    const fo = new Uint8Array(w * w); for (let q = 0; q < S.n; q++) if (q !== p && !S.P[q].out) for (const i of anchors(S, q)) fo[i]++;
    const base = m => { let v = SIZE[m.k] * 2; for (const [x, y] of cells(S, m)) { const i = y * w + x; if (S.stars.includes(i)) v += STAR * (T.star ?? 1.6); v += fo[i] * .8; if (left > 9) v -= (Math.abs(x - (w - 1) / 2) + Math.abs(y - (w - 1) / 2)) * .12 } return v + Math.random() * (easy ? 5 : .5) };
    const c = ms.map(m => ({ m, v: base(m) })).sort((a, b) => b.v - a.v); if (easy) return c[0].m;
    // 大きさごとに候補を残して、くわしく比べる
    const top = c.slice(0, late ? 60 : 36);
    for (const t of top) {
      const g = S.g.slice(); for (const [x, y] of cells(S, t.m)) g[y * w + x] = p + 1; const [a, b, r] = land(S, g, p); t.v += a * .22 - b * .22 + r * .05 + Math.min(12, anchors(S, p, g).length) * .35;
      if (late) { const rest = S.P[p].left.filter(k => k !== t.m.k); for (const k of rest) if (moves(S, p, { g, only: [k], one: true }).length) t.v += SIZE[k] * .7 }
    }
    return top.reduce((a, b) => b.v > a.v ? b : a).m;
  }
  return { O, UNI, SIZE, SHAPES, STAR, FULL, LAKE, W, create, why, cells, anchors, moves, can, usable, act, waiting, upcoming, ranks, think, seatAt };
})();
if (typeof module !== 'undefined') module.exports = Game;
