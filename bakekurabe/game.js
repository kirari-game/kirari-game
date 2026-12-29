// ばけくらべ: ルールとコンピューターの考え方。画面には触らない。
// サイコロの1は「葉っぱ」で、どの目にも数えられる。言えるのは2〜6の目だけ。
const Game = (() => {
  const DICE = 5, LIFE = 3;
  const rnd = () => typeof crypto !== 'undefined' && crypto.getRandomValues ? crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32 : Math.random();
  const d6 = () => 1 + Math.floor(rnd() * 6);
  const alive = G => G.P.map((p, i) => i).filter(i => G.P[i].life > 0);
  const nextAlive = (G, s) => { do s = (s + 1) % G.P.length; while (G.P[s].life <= 0); return s };
  const count = (dice, f) => dice.filter(d => d === f || d === 1).length;
  const maxOf = n => n * DICE;

  function create(players, first) {
    const G = { P: players.map(p => ({ ...p, life: LIFE, dice: [] })), round: 0, turn: 0, rank: [], phase: 'bid', bid: null, log: [], last: null };
    G.turn = first ?? Math.floor(rnd() * players.length);
    return deal(G);
  }
  function deal(G) {
    G.round++; G.phase = 'bid'; G.bid = null; G.log = []; G.last = null; G.from = alive(G).length;
    for (const p of G.P) p.dice = p.life > 0 ? Array.from({ length: DICE }, d6).sort() : [];
    return G;
  }
  // その目で言える一番小さい数。言えなければ0
  function least(G, f) {
    const c = !G.bid ? G.from : f > G.bid.f ? G.bid.c : G.bid.c + 1;
    return c <= maxOf(G.from) ? c : 0;
  }
  const legal = (G, c, f) => Number.isInteger(c) && Number.isInteger(f) && f >= 2 && f <= 6 && least(G, f) > 0 && c >= least(G, f) && c <= maxOf(G.from);

  // a = {t:'bid',c,f} | {t:'lie'} | {t:'fit'}。だめな手ならfalse
  function act(G, s, a) {
    if (G.phase !== 'bid' || G.turn !== s || !a) return false;
    if (a.t === 'bid') {
      if (!legal(G, a.c, a.f)) return false;
      G.bid = { s, c: a.c, f: a.f }; G.log.push(G.bid); G.turn = nextAlive(G, s); return true;
    }
    if (!G.bid || (a.t !== 'lie' && a.t !== 'fit')) return false;
    const b = G.bid, total = G.P.reduce((n, p) => n + count(p.dice, b.f), 0), who = alive(G);
    const win = a.t === 'lie' ? total < b.c : total === b.c;
    const lost = a.t === 'lie' ? [win ? b.s : s] : win ? who.filter(i => i !== s) : [s];
    for (const i of lost) G.P[i].life--;
    const out = lost.filter(i => G.P[i].life <= 0), left = alive(G);
    G.rank.unshift(...out);
    G.last = { t: a.t, by: s, bid: b, total, win, lost, out };
    G.phase = left.length <= 1 ? 'over' : 'show';
    if (G.phase === 'over') G.rank.unshift(...left);
    // 負けた人から次を始める(ぴったり成功なら言った人から)
    const st = lost.length === 1 ? lost[0] : s;
    G.turn = G.P[st].life > 0 || left.length < 1 ? st : nextAlive(G, st);
    return true;
  }
  // その席から見える分だけ
  function view(G, me) {
    const open = G.phase !== 'bid';
    return { me, round: G.round, turn: G.turn, phase: G.phase, bid: G.bid, log: G.log, last: G.last, rank: G.rank, from: G.from,
      P: G.P.map((p, i) => ({ name: p.name, ch: p.ch, cpu: !!p.cpu, away: !!p.away, life: p.life, dice: open || i === me ? p.dice : p.dice.map(() => 0) })) };
  }

  // ---- コンピューター。view(自分の目と、みんなの発言)だけで考える ----
  const STYLE = { tanuki: [.16, 1.1], kitsune: [.07, 1.25], neko: [.22, .8], kawauso: [.1, .95], anaguma: [.05, .85] }; // [気まぐれ, うその好きさ]
  function dist(V, f, me, easy) { // 自分以外のサイコロに f が何個あるか
    let d = [1];
    V.P.forEach((p, i) => {
      if (i === me || !p.dice.length) return;
      const said = V.log.filter(b => b.s === i), k = said.filter(b => b.f === f).length;
      const q = said.length ? k ? Math.min(.65, (easy ? .42 : .57) + .05 * (k - 1)) : easy ? .29 : .26 : 1 / 3; // 言った目は多めに持っていると読む
      for (let j = 0; j < p.dice.length; j++) { const e = Array(d.length + 1).fill(0); d.forEach((x, i) => { e[i] += x * (1 - q); e[i + 1] += x * q }); d = e }
    });
    return d;
  }
  const atLeast = (d, k) => k <= 0 ? 1 : d.slice(k).reduce((a, b) => a + b, 0);
  // easy: 読みが浅く、気まぐれが大きい
  function think(V, easy) {
    const me = V.me, my = V.P[me].dice, n = V.P.filter(p => p.dice.length).length, [noise, bluff] = STYLE[V.P[me].ch] || [.1, 1];
    const gain = 1 / (n - 1), jit = () => (rnd() + rnd() - 1) * noise * (easy ? 2.5 : 1), opts = [];
    if (V.bid) {
      const d = dist(V, V.bid.f, me, easy), need = V.bid.c - count(my, V.bid.f), t = atLeast(d, need), x = need >= 0 ? d[need] || 0 : 0;
      opts.push([(1 - t) * gain - t + jit(), { t: 'lie' }], [x - (1 - x) + jit() * .5, { t: 'fit' }]);
    }
    for (let f = 2; f <= 6; f++) {
      const lo = least(V, f); if (!lo) continue;
      const d = dist(V, f, me, easy), have = count(my, f), blind = 5 * n / 3;
      for (let c = lo; c <= Math.min(lo + 2, maxOf(n)); c++) {
        const t = atLeast(d, c - have);
        const q = 1 / (1 + Math.exp(-(c - blind - .6) * 1.5)); // 次の人に疑われそうな度合い
        opts.push([q * (t * gain - (1 - t)) - (1 - q) * .1 / bluff - (c - lo) * .02 + (have - 5 / 3) * .025 + jit(), { t: 'bid', c, f }]);
      }
    }
    return opts.sort((a, b) => b[0] - a[0])[0][1];
  }
  return { DICE, LIFE, create, deal, act, view, think, legal, least, count, maxOf, alive, nextAlive };
})();
if (typeof module !== 'undefined') module.exports = Game;
