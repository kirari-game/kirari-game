// ルールとコンピューターの考え方。画面には触らない。
const Rule = (() => {
  // 前半6つは数字の役、後半6つは組み合わせの役
  const CATS = [
    ...[1, 2, 3, 4, 5, 6].map(n => ({ name: `${n}だけ`, how: `${n}の目だけを足した点`, ex: [n, n, n, n % 6 + 1, (n + 2) % 6 + 1] })),
    { name: 'なんでも', how: '5つ全部を足した点', ex: [6, 5, 5, 4, 2] },
    { name: '四つ子', how: '同じ目が4つ → 5つ全部を足した点', ex: [5, 5, 5, 5, 2] },
    { name: '3と2', how: '同じ目が3つと2つ → 5つ全部を足した点', ex: [4, 4, 4, 6, 6] },
    { name: '4連番', how: '1・2・3・4のように4つ続く → 15点', ex: [1, 2, 3, 4, 6] },
    { name: '5連番', how: '5つ全部が続く → 30点', ex: [2, 3, 4, 5, 6] },
    { name: 'ドドン!', how: '5つ全部が同じ目 → 50点', ex: [6, 6, 6, 6, 6] }
  ];
  const ROUNDS = 12, BONUS_AT = 63, BONUS = 35, PRIZE = 5;
  const sum = a => a.reduce((x, y) => x + y, 0);

  function score(cat, dice) {
    const c = [0, 0, 0, 0, 0, 0, 0]; dice.forEach(d => c[d]++);
    if (cat < 6) return c[cat + 1] * (cat + 1);
    const most = Math.max(...c), run = k => { let r = 0; for (let i = 1; i < 7; i++) if ((r = c[i] ? r + 1 : 0) >= k) return true; return false };
    if (cat === 6) return sum(dice);
    if (cat === 7) return most >= 4 ? sum(dice) : 0;
    if (cat === 8) return most === 5 || c.includes(3) && c.includes(2) ? sum(dice) : 0;
    if (cat === 9) return run(4) ? 15 : 0;
    if (cat === 10) return run(5) ? 30 : 0;
    return most === 5 ? 50 : 0;
  }
  const upper = sheet => sum(sheet.slice(0, 6).map(x => x ?? 0));
  const bonus = sheet => upper(sheet) >= BONUS_AT ? BONUS : 0;
  const total = seat => sum(seat.sheet.map(x => x ?? 0)) + bonus(seat.sheet) + seat.prize;

  // 1ラウンドの結果。全員の選択がそろってから一度に計算するので、席の順番は関係ない。
  function resolve(seats, picks) {
    const pts = picks.map(p => score(p.cat, p.dice)), best = Math.max(...pts), top = [], bonused = [];
    seats.forEach((s, i) => {
      const had = bonus(s.sheet);
      s.sheet[picks[i].cat] = pts[i];
      if (!had && bonus(s.sheet)) bonused.push(i);
      if (best > 0 && pts[i] === best) { s.prize += PRIZE; top.push(i) }
    });
    return { picks: picks.map((p, i) => ({ cat: p.cat, dice: p.dice, pts: pts[i] })), top, bonused };
  }

  // ---- コンピューター: 残りの役の「ふつうに取れる点」と比べて、期待値が一番高い残し方を選ぶ ----
  const PAR = [1.8, 5, 8.1, 11.2, 14.5, 17.5, 22.8, 15, 18.5, 13.5, 22, 13];
  const HANDS = []; // 0〜5個のサイコロの組み合わせ全部
  (function gen(a, from) { HANDS.push(a); if (a.length < 5) for (let d = from; d < 7; d++) gen([...a, d], d) })([], 1);
  const ID = new Map(HANDS.map((h, i) => [h.join(''), i])), id = a => ID.get([...a].sort().join(''));
  const NEXT = HANDS.map(h => h.length < 5 ? [1, 2, 3, 4, 5, 6].map(d => id([...h, d])) : null);
  const BYLEN = [5, 4, 3, 2, 1, 0].map(n => HANDS.map((h, i) => i).filter(i => HANDS[i].length === n));
  const SUBS = HANDS.map(h => h.length === 5 ? [...new Set([...Array(32).keys()].map(m => id(h.filter((_, i) => m >> i & 1))))] : null);

  function worth(sheet, cat, dice) {
    const s = score(cat, dice), n = cat + 1;
    return s - PAR[cat] + (cat < 6 && upper(sheet) < BONUS_AT ? (s - 3 * n) * .3 : 0);
  }
  function bestCat(sheet, dice, noise = 0) {
    let b = -1, v = -1e9;
    for (let c = 0; c < 12; c++) if (sheet[c] == null) { const w = worth(sheet, c, dice) + Math.random() * noise; if (w > v) { v = w; b = c } }
    return b;
  }
  const spread = val => { // 完成形の価値から「これだけ残して残りを振ったとき」の平均を出す
    const e = val.slice();
    for (const ids of BYLEN.slice(1)) for (const i of ids) e[i] = NEXT[i].reduce((a, j) => a + e[j], 0) / 6;
    return e;
  };
  function plan(sheet) { // [残り1回のときの残し方の価値, 残り2回のとき]
    const v0 = HANDS.map(h => { if (h.length < 5) return 0; let v = -1e9; for (let c = 0; c < 12; c++) if (sheet[c] == null) v = Math.max(v, worth(sheet, c, h)); return v });
    const e1 = spread(v0), v1 = HANDS.map((h, i) => SUBS[i] ? Math.max(...SUBS[i].map(s => e1[s])) : 0);
    return [e1, spread(v1)];
  }
  // 残すサイコロを true/false の5つで返す
  function bestKeep(p, dice, left, noise = 0) {
    const e = p[left - 1]; let b = 31, v = -1e9;
    const seen = {};
    for (let m = 0; m < 32; m++) { const k = id(dice.filter((_, i) => m >> i & 1)); seen[k] ??= Math.random() * noise; const w = e[k] + seen[k]; if (w > v + 1e-9) { v = w; b = m } }
    return dice.map((_, i) => !!(b >> i & 1));
  }
  const die = () => 1 + Math.floor(Math.random() * 6);
  const NOISE = [9, 3, 0]; // よわい・ふつう・つよい
  function cpuTurn(sheet, level) {
    const p = plan(sheet), z = NOISE[level]; let dice = [0, 0, 0, 0, 0].map(die);
    for (let left = 2; left > 0; left--) { const k = bestKeep(p, dice, left, z); if (k.every(Boolean)) break; dice = dice.map((d, i) => k[i] ? d : die()) }
    return { dice, cat: bestCat(sheet, dice, z / 2) };
  }
  return { CATS, ROUNDS, BONUS_AT, BONUS, PRIZE, score, upper, bonus, total, resolve, plan, bestKeep, bestCat, cpuTurn, die };
})();
if (typeof module !== 'undefined') module.exports = Rule;
