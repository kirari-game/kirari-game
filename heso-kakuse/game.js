// ヘソかくせ！ のルールとコンピューター。画面には触らない。
// 席0〜3、マス0〜15。席pの家は p*4 番のマス。雲が家にちょうど止まると雷。
const Game = (() => {
  const COLORS = ['hi', 'ame', 'kaze', 'yuki'], N = 4, CELLS = 16, HAND = 6, ZAP = 2, DICE_ZAP = 3;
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
  const landing = (s, c) => isNum(c) ? mod(s.cloud + s.dir * +c.k, CELLS) : s.cloud;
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

  // act: {t:'play', id, color} | {t:'draw'} | {t:'pass'}。起きたことを順番に返す。
  function act(s, a, r = Math.random) {
    const ev = [], p = s.turn, h = s.hands[p]; if (s.winner >= 0) return ev;
    if (a.t === 'draw') {
      if (s.drew !== null) return ev;
      const [c] = take(s, p, 1, r); ev.push({ t: 'draw', p, cards: c ? [c] : [] });
      if (c && can(s, c)) s.drew = c.id; else endTurn(s, ev);
      return ev;
    }
    if (a.t === 'pass') { if (s.drew !== null) endTurn(s, ev); return ev }
    const c = playable(s).find(x => x.id === a.id); if (!c) return ev;
    h.splice(h.indexOf(c), 1); s.trash.push(s.top); s.top = c; s.color = c.c || (COLORS.includes(a.color) ? a.color : COLORS[0]);
    ev.push({ t: 'play', p, card: c, color: s.color });
    if (isNum(c)) move(s, +c.k, ZAP, ev, r);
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
    for (const c of list) {
      const rest = h.filter(x => x !== c); let v = 2;
      if (isNum(c)) v += hit(landing(s, c), ZAP);
      if (c.k === 'dice') { let e = 0; for (let n = 1; n <= 6; n++) e += hit(mod(s.cloud + s.dir * n, CELLS), DICE_ZAP) / 6; v += e }
      if (c.k === 'niji') v -= rest.length > 2 ? 1.2 : 0;
      if (c.k === 'teru') v += s.shield[p] ? -1 : .7;
      if (c.k === 'turn') v += s.hands[next(s)].length < s.hands[mod(p - s.dir, N)].length ? 1 : 0;
      if (c.c) v += rest.filter(x => x.c === c.c).length * .25;
      if (!rest.length) v += landing(s, c) === home(p) && isNum(c) && !s.shield[p] ? 0 : 50;
      v = v * skill + r() * (1.05 - skill) * 6;
      if (v > top) { top = v; best = c }
    }
    if (top < -1 && skill > .5) return { t: s.drew !== null ? 'pass' : 'draw' };
    return { t: 'play', id: best.id, color: best.k === 'niji' ? bestColor(h.filter(x => x !== best), r) : undefined };
  }
  return { COLORS, CELLS, home, owner, isNum, can, playable, landing, next, start, act, hide, caught, think };
})();
if (typeof module !== 'undefined') module.exports = Game;
