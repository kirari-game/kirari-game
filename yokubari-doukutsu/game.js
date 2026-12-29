// よくばり洞くつ隊: ルール本体(画面なし)。状態 g はただのJSONなので、オンライン対戦ではそのまま送れる。
// 1回の探検 = flip()でタイルを1枚めくる → 中にいる全員が「進む/帰る」を同時に選ぶ → resolve() のくり返し。
const Game = (() => {
  const ROUNDS = 5, CROWN = 10, GEMS = [1, 2, 3, 4, 5, 5, 7, 7, 9, 11, 11, 13, 14, 15, 17];
  const MON = ['slime', 'bat', 'ghost', 'mimic', 'dragon'];
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a };
  const fill = (n, v) => Array(n).fill(v);

  function create(n) {
    return { n, round: 0, chest: fill(n, 0), crowns: fill(n, 0), mons: Object.fromEntries(MON.map(m => [m, 3])), crownStock: 0, bag: [], inside: [], deck: [], path: [], over: false, live: false };
  }
  function startRound(g) {
    g.round++; g.crownStock++; g.path = []; g.bag = fill(g.n, 0); g.inside = fill(g.n, true); g.live = true;
    g.deck = shuffle([...GEMS.map(v => ({ t: 'gem', v })), ...MON.flatMap(k => fill(g.mons[k], 0).map(() => ({ t: 'mon', k }))), ...fill(g.crownStock, 0).map(() => ({ t: 'crown' }))]);
  }
  const count = g => g.inside.filter(Boolean).length;
  // 次の1枚で全滅する確率(見えている情報だけで計算できる)
  function risk(g) {
    const seen = new Set(g.path.filter(c => c.t === 'mon').map(c => c.k)); let bad = 0; seen.forEach(k => bad += g.mons[k] - 1);
    return g.deck.length ? bad / g.deck.length : 0;
  }
  const leftover = g => g.path.reduce((s, c) => s + (c.t === 'gem' ? c.left : 0), 0);
  const crownsOut = g => g.path.filter(c => c.t === 'crown' && !c.taken).length;

  function end(g) { g.live = false; if (g.round >= ROUNDS) g.over = true }
  function flip(g) {
    const c = { ...g.deck.pop() }, m = count(g);
    if (c.t === 'gem') { c.each = Math.floor(c.v / m); c.left = c.v % m; g.inside.forEach((x, i) => { if (x) g.bag[i] += c.each }) }
    if (c.t === 'crown') g.crownStock--;
    if (c.t === 'mon' && g.path.some(p => p.k === c.k)) {
      c.bust = true; c.lost = g.bag.slice(); g.mons[c.k]--; g.bag = fill(g.n, 0); c.who = g.inside.slice(); g.inside = fill(g.n, false);
    }
    g.path.push(c); if (c.bust) end(g);
    return c;
  }
  // go[i] = true なら進む。帰る人は、道に残った宝石を山分けして、袋の中身ごと宝箱へ。
  function resolve(g, go) {
    const out = [...Array(g.n).keys()].filter(i => g.inside[i] && !go[i]), r = { out, share: 0, crowns: 0, got: {} };
    if (out.length) {
      const sum = leftover(g); r.share = Math.floor(sum / out.length); let rest = sum % out.length;
      for (let i = g.path.length - 1; i >= 0; i--) { const c = g.path[i]; if (c.t === 'gem') { const k = Math.min(c.v, rest); c.left = k; rest -= k } }
      if (out.length === 1) for (const c of g.path) if (c.t === 'crown' && !c.taken) { c.taken = true; r.crowns++ }
      for (const i of out) { r.got[i] = g.bag[i] + r.share + r.crowns * CROWN; g.chest[i] += r.got[i]; g.crowns[i] += r.crowns; g.bag[i] = 0; g.inside[i] = false }
      if (!count(g)) end(g);
    }
    return r;
  }

  // コンピューター。探検ごとに「作戦」を1つ決めて、見えている情報だけで動く。ほかの人の選択は見ない。
  // 作戦の混ぜ方は進化シミュレーション(rep.js)で「これだけやれば勝てる」がなくなった配合をもとにした。
  // step: k枚めくれたら帰る / loot: 残り物と王冠がxたまったら帰る / bag: 袋がbになったら帰る
  const PLANS = {
    normal: ['step4', 'step5', 'step6', 'step7', 'step8', 'loot4', 'loot7', 'loot11', 'bag10', 'bag20'],
    chicken: ['step4', 'step4', 'step5', 'step6', 'loot4', 'loot7', 'bag10'],
    greedy: ['step7', 'step8', 'step10', 'step10', 'loot11', 'bag13', 'bag20'],
    sneaky: ['loot4', 'loot7', 'loot7', 'loot11', 'loot11', 'step6']
  };
  const makePlan = mind => { const p = PLANS[mind]; return p[Math.floor(Math.random() * p.length)] };
  function decide(g, i, plan) {
    const x = +plan.match(/\d+/)[0], loot = leftover(g) + CROWN * crownsOut(g);
    if (risk(g) === 0 && loot < 4) return true;
    if (plan.startsWith('step')) return g.path.length < x;
    if (plan.startsWith('bag')) return g.bag[i] < x;
    return (risk(g) === 0 && g.path.length < 3) || (loot < x && g.bag[i] < 16);
  }
  function ranking(g) { return [...Array(g.n).keys()].sort((a, b) => g.chest[b] - g.chest[a] || g.crowns[b] - g.crowns[a]) }
  const winners = g => { const [t] = ranking(g); return ranking(g).filter(i => g.chest[i] === g.chest[t] && g.crowns[i] === g.crowns[t]) };
  return { ROUNDS, CROWN, MON, PLANS, makePlan, create, startRound, flip, resolve, decide, risk, count, leftover, crownsOut, ranking, winners };
})();
if (typeof module !== 'undefined') module.exports = Game;
