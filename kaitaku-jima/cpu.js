// ころころ開拓島: コンピューターの考え方。見てよい情報だけを使い、次の操作を1つ返す。
const Cpu = (() => {
  const api = { bias: null }; // bias は自動対戦で作戦のかたよりを試すときだけ使う
  const G = typeof Game !== 'undefined' ? Game : require('./game.js'), { V, E, H, COST, LIMIT, pips, sum, can } = G;
  const some = (a, f) => a.reduce((b, x) => { const s = f(x); return s > b[1] ? [x, s] : b }, [null, -Infinity])[0];
  function income(S, p) { const r = [0, 0, 0, 0, 0]; S.vs.forEach((x, v) => x && x.p === p && V[v].h.forEach(h => { const t = S.tiles[h]; if (t.t < 5) r[t.t] += pips(t.n) * x.l * (h === S.dragon ? .4 : 1) })); return r.map(x => x / 36 * S.n) }
  function site(S, p, v) {
    const inc = income(S, p), seen = new Set(); let s = 0;
    for (const h of V[v].h) { const t = S.tiles[h]; if (t.t < 5) { s += pips(t.n) * (seen.has(t.t) ? .85 : 1) + (inc[t.t] || seen.has(t.t) ? 0 : 1.6); seen.add(t.t) } }
    const o = S.ports.find(o => E[o.e].a === v || E[o.e].b === v); if (o) s += o.t === 5 ? 1 : .6 + inc[o.t]; return s;
  }
  // 足りない素材がそろうまでのおよその周回数
  function wait(S, p, cost, res, inc, rate) {
    const all = sum(inc) + .01; let t = 0, spare = 0;
    cost.forEach((c, i) => { spare += Math.max(0, res[i] - c) / rate[i] });
    cost.forEach((c, i) => { const m = Math.max(0, c - res[i]); t += m * Math.min(1 / (inc[i] + .01), rate[i] / all) }); return Math.max(0, t - spare * .5);
  }
  const mul = (c, n) => c.map(x => x * n), add = (a, b) => a.map((x, i) => x + b[i]);
  // 空いている良い土地までの道順
  function path(S, p) {
    const dist = {}, from = {}, q = []; V.forEach((x, v) => { if ((S.vs[v] && S.vs[v].p === p) || (!S.vs[v] && x.e.some(e => S.es[e] === p))) { dist[v] = 0; q.push(v) } });
    while (q.length) { const v = q.shift(); if (dist[v] >= 3 || (S.vs[v] && S.vs[v].p !== p)) continue; for (const e of V[v].e) { if (S.es[e] != null) continue; const u = E[e].a === v ? E[e].b : E[e].a; if (u in dist) continue; dist[u] = dist[v] + 1; from[u] = [v, e]; q.push(u) } }
    const v = some(Object.keys(dist).map(Number).filter(v => dist[v] > 0 && G.open(S, v)), v => site(S, p, v) - dist[v] * 3); if (v == null) return null;
    let e, u = v; while (from[u]) { e = from[u][1]; u = from[u][0] } return { v, e, d: dist[v], s: site(S, p, v) };
  }
  function goals(S, p) {
    const out = [], inc = income(S, p), rate = G.rate(S, p), res = S.P[p].res, push = (k, val, cost, first, at) => out.push({ k, cost: first, at, score: val / (wait(S, p, cost, res, inc, rate) + 1.2) });
    const huts = G.count(S, p, 'hut') < LIMIT.hut, roads = LIMIT.road - G.count(S, p, 'road'), cs = G.castleSpots(S, p), near = S.goal - G.points(S, p);
    if (cs.length && G.count(S, p, 'castle') < LIMIT.castle) { const v = some(cs, v => sum(V[v].h.map(h => pips(S.tiles[h].n)))); push('castle', 1.15, COST.castle, COST.castle, v) }
    const hs = huts ? G.hutSpots(S, p) : [];
    if (hs.length) { const v = some(hs, v => site(S, p, v)); push('hut', 1 + site(S, p, v) / 20, COST.hut, COST.hut, v) }
    else if (huts && roads) { const t = path(S, p); if (t && t.d <= roads) push('road', 1 + t.s / 20, add(mul(COST.road, t.d), COST.hut), COST.road, t.e) }
    if (roads && !(S.road && S.road.p === p)) {
      const L = G.longest(S, p), need = Math.max(5, (S.road ? S.road.n : 0) + 1) - L;
      if (need <= Math.min(3, roads)) { const e = some(G.roadSpots(S, p), e => { S.es[e] = p; const n = G.longest(S, p); S.es[e] = null; return n }); if (e != null) { S.es[e] = p; const up = G.longest(S, p) > L; S.es[e] = null; if (up) push('road', 1.9, mul(COST.road, need), COST.road, e) } }
    }
    if (S.deck.length) push('card', near <= 2 ? .75 : .6, COST.card, COST.card);
    const bias = api.bias && api.bias[p]; if (bias) out.forEach(g => g.score *= bias[g.k] || 1);
    return out.sort((a, b) => b.score - a.score);
  }
  function discard(S, p) { const c = goals(S, p)[0], keep = c ? c.cost : [0, 0, 0, 0, 0], left = [...S.P[p].res], out = [0, 0, 0, 0, 0]; for (let n = Math.floor(sum(left) / 2); n--;) { const r = some([0, 1, 2, 3, 4].filter(i => left[i]), i => left[i] - keep[i] * 1.5); left[r]--; out[r]++ } return out }
  // この交換をすると自分の目標に近づくか
  function good(S, p, give, get, other) {
    if (G.shown(S, other) >= S.goal - 2) return false; const g = goals(S, p)[0]; if (!g) return sum(get) > sum(give);
    const inc = income(S, p), rate = G.rate(S, p), res = S.P[p].res, w = r => wait(S, p, g.cost, r, inc, rate); return w(res.map((n, i) => n - give[i] + get[i])) < w(res) - .15 && sum(give) <= sum(get) + 1;
  }
  function dragon(S, p) {
    const at = some(G.dragonSpots(S, p), h => { let s = Math.random() * .5; H[h].v.forEach(v => { const x = S.vs[v]; if (x) s += pips(S.tiles[h].n) * x.l * (x.p === p ? -2.5 : .5 + G.shown(S, x.p) / S.goal) }); return s + (G.victims(S, p, h).length ? 3 : 0) });
    const vic = G.victims(S, p, at); return { t: 'dragon', at, from: vic.length ? some(vic, q => G.shown(S, q) * 3 + sum(S.P[q].res)) : undefined };
  }
  function next(S, p, lv = 2) {
    const me = S.P[p], easy = lv < 2;
    if (S.phase === 'setup') {
      if (S.from == null) { const l = G.hutSpots(S, p, true); return { t: 'hut', at: some(l, v => site(S, p, v) + Math.random() * (easy ? 5 : .5)) } }
      return { t: 'road', at: some(G.roadSpots(S, p), e => { const u = E[e].a === S.from ? E[e].b : E[e].a; return Math.max(0, ...V[u].n.filter(w => w !== S.from && G.open(S, w)).map(w => site(S, p, w))) + Math.random() * .1 }) };
    }
    if (S.phase === 'discard') return { t: 'discard', res: discard(S, p) };
    if (S.phase === 'roll') return { t: 'roll' };
    if (S.phase === 'dragon') return dragon(S, p);
    if (S.offer) {
      if (S.offer.p !== p) return { t: 'answer', yes: can(me, S.offer.get) && good(S, p, S.offer.get, S.offer.give, S.offer.p) };
      const y = S.offer.to.filter(q => S.offer.ans[q] && G.shown(S, q) < S.goal - 2); return { t: 'deal', with: y.length ? some(y, q => -G.shown(S, q) + Math.random()) : undefined };
    }
    if (S.free) { const t = path(S, p), l = G.roadSpots(S, p); return { t: 'road', at: t && l.includes(t.e) ? t.e : some(l, e => { S.es[e] = p; const n = G.longest(S, p); S.es[e] = null; return n + Math.random() * .1 }) } }
    const gs = goals(S, p), g = gs[0], has = k => !S.played && me.cards.some(c => c.k === k && !c.new), lack = g ? g.cost.map((c, i) => Math.max(0, c - me.res[i])) : [0, 0, 0, 0, 0], miss = sum(lack);
    if (has('tamer') && (H[S.dragon].v.some(v => S.vs[v] && S.vs[v].p === p) || me.tamer >= 2 || Math.random() < .5)) return { t: 'play', k: 'tamer' };
    if (has('roads') && G.roadSpots(S, p).length && G.count(S, p, 'road') < 14) return { t: 'play', k: 'roads' };
    if (!g) return { t: 'end' };
    if (!miss) return { t: g.k, at: g.at };
    if (has('gift') && miss <= 2) { const get = [...lack]; while (sum(get) < 2) get[some([0, 1, 2, 3, 4], i => -me.res[i])]++; return { t: 'play', k: 'gift', get } }
    const want = some([0, 1, 2, 3, 4].filter(i => lack[i]), i => lack[i] * 2 - income(S, p)[i]);
    if (has('call') && sum(S.P.map((q, i) => i === p ? 0 : sum(q.res))) / 5 >= 2) return { t: 'play', k: 'call', r: want };
    if (me.miss >= G.MISS) return { t: 'coin', get: want };
    const spare = me.res.map((n, i) => n - g.cost[i]), rate = G.rate(S, p);
    if (S.asks < 1 && miss <= 2 && !(easy && Math.random() < .5)) { const i = some([0, 1, 2, 3, 4].filter(i => spare[i] > 0), i => spare[i]); if (i != null) { const give = [0, 0, 0, 0, 0], get = [0, 0, 0, 0, 0]; give[i] = 1; get[want] = 1; return { t: 'offer', give, get } } }
    const b = some([0, 1, 2, 3, 4].filter(i => spare[i] >= rate[i]), i => spare[i] - rate[i]); if (b != null && (!easy || sum(me.res) > 6)) return { t: 'bank', give: b, get: want };
    const alt = gs.find(x => can(me, x.cost)); if (alt && (sum(me.res) - sum(alt.cost) >= 4 || (alt.k !== 'road' && alt.k !== 'card'))) return { t: alt.k, at: alt.at };
    return { t: 'end' };
  }
  Object.assign(api, { next, site, goals, good, discard }); return api;
})();
if (typeof module !== 'undefined') module.exports = Cpu;
