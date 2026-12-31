// がけっぷちヤギ登山 ルール本体。画面とは独立。状態Sに操作を渡すと「起きたこと」の配列を返す。だめな操作は空の配列。
// サイコロ4個を2個ずつに分け、合計した番号のがけをヤギが登る。1回の番に動けるヤギは3匹まで。
const Game = (() => {
  const LEN = [0, 0, 3, 5, 7, 9, 11, 13, 11, 9, 7, 5, 3], GOAL = 3; // がけの高さ(歩数)。出にくい番号ほど低い
  const COLS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  const SPLIT = [[0, 1, 2, 3], [0, 2, 1, 3], [0, 3, 1, 2]];
  const ALL = []; for (let a = 1; a < 7; a++) for (let b = 1; b < 7; b++) for (let c = 1; c < 7; c++) for (let d = 1; d < 7; d++) ALL.push([a, b, c, d]);
  // その番号が、4個のうち2個の合計で作れる確率
  const RATE = COLS.reduce((o, c) => { o[c] = ALL.filter(d => SPLIT.some(s => d[s[0]] + d[s[1]] === c || d[s[2]] + d[s[3]] === c)).length / 1296; return o }, {});
  const HEAD = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 2, 4, 6] }; // 番があとの人のヤギは、はじめから7のがけを少し登っている
  const create = (ppl, first = 0) => ({ p: ppl.map((x, i) => ({ ...x, at: Array(13).fill(0).map((_, c) => c === 7 ? HEAD[ppl.length][(i - first + ppl.length) % ppl.length] : 0), carrot: 0, falls: 0 })), own: Array(13).fill(-1), first, turn: first, count: 0, round: 1, run: {}, rolls: 0, phase: 'roll', dice: [], opts: [], last: -1, win: null });
  const flags = (S, q) => S.own.filter(o => o === q).length;
  const pos = (S, c) => S.run[c] ?? S.p[S.turn].at[c];
  const open = (S, c, run = S.run) => S.own[c] < 0 && (run[c] ?? S.p[S.turn].at[c]) < LEN[c];
  // 1歩上がる。ほかの人のヤギがいる足場は飛びこえる
  function step(S, c, from) { let h = from + 1; while (h < LEN[c] && S.p.some((p, q) => q !== S.turn && p.at[c] === h)) h++; return Math.min(h, LEN[c]) }
  // cs の順に登れるだけ登る → [[がけ, 前, 後]…]
  function walk(S, cs) {
    const run = { ...S.run }, mv = []; for (const c of cs) { if (!open(S, c, run) || !(c in run) && Object.keys(run).length >= 3) continue; const f = run[c] ?? S.p[S.turn].at[c], t = step(S, c, f); run[c] = t; mv.push([c, f, t]) } return mv;
  }
  // 出目からできる登り方。i=使うサイコロの番号
  function options(S, d) {
    const out = [], seen = new Set(), add = (cs, i) => { const mv = walk(S, cs); if (!mv.length) return; const k = mv.map(m => m[0]).sort().join(); if (seen.has(k)) return; seen.add(k); out.push({ mv, i, cs: mv.map(m => m[0]) }) };
    for (const s of SPLIT) { const a = d[s[0]] + d[s[1]], b = d[s[2]] + d[s[3]], r = [s[2], s[3], s[0], s[1]]; add([a, b], s); if (a !== b) { const m = walk(S, [a, b]); if (m.length < 2) add([b, a], r) } }
    return out;
  }
  // いま振ったら、どれも登れない確率
  const memo = new Map();
  function risk(S, run = S.run) {
    const full = Object.keys(run).length >= 3; let m = 0; for (const c of COLS) if (open(S, c, run) && (!full || c in run)) m |= 1 << c;
    if (!memo.has(m)) { let n = 0; for (const d of ALL) { let ok = false; for (let i = 0; i < 4 && !ok; i++) for (let j = i + 1; j < 4; j++) if (m >> (d[i] + d[j]) & 1) { ok = true; break } if (!ok) n++ } memo.set(m, n / 1296) } return memo.get(m);
  }
  const topped = S => Object.keys(S.run).filter(c => S.run[c] >= LEN[c]).length;
  function next(S, ev) {
    S.run = {}; S.rolls = 0; S.dice = []; S.opts = []; S.phase = 'roll'; S.count++;
    if (S.count % S.p.length === 0) { if (S.last >= 0) return finish(S, ev); S.round++ }
    S.turn = (S.turn + 1) % S.p.length; ev.push({ t: 'turn', q: S.turn }); return ev;
  }
  const height = (S, q) => S.p[q].at.reduce((a, h, c) => a + (S.own[c] === q ? LEN[c] : S.own[c] < 0 ? h : 0), 0);
  function finish(S, ev) { const f = S.p.map((_, q) => flags(S, q) * 1000 + (q === S.last ? 500 : 0) + height(S, q)), m = Math.max(...f); S.win = f.map((v, q) => v === m ? q : -1).filter(q => q >= 0); S.phase = 'over'; ev.push({ t: 'over' }); return ev }
  const stuck = S => Object.keys(S.run).length > 0 && risk(S) === 1; // 3匹とも頂上。もう登れないので、休むしかない
  function act(S, a, rnd = Math.random) {
    const p = S.p[S.turn], q = S.turn;
    if (a.t === 'roll' && S.phase === 'roll' && !stuck(S)) {
      S.dice = Array.from({ length: 4 }, () => 1 + Math.floor(rnd() * 6)); S.rolls++; S.opts = options(S, S.dice); const ev = [{ t: 'roll', dice: [...S.dice], q }];
      if (S.opts.length) { S.phase = 'pick'; return ev }
      if (p.carrot) { p.carrot = 0; ev.push({ t: 'saved', q }); return ev }
      ev.push({ t: 'fall', q, run: S.run }); p.falls++; return next(S, ev);
    }
    if (a.t === 'pick' && S.phase === 'pick' && S.opts[a.i]) { const o = S.opts[a.i]; o.mv.forEach(([c, , t]) => S.run[c] = t); S.phase = 'roll'; S.opts = []; return [{ t: 'move', q, mv: o.mv, i: o.i }] }
    if (a.t === 'stop' && S.phase === 'roll' && Object.keys(S.run).length) {
      const won = [], ev = [{ t: 'camp', q, run: S.run, won }]; for (const c of Object.keys(S.run).map(Number)) { p.at[c] = S.run[c]; if (p.at[c] >= LEN[c]) { S.own[c] = q; won.push(c); S.p.forEach((o, k) => { if (k !== q) o.at[c] = 0 }) } }
      p.carrot = 1; // 休んだヤギは、草むらでニンジンを1本ひろう
      if (S.last < 0 && flags(S, q) >= GOAL) { S.last = q; ev.push({ t: 'last', q }) }
      return next(S, ev);
    }
    return [];
  }
  // ---- コンピューター ---- (画面に見えていることだけで決める)
  // 勝ち負け: だれかが旗を3本立てたら、その周の最後の人まで。旗が多い人、同じなら先に3本立てた人の勝ち
  // o.k=大胆さ  o.stop(S)=作戦の差しかえ(自動対戦用)  o.w=番号ごとの好み
  const mine = S => COLS.reduce((a, c) => a + (S.own[c] === S.turn ? LEN[c] : S.own[c] < 0 ? pos(S, c) : 0), 0);
  const worth = (S, c, f, t) => { const L = LEN[c]; return (t - f) / L * (1 + .5 * t / L) + (t >= L ? .35 : 0) };
  function think(S, rnd = Math.random, o = {}) {
    const q = S.turn, p = S.p[q], w = o.w || (() => 1);
    if (S.phase === 'pick') {
      let best = 0, bv = -9; S.opts.forEach((x, i) => { const run = { ...S.run }; let v = 0; x.mv.forEach(([c, f, t]) => { v += worth(S, c, f, t) * w(c); run[c] = t }); v -= risk(S, run) * .9; v -= (Object.keys(run).length - Object.keys(S.run).length) * .35; v += rnd() * (o.noise ?? .06); if (v > bv) { bv = v; best = i } }); return { t: 'pick', i: best };
    }
    const ks = Object.keys(S.run); if (!ks.length) return { t: 'roll' };
    if (o.stop) return { t: o.stop(S) ? 'stop' : 'roll' };
    if (flags(S, q) + topped(S) >= GOAL) { if (S.last < 0) return { t: 'stop' }; const me = (flags(S, q) + topped(S)) * 1000 + mine(S), top = Math.max(...S.p.map((_, i) => i === q ? 0 : flags(S, i) * 1000 + (i === S.last ? 500 : 0) + height(S, i))); if (me > top) return { t: 'stop' } }
    else if (S.last >= 0) return { t: 'roll' }; // この番で追いつかないと負け
    if (risk(S) === 1) return { t: 'stop' };
    if (p.carrot) return { t: 'roll' }; // 1回は落ちないので進む
    const cs = ks.map(Number), near = S.p.some((_, i) => i !== q && flags(S, i) === GOAL - 1) ? 1.2 : 1;
    const u = c => 1 + Math.abs(7 - c), load = cs.reduce((a, c) => a + (S.run[c] - p.at[c] + 1) * u(c), 0) + topped(S) * 12; // この番で進んだ分の重み
    const live = cs.filter(c => open(S, c)), r = Math.max(risk(S), ks.length < 3 ? .12 : 0), gain = ks.length < 3 ? 4 : live.reduce((a, c) => a + RATE[c] * u(c), 0); // 失うかもしれない分と、もう1回で増える分をくらべる
    return { t: r * (load + (o.cv ?? 4)) > (1 - r) * gain * 2 * near * (o.k || 1) ? 'stop' : 'roll' };
  }
  return { LEN, GOAL, COLS, RATE, HEAD, create, act, think, options, risk, flags, height, pos, open, topped, stuck };
})();
if (typeof module !== 'undefined') module.exports = Game;
