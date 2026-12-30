// ころころ開拓島: ルール(画面なし)。状態 S は素の JSON、操作は apply(S, 席, 操作) だけ。
// 画面・CPU・将来のオンライン対戦がみんな同じ入口を使う。
const Game = (() => {
  const RES = ['木', '石', '綿', '果実', '水晶'];
  const COST = { road: [1, 1, 0, 0, 0], hut: [1, 1, 1, 1, 0], castle: [0, 0, 0, 2, 3], card: [0, 0, 1, 1, 1] };
  const LIMIT = { road: 15, hut: 5, castle: 4 }, MISS = 4, START = { 3: { 7: [8, 4, 0], 10: [9, 4, 0] }, 4: { 7: [14, 8, 4, 0], 10: [18, 10, 5, 0] } }; // はずれコイン4枚で好きな素材1つ。START=手番順の始めの枚数(先の番ほど不利なぶんを自動対戦で合わせた)
  // 出目の袋: 36回分の合計の枚数。素材の出る数字は36回に3〜5回にそろえ、2と12は土地に使わず大当たりにする
  const BAG = { 2: 1, 3: 3, 4: 3, 5: 4, 6: 5, 7: 4, 8: 5, 9: 4, 10: 3, 11: 3, 12: 1 }, LUCKY = 4; // 大当たりは全員にはずれコイン4枚(=好きな素材1つ)
  const DECK = { tamer: 14, star: 5, roads: 2, gift: 2, call: 2 };

  // ---- 盤面の形 (六角19枚・角54・辺72) ----
  const H = [], V = [], E = [], R3 = Math.sqrt(3);
  {
    const vk = {}, ek = {};
    for (let r = -2; r <= 2; r++) for (let q = -2; q <= 2; q++) if (Math.abs(q + r) <= 2) {
      const h = { x: R3 * (q + r / 2), y: 1.5 * r, v: [], e: [] }, i = H.length;
      for (let k = 0; k < 6; k++) {
        const a = Math.PI / 180 * (60 * k - 90), x = h.x + Math.cos(a), y = h.y + Math.sin(a), key = Math.round(x * 50) + ',' + Math.round(y * 50);
        if (!(key in vk)) { vk[key] = V.length; V.push({ x, y, h: [], n: [], e: [] }) }
        h.v.push(vk[key]); V[vk[key]].h.push(i);
      }
      for (let k = 0; k < 6; k++) {
        const a = h.v[k], b = h.v[(k + 1) % 6], key = Math.min(a, b) + '-' + Math.max(a, b);
        if (!(key in ek)) { const e = ek[key] = E.length; E.push({ a, b, h: [], x: (V[a].x + V[b].x) / 2, y: (V[a].y + V[b].y) / 2 }); V[a].n.push(b); V[b].n.push(a); V[a].e.push(e); V[b].e.push(e) }
        E[ek[key]].h.push(i); h.e.push(ek[key]);
      }
      H.push(h);
    }
  }
  const NEAR = H.map(h => H.map((g, j) => j).filter(j => { const d = Math.hypot(H[j].x - h.x, H[j].y - h.y); return d > .1 && d < 1.8 }));
  const COAST = E.map((e, i) => i).filter(i => E[i].h.length === 1).sort((a, b) => Math.atan2(E[a].y, E[a].x) - Math.atan2(E[b].y, E[b].x));

  const pips = n => n ? BAG[n] : 0, sum = a => a.reduce((x, y) => x + y, 0), rnd = n => Math.floor(Math.random() * n);
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1);[a[i], a[j]] = [a[j], a[i]] } return a };
  const can = (P, c) => c.every((n, i) => P.res[i] >= n), pay = (P, c) => c.forEach((n, i) => P.res[i] -= n), gain = (P, c) => c.forEach((n, i) => P.res[i] += n);

  // 袋の中身を作る。同じ数字がかたまらないよう、36回の中へ散らしてから並べる(後ろから引く)
  const fillBag = () => Object.entries(BAG).flatMap(([n, c]) => { const s = Math.random(); return Array.from({ length: c }, (_, i) => [((i + s + (Math.random() - .5) * .9) / c + 1) % 1, +n]) }).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  function throwDice(S) { if (!S.bag || !S.bag.length) S.bag = fillBag(); const n = S.bag.pop(), a = Math.max(1, n - 6) + rnd(Math.min(6, n - 1) - Math.max(1, n - 6) + 1); return [a, n - a] }
  // 前の版のセーブの2と12の土地を、今の数字に置きかえる
  const upgrade = S => { S.tiles.forEach(t => { if (t.n === 2) t.n = 3; if (t.n === 12) t.n = 11 }); return S };

  function makeBoard() {
    for (; ;) {
      const t = shuffle([0, 0, 0, 0, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 5]), nums = shuffle([3, 3, 4, 4, 5, 5, 5, 6, 6, 8, 8, 9, 9, 9, 10, 10, 11, 11]);
      const tiles = t.map(t => ({ t, n: t === 5 ? 0 : nums.pop() }));
      // 6と8、同じ数字、同じ地形3枚のかたまりを避け、どの素材も出やすさをそろえる
      const bad = tiles.some((a, i) => NEAR[i].some(j => (pips(a.n) === 5 && pips(tiles[j].n) === 5) || (a.n && a.n === tiles[j].n)) || NEAR[i].filter(j => tiles[j].t === a.t).length > 1);
      const by = [0, 0, 0, 0, 0]; tiles.forEach(a => a.t < 5 && (by[a.t] += pips(a.n)));
      const top = V.some(v => sum(v.h.map(i => pips(tiles[i].n))) > 12);
      if (!bad && !top && Math.min(...by) >= 10 && Math.max(...by) <= 17) return tiles;
    }
  }
  function create({ names, goal = 10 }) {
    const n = names.length, tiles = makeBoard(), first = rnd(n), order = Array.from({ length: n }, (_, i) => (first + i) % n);
    const kinds = shuffle([0, 1, 2, 3, 4, 5, 5, 5, 5]), off = rnd(30); let at = 0;
    const ports = [3, 3, 4, 3, 3, 4, 3, 3, 4].map((g, i) => { const e = COAST[(off + at) % 30]; at += g; return { e, t: kinds[i] } });
    const S = {
      n, goal, tiles, ports, dragon: tiles.findIndex(t => t.t === 5), vs: V.map(() => null), es: E.map(() => null), order,
      P: names.map(name => ({ name, res: [0, 0, 0, 0, 0], cards: [], tamer: 0, miss: 0 })), deck: shuffle(Object.entries(DECK).flatMap(([k, c]) => Array(c).fill(k))),
      phase: 'setup', draft: [...order, ...[...order].reverse()], step: 0, from: null, turn: 0, round: 1, dice: null, bag: fillBag(), played: false, free: 0, wait: [], offer: null, asks: 0,
      road: null, army: null, final: false, extra: 0, winner: null
    };
    // 後の人ほど始めの場所選びが有利なので、先の人ほどはずれコインを多く持って始める
    order.forEach((p, i) => S.P[p].miss = START[n][goal <= 7 ? 7 : 10][i]);
    return S;
  }
  const cur = S => S.phase === 'setup' ? S.draft[S.step] : S.order[S.turn];
  // いま操作を待っている席
  const waiting = S => S.phase === 'over' ? [] : S.phase === 'discard' ? S.wait : S.offer && S.offer.to.some(p => S.offer.ans[p] == null) ? S.offer.to.filter(p => S.offer.ans[p] == null) : [cur(S)];

  const count = (S, p, k) => k === 'road' ? S.es.filter(x => x === p).length : S.vs.filter(x => x && x.p === p && x.l === (k === 'hut' ? 1 : 2)).length;
  const open = (S, v) => !S.vs[v] && V[v].n.every(u => !S.vs[u]);
  function hutSpots(S, p, setup) { return V.map((_, i) => i).filter(v => open(S, v) && (setup || V[v].e.some(e => S.es[e] === p))) }
  function edgeOk(S, p, e) {
    if (S.es[e] != null) return false;
    return [E[e].a, E[e].b].some(v => S.vs[v] ? S.vs[v].p === p : V[v].e.some(f => S.es[f] === p));
  }
  function roadSpots(S, p) { return S.phase === 'setup' ? V[S.from].e.filter(e => S.es[e] == null) : E.map((_, i) => i).filter(e => edgeOk(S, p, e)) }
  const castleSpots = (S, p) => V.map((_, i) => i).filter(v => S.vs[v] && S.vs[v].p === p && S.vs[v].l === 1);
  const shown = (S, p) => S.vs.reduce((a, x) => a + (x && x.p === p ? x.l : 0), 0) + (S.road && S.road.p === p ? 2 : 0) + (S.army && S.army.p === p ? 2 : 0);
  const points = (S, p) => shown(S, p) + S.P[p].cards.filter(c => c.k === 'star').length;
  const rate = (S, p) => { const r = [4, 4, 4, 4, 4]; for (const o of S.ports) if ([E[o.e].a, E[o.e].b].some(v => S.vs[v] && S.vs[v].p === p)) if (o.t === 5) r.forEach((x, i) => r[i] = Math.min(x, 3)); else r[o.t] = 2; return r };
  function longest(S, p) {
    const used = new Set(); let best = 0;
    const go = (v, len) => { if (len > best) best = len; if (len && S.vs[v] && S.vs[v].p !== p) return; for (const e of V[v].e) if (S.es[e] === p && !used.has(e)) { used.add(e); go(E[e].a === v ? E[e].b : E[e].a, len + 1); used.delete(e) } };
    V.forEach((x, v) => x.e.some(e => S.es[e] === p) && go(v, 0)); return best;
  }
  // 竜を置ける土地と、そこで素材をとれる相手。2点以下の人の土地には置けない
  const safe = (S, p) => shown(S, p) <= 2;
  function dragonSpots(S, p) { const ok = H.map((_, i) => i).filter(i => i !== S.dragon && !H[i].v.some(v => S.vs[v] && S.vs[v].p !== p && safe(S, S.vs[v].p))); return ok.length ? ok : H.map((_, i) => i).filter(i => i !== S.dragon) }
  const victims = (S, p, h) => [...new Set(H[h].v.map(v => S.vs[v]).filter(x => x && x.p !== p && !safe(S, x.p) && sum(S.P[x.p].res)).map(x => x.p))];

  function titles(S, ev) {
    const L = S.P.map((_, p) => longest(S, p)), m = Math.max(...L), old = S.road && S.road.p;
    if (m < 5) S.road = null; else if (S.road && L[S.road.p] === m) S.road.n = m; else { const w = L.map((x, i) => i).filter(i => L[i] === m); S.road = w.length === 1 ? { p: w[0], n: m } : null }
    if (S.road && S.road.p !== old) ev.push({ e: 'title', k: 'road', p: S.road.p, n: m });
    S.P.forEach((q, p) => { if (q.tamer >= 3 && q.tamer > (S.army ? S.army.n : 2) || (S.army && S.army.p === p)) { if (!S.army || S.army.p !== p) ev.push({ e: 'title', k: 'army', p }); S.army = { p, n: q.tamer } } });
    if (!S.final && S.phase !== 'setup') { const w = S.P.findIndex((_, p) => points(S, p) >= S.goal); if (w >= 0) { S.final = true; ev.push({ e: 'final', p: w }) } }
  }
  function endTurn(S, ev) {
    S.offer = null; S.asks = 0; S.played = false; S.free = 0; S.P[cur(S)].cards.forEach(c => c.new = false);
    if (++S.turn === S.n) {
      S.turn = 0; S.round++;
      if (S.final) { // 全員の手番の回数がそろってから決着。同点ならもう1周
        const T = S.P.map((_, p) => points(S, p)), m = Math.max(...T), key = i => sum(S.P[i].res) * 100 + S.P[i].miss;
        let w = T.map((x, i) => i).filter(i => T[i] === m); if (S.extra >= 2) w = [w.reduce((a, b) => key(b) > key(a) ? b : a)]; // 延長は2周まで。次は手札の多さで決める
        if (w.length === 1) { S.winner = w[0]; S.phase = 'over'; ev.push({ e: 'over', p: w[0] }); return }
        S.extra++; ev.push({ e: 'tie' });
      }
    }
    S.phase = 'roll'; S.dice = null; ev.push({ e: 'turn', p: cur(S) });
  }
  const isList = (a, n = 5) => Array.isArray(a) && a.length === n && a.every(x => Number.isInteger(x) && x >= 0);

  // 操作が正しければ S を進めて出来事の一覧を返す。だめなら null(S は変わらない)
  function apply(S, p, a) {
    if (!waiting(S).includes(p)) return null;
    const ev = [], me = S.P[p], main = S.phase === 'main' && !S.offer;
    const spots = (list, i) => list.includes(i);
    switch (a.t) {
      case 'hut': {
        if (S.phase === 'setup') {
          if (S.from != null || !spots(hutSpots(S, p, true), a.at)) return null;
          S.vs[a.at] = { p, l: 1 }; S.from = a.at; ev.push({ e: 'build', k: 'hut', p, at: a.at });
          if (S.step >= S.n) { const got = []; V[a.at].h.forEach(h => { const t = S.tiles[h].t; if (t < 5) { me.res[t]++; got.push({ p, h, t, n: 1 }) } }); ev.push({ e: 'gain', got }) }
          return ev;
        }
        if (!main || S.free || !can(me, COST.hut) || count(S, p, 'hut') >= LIMIT.hut || !spots(hutSpots(S, p), a.at)) return null;
        pay(me, COST.hut); S.vs[a.at] = { p, l: 1 }; ev.push({ e: 'build', k: 'hut', p, at: a.at }); break;
      }
      case 'road': {
        if (S.phase === 'setup') {
          if (S.from == null || !spots(roadSpots(S, p), a.at)) return null;
          S.es[a.at] = p; S.from = null; ev.push({ e: 'build', k: 'road', p, at: a.at });
          if (++S.step === S.draft.length) { S.phase = 'roll'; S.turn = 0; ev.push({ e: 'start' }, { e: 'turn', p: cur(S) }) }
          return ev;
        }
        if (!main || count(S, p, 'road') >= LIMIT.road || !edgeOk(S, p, a.at)) return null;
        if (S.free) S.free--; else { if (!can(me, COST.road)) return null; pay(me, COST.road) }
        S.es[a.at] = p; ev.push({ e: 'build', k: 'road', p, at: a.at }); if (S.free && (count(S, p, 'road') >= LIMIT.road || !roadSpots(S, p).length)) S.free = 0; break;
      }
      case 'castle': {
        if (!main || S.free || !can(me, COST.castle) || count(S, p, 'castle') >= LIMIT.castle || !spots(castleSpots(S, p), a.at)) return null;
        pay(me, COST.castle); S.vs[a.at].l = 2; ev.push({ e: 'build', k: 'castle', p, at: a.at }); break;
      }
      case 'card': {
        if (!main || S.free || !S.deck.length || !can(me, COST.card)) return null;
        pay(me, COST.card); const k = S.deck.pop(); me.cards.push({ k, new: true }); ev.push({ e: 'card', p, k }); break;
      }
      case 'play': {
        const i = me.cards.findIndex(c => c.k === a.k && !c.new);
        if (!main || S.free || S.played || i < 0 || a.k === 'star') return null;
        if (a.k === 'gift' && !(isList(a.get) && sum(a.get) === 2)) return null;
        if (a.k === 'call' && !(a.r >= 0 && a.r < 5)) return null;
        if (a.k === 'roads' && (count(S, p, 'road') >= LIMIT.road || !roadSpots(S, p).length)) return null;
        me.cards.splice(i, 1); S.played = true; ev.push({ e: 'play', p, k: a.k, r: a.r, get: a.get });
        if (a.k === 'tamer') { me.tamer++; S.phase = 'dragon' }
        if (a.k === 'roads') S.free = 2;
        if (a.k === 'gift') gain(me, a.get);
        if (a.k === 'call') { let n = 0; S.P.forEach((q, i) => { if (i !== p) { n += q.res[a.r]; q.res[a.r] = 0 } }); me.res[a.r] += n; ev.push({ e: 'called', p, r: a.r, n }) }
        break;
      }
      case 'roll': {
        if (S.phase !== 'roll') return null;
        S.dice = throwDice(S); const n = sum(S.dice), got = []; ev.push({ e: 'roll', p, d: [...S.dice], n });
        if (n === 7) { S.wait = S.P.map((_, i) => i).filter(i => sum(S.P[i].res) > 7); S.phase = S.wait.length ? 'discard' : 'dragon'; ev.push({ e: 'seven', wait: [...S.wait] }); return ev }
        if (n === 2 || n === 12) { S.P.forEach(q => q.miss += LUCKY); S.phase = 'main'; ev.push({ e: 'lucky' }); return ev }
        S.tiles.forEach((t, h) => { if (t.n === n && h !== S.dragon) H[h].v.forEach(v => { const x = S.vs[v]; if (x) { S.P[x.p].res[t.t] += x.l; got.push({ p: x.p, h, t: t.t, n: x.l }) } }) });
        const miss = S.P.map((_, i) => i).filter(i => !got.some(g => g.p === i)); miss.forEach(i => S.P[i].miss++);
        S.phase = 'main'; ev.push({ e: 'gain', got, miss }); return ev;
      }
      case 'discard': {
        if (S.phase !== 'discard' || !isList(a.res) || sum(a.res) !== Math.floor(sum(me.res) / 2) || !can(me, a.res)) return null;
        pay(me, a.res); S.wait = S.wait.filter(x => x !== p); ev.push({ e: 'lost', p, res: a.res }); if (!S.wait.length) S.phase = 'dragon'; return ev;
      }
      case 'dragon': {
        if (S.phase !== 'dragon' || !dragonSpots(S, p).includes(a.at)) return null; const vic = victims(S, p, a.at);
        if (vic.length ? !vic.includes(a.from) : a.from != null) return null;
        S.dragon = a.at; ev.push({ e: 'dragon', p, at: a.at });
        if (a.from != null) { const q = S.P[a.from], bag = q.res.flatMap((n, r) => Array(n).fill(r)), r = bag[rnd(bag.length)]; q.res[r]--; me.res[r]++; ev.push({ e: 'steal', p, from: a.from, r }) }
        S.phase = 'main'; break;
      }
      case 'bank': {
        if (!main || S.free || a.give === a.get || !(a.get >= 0 && a.get < 5) || !(a.give >= 0 && a.give < 5)) return null; const n = rate(S, p)[a.give]; if (me.res[a.give] < n) return null;
        me.res[a.give] -= n; me.res[a.get]++; ev.push({ e: 'bank', p, give: a.give, n, get: a.get }); break;
      }
      case 'coin': {
        if (!main || S.free || me.miss < MISS || !(a.get >= 0 && a.get < 5)) return null; me.miss -= MISS; me.res[a.get]++; ev.push({ e: 'coin', p, get: a.get }); break;
      }
      case 'offer': {
        if (!main || S.free || S.asks >= 3 || !isList(a.give) || !isList(a.get) || !sum(a.give) || !sum(a.get) || a.give.some((n, i) => n && a.get[i]) || !can(me, a.give)) return null;
        S.asks++; S.offer = { p, give: a.give, get: a.get, to: S.P.map((_, i) => i).filter(i => i !== p), ans: {} }; ev.push({ e: 'offer', p, give: a.give, get: a.get }); return ev;
      }
      case 'answer': {
        const o = S.offer; if (!o || !o.to.includes(p) || o.ans[p] != null || p === o.p) return null; const yes = !!a.yes && can(me, o.get);
        o.ans[p] = yes; ev.push({ e: 'answer', p, yes }); return ev;
      }
      case 'deal': {
        const o = S.offer; if (!o || o.p !== p) return null; if (a.with == null) { S.offer = null; ev.push({ e: 'nodeal' }); return ev }
        const q = S.P[a.with]; if (!o.ans[a.with] || !can(q, o.get) || !can(me, o.give)) return null;
        pay(me, o.give); gain(me, o.get); pay(q, o.get); gain(q, o.give); S.offer = null; ev.push({ e: 'deal', p, with: a.with, give: o.give, get: o.get }); return ev;
      }
      case 'end': if (!main) return null; endTurn(S, ev); return ev;
      default: return null;
    }
    titles(S, ev); return ev;
  }
  return { RES, COST, LIMIT, MISS, BAG, LUCKY, upgrade, H, V, E, pips, sum, can, create, apply, waiting, cur, count, hutSpots, roadSpots, castleSpots, shown, points, rate, longest, dragonSpots, victims, edgeOk, open };
})();
if (typeof module !== 'undefined') module.exports = Game;
