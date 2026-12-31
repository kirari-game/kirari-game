// 6ぴき目でドボン！: ルールとコンピューターの考え方。画面には触らない。
// 全員が同時に1ぴき出し、数字の小さい順に氷へ乗る。乗るのは「自分より小さくて、一番近い数字」の後ろ。
// 1つの氷に乗れるのは5ひきまで。6ぴき目を乗せた人が、落ちた5ひきぶんの水しぶきをかぶる。
const Game = (() => {
  const ROWS = 4, FULL = 5, HAND = 10, ROUNDS = 2;
  const rnd = () => typeof crypto !== 'undefined' && crypto.getRandomValues ? crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32 : Math.random();
  const mix = (a, r = rnd) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a };
  const top = n => n * HAND + ROWS; // 人数ぶんちょうど。1からこの数まで、全部のペンギンがかならず出てくる
  const drops = c => c % 11 === 0 ? 5 : c % 10 === 0 ? 3 : c % 5 === 0 ? 2 : 1, sum = a => a.reduce((s, c) => s + drops(c), 0);
  const fit = (rows, c) => { let b = -1, v = 0; for (let i = 0; i < rows.length; i++) { const t = rows[i][rows[i].length - 1]; if (t < c && t > v) { v = t; b = i } } return b }; // 乗る氷。なければ -1

  function create(players) { const G = { P: players.map(p => ({ ...p, hand: [], drops: 0, falls: 0, pick: 0 })), round: 0, win: [] }; deal(G); return G }
  function deal(G) {
    const n = G.P.length, d = mix(Array.from({ length: top(n) }, (_, i) => i + 1)); G.round++; G.turn = 1; G.phase = 'pick'; G.queue = [];
    G.P.forEach(p => { p.hand = d.splice(0, HAND).sort((a, b) => a - b); p.pick = 0 }); G.rows = d.sort((a, b) => a - b).map(c => [c]); G.seen = d.slice();
  }
  const waiting = G => G.phase === 'pick' ? G.P.map((_, i) => i).filter(i => !G.P[i].pick) : G.phase === 'row' ? [G.queue[0].p] : [];

  // a = {t:'pick',c} | {t:'row',r}。できごとの一覧を返す。だめな手なら null
  function act(G, s, a) {
    if (!a || !waiting(G).includes(s)) return null; const P = G.P[s], ev = [];
    if (G.phase === 'pick') {
      if (a.t !== 'pick' || !P.hand.includes(a.c)) return null; P.pick = a.c; ev.push({ t: 'picked', p: s }); if (waiting(G).length) return ev;
      G.queue = G.P.map((p, i) => ({ p: i, c: p.pick })).sort((x, y) => x.c - y.c); G.P.forEach(p => { p.hand = p.hand.filter(c => c !== p.pick); G.seen.push(p.pick); p.pick = 0 }); ev.push({ t: 'open', q: G.queue.slice() });
    } else { if (a.t !== 'row' || !Number.isInteger(a.r) || !G.rows[a.r]) return null; G.phase = 'pick'; dobon(G, a.r, true, ev) }
    while (G.queue.length) {
      const { p, c } = G.queue[0], r = fit(G.rows, c); if (r < 0) { G.phase = 'row'; ev.push({ t: 'low', p, c }); return ev }
      if (G.rows[r].length >= FULL) dobon(G, r, false, ev); else { G.rows[r].push(c); G.queue.shift(); ev.push({ t: 'hop', p, c, r }) }
    }
    if (G.P[0].hand.length) { G.turn++; return ev }
    if (G.round < ROUNDS) { ev.push({ t: 'half', drops: G.P.map(p => p.drops) }); deal(G); ev.push({ t: 'deal' }); return ev }
    const v = G.P.map(p => p.drops * 1000 + p.falls), m = Math.min(...v); G.win = v.flatMap((x, i) => x === m ? [i] : []); G.phase = 'over'; ev.push({ t: 'over' }); return ev;
  }
  function dobon(G, r, low, ev) { const { p, c } = G.queue.shift(), got = G.rows[r], d = sum(got), P = G.P[p]; P.drops += d; P.falls++; G.rows[r] = [c]; ev.push({ t: 'dobon', p, c, r, got, d, low, total: P.drops }) }
  // その席に見せてよいものだけにする
  function mask(G, me) { G.P.forEach((p, i) => { if (i !== me) { p.hand = p.hand.map(() => 0); if (p.pick) p.pick = -1 } }); return G }

  // ---- コンピューター。自分の手札と、もう出たペンギンだけで考える(人の手札や、えらんだ数字は見ない) ----
  // 残りのペンギンをでたらめに配って回の終わりまで進めるのをくり返し、水しぶきが一番少なくなりそうな1ぴきを選ぶ
  const cheap = rows => { let b = 0, v = 1e9; rows.forEach((r, i) => { const x = sum(r) * 10 + r.length; if (x < v) { v = x; b = i } }); return b };
  function settle(rows, q, me) { let mine = 0; q.sort((x, y) => x[0] - y[0]); for (const [c, p] of q) { let r = fit(rows, c), hit = false; if (r < 0) { r = cheap(rows); hit = true } else hit = rows[r].length >= FULL; if (hit) { if (p === me) mine += sum(rows[r]); rows[r] = [c] } else rows[r].push(c) } return mine }
  function think(G, me, easy) {
    if (G.phase === 'row') return { t: 'row', r: cheap(G.rows) };
    const hand = G.P[me].hand, n = G.P.length; if (hand.length === 1) return { t: 'pick', c: hand[0] };
    const known = new Set([...G.seen, ...hand]), left = []; for (let c = 1; c <= top(n); c++) if (!known.has(c)) left.push(c);
    const N = easy ? 5 : n > 4 ? 60 : 90, sc = hand.map(() => 0), k = hand.length;
    for (let i = 0; i < N; i++) {
      mix(left, Math.random); hand.forEach((c, h) => {
        const rows = G.rows.map(r => r.slice()), my = mix(hand.filter(x => x !== c), Math.random);
        for (let t = 0; t < k; t++) { const q = [[t ? my[t - 1] : c, 0]]; for (let o = 1; o < n; o++) q.push([left[(o - 1) * k + t], o]); sc[h] += settle(rows, q, 0) }
      });
    }
    let b = 0; sc.forEach((x, i) => { if (x < sc[b]) b = i }); return { t: 'pick', c: hand[b] };
  }
  return { ROWS, FULL, HAND, ROUNDS, create, act, waiting, mask, fit, drops, sum, top, think, cheap };
})();
if (typeof module !== 'undefined') module.exports = Game;
