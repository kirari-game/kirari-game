// どろんトランプ: ルールとコンピューターの考え方。画面には触らない。
// 「わたしの手札に ○が△枚以上ある」と言い合う。ジョーカー(葉っぱ、r=0)はどの数字にも数える。
// 数字は1つにつき4枚しかないので、自分の手札と場に捨てられた札からウソが見える。
const Game = (() => {
  const HAND = 5, COINS = 3, MIN = 2, MAX = 5, SWAP = 2, ROUNDS = 8, SUITS = ['h', 's', 'c', 'd'], LEAF = 2;
  const rnd = () => typeof crypto !== 'undefined' && crypto.getRandomValues ? crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32 : Math.random();
  const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a };
  const kinds = n => ({ 2: 4, 3: 5, 4: 6 })[n], low = n => 14 - kinds(n); // 人数が多いほど使う数字をふやす
  const count = (cards, f) => cards.filter(c => c.r === f || c.r === 0).length;
  const next = (G, s) => { do s = (s + 1) % G.P.length; while (!G.in.includes(s)); return s };
  // 話した人の次の人から順に
  const others = (G, s) => { const a = []; for (let p = next(G, s); p !== s; p = next(G, p)) a.push(p); return a };

  function create(players, first) {
    const G = { P: players.map(p => ({ ...p, coins: COINS, hand: [], swapped: 0 })), round: 0, in: players.map((_, i) => i), final: false, winner: -1 };
    G.first = first ?? Math.floor(rnd() * players.length); deal(G, G.first); return G;
  }
  function deal(G, first) {
    let id = 0; const lo = low(G.in.length), d = []; for (let r = lo; r <= 13; r++) for (const s of SUITS) d.push({ id: id++, r, s }); for (let i = 0; i < LEAF; i++) d.push({ id: id++, r: 0, s: 'j' }); mix(d);
    G.round++; G.lo = lo; G.table = []; G.bid = null; G.log = []; G.phase = 'bid'; G.ans = {}; G.turn = first;
    G.P.forEach((p, i) => { p.hand = G.in.includes(i) ? sort(d.splice(0, HAND)) : []; p.swapped = 0 }); G.stock = d;
  }
  const sort = h => h.sort((a, b) => (a.r || 99) - (b.r || 99) || a.id - b.id);
  const legal = (G, c, f) => Number.isInteger(c) && Number.isInteger(f) && f >= G.lo && f <= 13 && c >= MIN && c <= MAX && (!G.bid || c > G.bid.c || c === G.bid.c && f > G.bid.f);
  const canSwap = (G, s) => G.phase === 'bid' && G.turn === s && !!G.bid && !G.P[s].swapped && G.stock.length >= SWAP; // 回戦の最初の宣言の前は、こうかんできない(最初の人が得しすぎるため)
  const top = b => b.c === MAX && b.f === 13; // これより上は言えない
  const waiting = G => G.phase === 'bid' ? [G.turn] : G.phase === 'ans' ? others(G, G.bid.s).filter(p => !(p in G.ans)) : [];

  // a = {t:'swap',ids} | {t:'bid',c,f} | {t:'lie'} | {t:'ok'}。できごとの一覧を返す。だめな手なら null
  function act(G, s, a) {
    if (!a || !waiting(G).includes(s)) return null; const P = G.P[s];
    if (G.phase === 'bid') {
      if (a.t === 'swap') {
        const ids = Array.isArray(a.ids) ? [...new Set(a.ids)] : []; if (!canSwap(G, s) || !ids.length || ids.length > SWAP || !ids.every(i => P.hand.some(c => c.id === i))) return null;
        const out = P.hand.filter(c => ids.includes(c.id)), got = G.stock.splice(0, out.length); P.hand = sort(P.hand.filter(c => !ids.includes(c.id)).concat(got)); P.swapped = out.length; out.forEach(c => G.table.push({ ...c, by: s }));
        return [{ t: 'swap', p: s, out, got }];
      }
      if (a.t !== 'bid' || !legal(G, a.c, a.f)) return null;
      G.bid = { s, c: a.c, f: a.f }; G.log.push(G.bid); G.ans = {}; G.phase = 'ans'; return [{ t: 'bid', p: s, c: a.c, f: a.f }];
    }
    if (a.t !== 'lie' && a.t !== 'ok') return null; if (a.t === 'ok' && top(G.bid)) return null;
    // 返事はみんなの分がそろうまでふせておく。何人もウソだと言ったら、話した人の次から数えて近い人が勝負する(早押しにしない)
    G.ans[s] = a.t; const left = waiting(G); if (left.length) return [{ t: 'ans', p: s }];
    const b = G.bid, all = others(G, b.s), say = all.filter(p => G.ans[p] === 'lie');
    if (!say.length) { G.phase = 'bid'; G.turn = next(G, b.s); G.ans = {}; return [{ t: 'ans', p: s }, { t: 'pass', p: G.turn }] }
    const by = say[0], hand = G.P[b.s].hand, real = hand.filter(c => c.r === b.f).length, leaf = hand.filter(c => c.r === 0).length, truth = real + leaf >= b.c, w = truth ? b.s : by, l = truth ? by : b.s;
    if (!G.final) { G.P[w].coins++; G.P[l].coins-- }
    const ev = [{ t: 'ans', p: s }, { t: 'duel', b, by, say, hand, real, leaf, truth, w, l, coins: G.P.map(p => p.coins), own: G.P[by].hand.filter(c => c.r === b.f || !c.r), table: G.table.filter(c => c.r === b.f), final: G.final }];
    const done = who => { G.winner = who; G.phase = 'over'; G.ans = {}; ev.push({ t: 'over', p: who }) };
    if (G.final) { // 決勝: 2人なら勝った人、3人以上なら負けた人がぬける
      G.in = G.in.filter(p => p !== l); if (G.in.length === 1) { done(G.in[0]); return ev }
    } else if (G.round >= ROUNDS || G.P.some(p => p.coins <= 0)) {
      const m = Math.max(...G.P.map(p => p.coins)), lead = G.P.map((_, i) => i).filter(i => G.P[i].coins === m); if (lead.length === 1) { done(lead[0]); return ev }
      G.final = true; G.in = lead; ev.push({ t: 'final', who: lead });
    }
    deal(G, G.in.includes(l) ? l : next(G, l)); ev.push({ t: 'deal', p: G.turn }); return ev;
  }
  // その席に見せてよいものだけにする
  function mask(G, me) {
    const hid = c => ({ id: -1, r: -1, s: '' }); G.stock = G.stock.map(hid); G.P.forEach((p, i) => { if (i !== me) p.hand = p.hand.map(hid) }); for (const k in G.ans) if (+k !== me) G.ans[k] = '?'; return G;
  }
  const maskEv = (e, me) => { if (e.t === 'swap' && e.p !== me) e.got = e.got.map(() => ({ id: -1, r: -1, s: '' })); return e };
  // me から見て、だれかの手札にありえる f の最大枚数 (本物, 葉っぱ)
  function clue(G, me, f) {
    const h = G.P[me].hand, mine = h.filter(c => c.r === f).length, leaf = h.filter(c => !c.r).length, tb = G.table.filter(c => c.r === f).length, tl = G.table.filter(c => !c.r).length;
    return { mine, leaf, tb, tl, real: 4 - mine - tb, joker: LEAF - leaf - tl };
  }

  // ---- コンピューター。自分の手札と、場と、みんなの発言だけで考える ----
  const STYLE = { tanuki: [.15, 0], usagi: [.22, .05], fukurou: [.07, -.03], kitsune: [.1, .12] }; // [気まぐれ, うたがい深さ]
  const C = (n, k) => { if (k < 0 || k > n) return 0; let x = 1; for (let i = 0; i < k; i++) x = x * (n - i) / (i + 1); return x };
  const memo = new Map(), atLeast = (U, good, c) => { const k = U * 1000 + good * 10 + c; let v = memo.get(k); if (v == null) memo.set(k, v = tail(U, good, c)); return v };
  const tail = (U, good, c) => { let p = 0; for (let k = c; k <= Math.min(HAND, good); k++) p += C(good, k) * C(U - good, HAND - k); return U >= HAND ? p / C(U, HAND) : 0 };
  const LIFT = { 2: { 2: 3.8, 3: 7.8, 4: 21, 5: 240 }, 3: { 2: 6.2, 3: 14.7, 4: 48, 5: 370 }, 4: { 2: 8.3, 3: 24, 4: 116, 5: 200 } }; // 自動対戦の本当率に合わせた値。[人数][枚数]。 言うからには、でたらめに配られた手札より持っていそう
  const belief = (p, c, sw, n) => { const L = LIFT[n][c] * (sw ? 1.5 : 1); return p * L / (p * L + 1 - p) };
  const deckN = G => (14 - G.lo) * 4 + LEAF;
  function trust(G, me) { const b = G.bid, k = clue(G, me, b.f); return belief(atLeast(deckN(G) - HAND - G.table.length, k.real + k.joker, b.c), b.c, G.P[b.s].swapped, G.in.length) }
  function pickBid(G, me, noise) {
    const h = G.P[me].hand, n = G.in.length - 1, U = deckN(G) - G.table.length, tl = G.table.filter(c => !c.r).length; let best = null;
    for (let c = MIN; c <= MAX; c++) for (let f = G.lo; f <= 13; f++) {
      if (!legal(G, c, f)) continue; const pub = belief(atLeast(U, 4 - G.table.filter(x => x.r === f).length + LEAF - tl, c), c, G.P[me].swapped, n + 1);
      const q = 1 / (1 + Math.exp(-(.46 - pub) * 9)), Q = 1 - (1 - q) ** n, v = (count(h, f) >= c ? Q : -Q) + (rnd() + rnd() - 1) * noise;
      if (!best || v > best.v) best = { v, c, f };
    } return best;
  }
  function think(G, me, easy) {
    const P = G.P[me], [n0, sus] = STYLE[P.ch] || [.12, 0], noise = n0 * (easy ? 2.2 : 1);
    if (G.phase === 'ans') {
      if (top(G.bid)) return { t: 'lie' }; const p = Math.min(1, trust(G, me) + (rnd() + rnd() - 1) * noise * .6); let line = .06 - sus;
      if (next(G, G.bid.s) === me) { const b = pickBid(G, me, 0); line = Math.min(line, b ? b.v * .8 : -1) } // 見のがすと自分が言う番になる
      const k = clue(G, me, G.bid.f); if (k.real + k.joker < G.bid.c) return { t: 'lie' };
      return { t: 1 - 2 * p > line ? 'lie' : 'ok' };
    }
    const b = pickBid(G, me, noise);
    if (canSwap(G, me) && (!b || b.v < .3 || rnd() < .25)) {
      const val = c => c.r === 0 ? 99 : count(P.hand, c.r) * 14 + c.r, out = [...P.hand].sort((x, y) => val(x) - val(y)).filter(c => c.r && count(P.hand, c.r) - count(P.hand, 0) < 2).slice(0, SWAP);
      if (out.length) return { t: 'swap', ids: out.map(c => c.id) };
    }
    return { t: 'bid', c: b.c, f: b.f };
  }
  return { HAND, COINS, ROUNDS, MIN, MAX, SWAP, LEAF, create, act, mask, maskEv, waiting, legal, canSwap, count, clue, next, others, think, trust, top, kinds, deckN };
})();
if (typeof module !== 'undefined') module.exports = Game;
