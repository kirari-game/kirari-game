// ヘソかくせ！ のルールとコンピューター。画面には触らない。
// 席0〜3、マス0〜15。席pの家は p*4 番のマス。雲が家にちょうど止まると雷。
const Game = (() => {
  const COLORS = ['hi', 'ame', 'kaze', 'yuki'], N = 4, CELLS = 16, HAND = 6, ZAP = 2, DICE_ZAP = 3, EXTRA = 2;
  const home = p => p * 4, owner = cell => cell % 4 ? -1 : cell / 4, mod = (a, b) => ((a % b) + b) % b;
  const any = (a, r) => a[Math.floor(r() * a.length)];

  // カード: {id, c:色(にじはnull), k:'1'〜'6' | 'dice' | 'turn' | 'teru' | 'niji'}
  function deck() {
    const d = [], add = (c, k) => d.push({ id: d.length, c, k });
    for (const c of COLORS) { for (let n = 1; n <= 6; n++) { add(c, String(n)); add(c, String(n)) } add(c, 'dice'); add(c, 'dice'); add(c, 'turn'); add(c, 'teru') }
    for (let i = 0; i < 4; i++) add(null, 'niji');
    return d;
  }
  function shuffle(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a }

  function start(r = Math.random, first = Math.floor(r() * N)) {
    const pile = shuffle(deck(), r), hands = [[], [], [], []];
    for (let i = 0; i < HAND; i++) for (const h of hands) h.push(pile.pop());
    hands[first].push(pile.pop()); // 先手は少し有利なので1枚多く持つ(自動対戦で勝率がほぼそろう)
    let t = pile.length - 1; while (!(pile[t].k >= '1' && pile[t].k <= '6')) t--;
    const top = pile.splice(t, 1)[0];
    // 雲は「最初の人の家を2マス過ぎた所」から。
    return { pile, hands, trash: [], top, color: top.c, cloud: mod(home(first) + 2, CELLS), dir: 1, turn: first, first, drew: null, shield: [false, false, false, false], safe: [true, true, true, true], winner: -1, turns: 0 };
  }
  const isNum = c => c.k >= '1' && c.k <= '6';
  const can = (s, c) => c.k === 'niji' || c.c === s.color || c.k === s.top.k;
  const playable = s => s.drew !== null ? s.hands[s.turn].filter(c => c.id === s.drew && can(s, c)) : s.hands[s.turn].filter(c => can(s, c));
  // 同じ数字は色ちがいでもまとめて出せる。雲は合計ぶん進む。
  const mates = (s, c) => isNum(c) ? s.hands[s.turn].filter(x => x.k === c.k && x.id !== c.id) : [];
  const landing = (s, c, n = 1) => isNum(c) ? mod(s.cloud + s.dir * +c.k * n, CELLS) : s.cloud;
  const next = s => mod(s.turn + s.dir, N);

  function take(s, p, n, r) {
    const got = [];
    while (n-- > 0) {
      if (!s.pile.length) { if (!s.trash.length) break; s.pile = shuffle(s.trash, r); s.trash = [] }
      const c = s.pile.pop(); s.hands[p].push(c); got.push(c);
    }
    s.safe[p] = true; return got;
  }
  function move(s, steps, n, ev, r) {
    const path = []; for (let i = 0; i < steps; i++) { s.cloud = mod(s.cloud + s.dir, CELLS); path.push(s.cloud) }
    ev.push({ t: 'move', path });
    const p = owner(s.cloud); if (p < 0) return;
    if (s.shield[p]) { s.shield[p] = false; ev.push({ t: 'block', p }) }
    else ev.push({ t: 'zap', p, cards: take(s, p, n, r) });
  }
  function endTurn(s, ev) { s.drew = null; s.turn = next(s); s.turns++; ev.push({ t: 'turn', p: s.turn }) }

  // act: {t:'play', ids:[出す順のカード], color} (ids[0]は場に出せるカード、最後の色が次の色) | {t:'draw'} | {t:'pass'}。起きたことを順番に返す。
  function act(s, a, r = Math.random) {
    const ev = [], p = s.turn, h = s.hands[p]; if (s.winner >= 0) return ev;
    if (a.t === 'draw') {
      if (s.drew !== null) return ev;
      const [c] = take(s, p, 1, r); ev.push({ t: 'draw', p, cards: c ? [c] : [] });
      if (c && can(s, c)) s.drew = c.id; else endTurn(s, ev);
      return ev;
    }
    if (a.t === 'pass') { if (s.drew !== null) endTurn(s, ev); return ev }
    const ids = Array.isArray(a.ids) ? a.ids : [a.id], f = playable(s).find(x => x.id === ids[0]); if (!f || new Set(ids).size !== ids.length) return ev;
    const m = mates(s, f), cards = [f, ...ids.slice(1).map(i => m.find(x => x.id === i))]; if (cards.includes(undefined)) return ev;
    const c = cards[cards.length - 1]; for (const x of cards) { h.splice(h.indexOf(x), 1); s.trash.push(s.top); s.top = x } s.color = c.c || (COLORS.includes(a.color) ? a.color : COLORS[0]);
    ev.push({ t: 'play', p, card: c, cards, color: s.color });
    if (isNum(c)) move(s, +c.k * cards.length, ZAP, ev, r);
    if (c.k === 'dice') { const n = 1 + Math.floor(r() * 6); ev.push({ t: 'dice', n }); move(s, n, DICE_ZAP, ev, r) }
    if (c.k === 'turn') { s.dir = -s.dir; ev.push({ t: 'reverse', dir: s.dir }) }
    if (c.k === 'teru') { s.shield[p] = true; ev.push({ t: 'shield', p }) }
    if (!h.length) { s.winner = p; ev.push({ t: 'win', p }); return ev }
    if (h.length === 1) { s.safe[p] = false; ev.push({ t: 'last', p }) }
    endTurn(s, ev); return ev;
  }
  // 残り1枚で「ヘソかくせ！」を言い忘れた
  const hide = (s, p) => { s.safe[p] = true };
  const caught = (s, p, r = Math.random) => s.safe[p] || s.hands[p].length !== 1 ? [] : [{ t: 'caught', p, cards: take(s, p, 2, r) }];

  function bestColor(h, r) { const n = COLORS.map(c => h.filter(x => x.c === c).length + r() * .5); return COLORS[n.indexOf(Math.max(...n))] }
  // skill 1=ほんき、0=適当
  function think(s, r = Math.random, skill = 1) {
    const p = s.turn, h = s.hands[p], list = playable(s);
    if (!list.length) return { t: s.drew !== null ? 'pass' : 'draw' };
    const hit = (cell, n) => {
      const q = owner(cell); if (q < 0) return 0; if (q === p) return s.shield[p] ? -1 : -2.2 * n; if (s.shield[q]) return .4;
      return n * (.55 + 2.2 / s.hands[q].length + (q === next(s) ? .1 : 0));
    };
    let best = null, top = -1e9;
    // 1枚だけ、または同じ数字を何枚か。最後に置く色も選ぶ
    const sets = []; for (const c of list) {
      const m = mates(s, c), many = x => h.filter(y => y.c === x.c).length; sets.push([c]);
      for (const l of m) { const o = m.filter(x => x !== l).sort((a, b) => many(a) - many(b)); for (let n = 0; n <= o.length; n++) sets.push([c, ...o.slice(0, n), l]) }
    }
    for (const g of sets) {
      const c = g[g.length - 1], rest = h.filter(x => !g.includes(x)), to = landing(s, c, g.length); let v = 2 + (g.length - 1) * EXTRA;
      if (isNum(c)) v += hit(to, ZAP);
      if (c.k === 'dice') { let e = 0; for (let n = 1; n <= 6; n++) e += hit(mod(s.cloud + s.dir * n, CELLS), DICE_ZAP) / 6; v += e }
      if (c.k === 'niji') v -= rest.length > 2 ? 1.2 : 0;
      if (c.k === 'teru') v += s.shield[p] ? -1 : .7;
      if (c.k === 'turn') v += s.hands[next(s)].length < s.hands[mod(p - s.dir, N)].length ? 1 : 0;
      if (c.c) v += rest.filter(x => x.c === c.c).length * .25;
      if (!rest.length) v += to === home(p) && isNum(c) && !s.shield[p] ? 0 : 50;
      v = v * skill + r() * (1.05 - skill) * 6;
      if (v > top) { top = v; best = g }
    }
    if (top < -1 && skill > .5) return { t: s.drew !== null ? 'pass' : 'draw' };
    return { t: 'play', ids: best.map(c => c.id), color: best[0].k === 'niji' ? bestColor(h.filter(x => x !== best[0]), r) : undefined };
  }
  return { COLORS, CELLS, home, owner, isNum, can, playable, mates, landing, next, start, act, hide, caught, think };
})();
if (typeof module !== 'undefined') module.exports = Game;
