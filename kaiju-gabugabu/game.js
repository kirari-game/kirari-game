// 怪獣サイコロバトルのルール本体。画面に依存しない。状態は素のJSON、手は act(state, action) で進める。
// (オンライン対戦にするときは、この手をそのまま送り合えばよい)
const Game = (() => {
  // サイコロの面: 0〜2 = 数字1〜3, 3 = 稲妻, 4 = パンチ, 5 = ハート
  const CFG = { goal: 20, hp: 10, center2: 1, center: 2, enter: 1, bonus: { 2: [0, 0], 3: [2, 1, 0], 4: [1, 0, 0, 0] }, rerolls: 2 };
  // keep: ずっと効く / それ以外は買ったときに1回だけ
  const CARDS = {
    toge: { n: 'トゲトゲ背中', c: 5, keep: 1, d: 'パンチを出すと、ダメージ+1' },
    kara: { n: 'カチカチこうら', c: 4, keep: 1, d: '1ダメージの攻撃はきかない' },
    kubi: { n: 'もう1本の首', c: 6, keep: 1, d: 'サイコロが7個になる' },
    neba: { n: 'ねばりの足', c: 3, keep: 1, d: '振り直しが1回ふえる' },
    sinz: { n: 'でっかい心臓', c: 4, keep: 1, d: '体力の上限12。すぐ2回復' },
    shipo: { n: '充電しっぽ', c: 3, keep: 1, d: '稲妻を出すと、もう1個もらう' },
    medat: { n: '目立ちたがり', c: 4, keep: 1, d: '街で番が来ると★さらに+1' },
    hoshi: { n: '星コレクター', c: 4, keep: 1, d: '数字を3つそろえると★+1' },
    bus: { n: 'バスをパクリ', c: 3, d: '★+1', star: 1 },
    biru: { n: 'ビルをパクリ', c: 5, d: '★+3', star: 3 },
    tower: { n: 'タワーをパクリ', c: 6, d: '★+4', star: 4 },
    onsen: { n: '温泉でひと休み', c: 3, d: '体力を3回復', heal: 3 },
    beam: { n: '火炎ビーム', c: 3, d: '自分いがい全員に2ダメージ', dmg: 2 },
    inseki: { n: 'いん石落とし', c: 4, d: '自分もふくめて全員に3ダメージ', dmg: 3, self: 3 },
    jump: { n: '空からドスン', c: 5, d: '★+2。街に飛びこむ', star: 2, jump: 1 }
  };
  const DECK = [...Object.keys(CARDS), 'bus', 'biru', 'onsen', 'beam'];
  const shuffle = (a, r) => { for (let i = a.length; i > 1;) { const j = Math.floor(r() * i--);[a[i], a[j]] = [a[j], a[i]] } return a };
  const has = (p, k) => p.cards.includes(k), maxHp = p => CFG.hp + (has(p, 'sinz') ? 2 : 0);
  const alive = s => s.ps.map((p, i) => i).filter(i => s.ps[i].hp > 0);
  const count = d => { const c = [0, 0, 0, 0, 0, 0]; for (const f of d) c[f]++; return c };
  // 出目だけで決まる★の数
  const starsOf = (c, p) => { let v = 0; for (let f = 0; f < 3; f++)if (c[f] >= 3) v += f + 1 + c[f] - 3 + (has(p, 'hoshi') ? 1 : 0); return v };
  function fill(s, r) {
    while (s.shop.length < 3) {
      if (!s.deck.length) { s.deck = shuffle(s.trash, r); s.trash = [] } if (!s.deck.length) break;
      s.shop.push(s.deck.pop());
    }
  }
  function create(n, first, r = Math.random) {
    const s = { n, first, turn: first, round: 1, center: -1, phase: 'roll', dice: [], left: 0, hits: 0, last: false, shop: [], deck: shuffle([...DECK], r), trash: [], win: null, swept: false, ps: [] };
    for (let i = 0; i < n; i++)s.ps.push({ hp: CFG.hp, star: 0, en: CFG.bonus[n][(i - first + n) % n], cards: [] });
    fill(s, r); s.left = 1 + CFG.rerolls; return s;
  }
  // 手: {t:'roll',keep:[bool]} {t:'ok'} {t:'flee',yes} {t:'buy',i} {t:'sweep'} {t:'end'}  戻り値は画面用の出来事リスト
  function act(s, a, r = Math.random) {
    const ev = [], me = s.turn, P = s.ps[me], say = (t, o) => ev.push({ t, ...o });
    const star = (i, v, why) => { if (v > 0) { s.ps[i].star += v; say('star', { p: i, v, why }) } };
    const heal = (i, v) => { const p = s.ps[i], h = Math.min(v, maxHp(p) - p.hp); if (h > 0) { p.hp += h; say('heal', { p: i, v: h }) } };
    const over = () => {
      const al = alive(s); if (al.length > 1) return false;
      s.phase = 'over'; s.win = al; s.why = al.length ? 'ko' : 'all'; say('over', {}); return true;
    };
    const hurt = (i, v) => {
      const p = s.ps[i]; if (p.hp <= 0) return; if (v === 1 && has(p, 'kara')) { say('block', { p: i }); return }
      p.hp = Math.max(0, p.hp - v); say('hurt', { p: i, v });
      if (!p.hp) { if (s.center === i) s.center = -1; s.trash.push(...p.cards); p.cards = []; say('ko', { p: i }) }
    };
    const enter = () => { if (s.center < 0 && P.hp > 0) { s.center = me; say('enter', { p: me }); star(me, CFG.enter, 'enter') } };
    const next = () => {
      if (over()) return;
      let t = s.turn;
      do {
        t = (t + 1) % s.n;
        if (t === s.first) {
          if (s.ps.some(p => p.hp > 0 && p.star >= CFG.goal)) {
            const al = alive(s), m = Math.max(...al.map(i => s.ps[i].star)), b = al.filter(i => s.ps[i].star === m), h = Math.max(...b.map(i => s.ps[i].hp));
            s.phase = 'over'; s.win = b.filter(i => s.ps[i].hp === h); s.why = 'star'; say('over', {}); return;
          }
          s.round++;
        }
      } while (s.ps[t].hp <= 0);
      s.turn = t; s.phase = 'roll'; s.dice = []; s.swept = false; s.left = 1 + CFG.rerolls + (has(s.ps[t], 'neba') ? 1 : 0); say('turn', { p: t });
      if (s.center === t) { star(t, (s.n === 2 ? CFG.center2 : CFG.center) + (has(s.ps[t], 'medat') ? 1 : 0), 'center') }
    };
    const chkLast = () => { if (!s.last && s.phase !== 'over' && s.ps.some(p => p.hp > 0 && p.star >= CFG.goal)) { s.last = true; say('last', {}) } };
    if (s.phase === 'roll' && a.t === 'roll' && s.left > 0) {
      const n = has(P, 'kubi') ? 7 : 6, k = s.dice.length ? a.keep || [] : [], old = s.dice; s.dice = [];
      for (let i = 0; i < n; i++)s.dice.push(k[i] ? old[i] : Math.floor(r() * 6)); s.left--;
      say('dice', { keep: s.dice.map((_, i) => !!k[i]) });
    } else if (s.phase === 'roll' && a.t === 'ok' && s.dice.length) {
      const c = count(s.dice); s.left = 0; star(me, starsOf(c, P), 'dice');
      if (c[3]) { const v = c[3] + (has(P, 'shipo') ? 1 : 0); P.en += v; say('en', { p: me, v }) }
      if (c[5]) { if (s.center === me) say('noheal', { p: me }); else heal(me, c[5]) }
      s.phase = 'buy';
      if (c[4]) {
        if (s.center < 0) enter();
        else {
          const v = c[4] + (has(P, 'toge') ? 1 : 0), T = s.center === me ? alive(s).filter(i => i !== me) : [s.center]; say('punch', { p: me, to: T, v });
          const was = s.center; let b = T.map(i => s.ps[i].hp); T.forEach(i => hurt(i, v));
          if (!over() && was !== me) { if (s.center < 0) enter(); else if (s.ps[was].hp < b[0]) s.phase = 'flee' }
        }
      }
    } else if (s.phase === 'flee' && a.t === 'flee') {
      s.phase = 'buy'; if (a.yes) { say('flee', { p: s.center }); s.center = -1; enter() } else say('stay', { p: s.center });
    } else if (s.phase === 'buy' && a.t === 'buy' && s.shop[a.i] && P.en >= CARDS[s.shop[a.i]].c) {
      const k = s.shop[a.i], C = CARDS[k]; P.en -= C.c; s.shop.splice(a.i, 1); say('buy', { p: me, k });
      if (C.keep) P.cards.push(k); else s.trash.push(k);
      if (k === 'sinz') heal(me, 2); if (C.star) star(me, C.star, 'card'); if (C.heal) heal(me, C.heal);
      if (C.dmg) { for (const i of alive(s)) if (i !== me) hurt(i, C.dmg); if (C.self) hurt(me, C.self) }
      if (C.jump && s.center !== me) { if (s.center >= 0) say('flee', { p: s.center, push: 1 }); s.center = -1; enter() }
      fill(s, r); if (!over() && P.hp <= 0) { chkLast(); next() }
    } else if (s.phase === 'buy' && a.t === 'sweep' && P.en >= 2 && !s.swept) {
      P.en -= 2; s.swept = true; s.trash.push(...s.shop); s.shop = []; fill(s, r); say('sweep', { p: me });
    } else if (s.phase === 'buy' && a.t === 'end') { chkLast(); next() } else return null;
    chkLast(); return ev;
  }

  // ---- コンピューター ----
  // 残り回数ぶんの出目を全部計算して、期待値がいちばん高い残し方を選ぶ
  const W = { // 自動対戦で勝ち越したものを選んで残した重み(人数別)
    2: { star: .49, en: .83, heal: 1.17, hit: 1.5, enter: 1.71, run: 7, buy: 1 }, 3: { star: 1, en: .44, heal: .87, hit: .53, enter: 1, run: 5, buy: .89 }, 4: { star: 1.19, en: .85, heal: .96, hit: .41, enter: .74, run: 5, buy: 1 }
  };
  function util(s, me, w) {
    const p = s.ps[me], inC = s.center === me, al = alive(s), foes = al.filter(i => i !== me), miss = maxHp(p) - p.hp, need = CFG.goal - p.star;
    const danger = p.hp <= 3 ? 2.2 : p.hp <= 5 ? 1.5 : p.hp <= 7 ? .9 : .45, plus = has(p, 'toge') ? 1 : 0;
    return c => {
      const st = starsOf(c, p); let v = st * w.star * (need <= 6 ? 1.3 : 1); if (st >= need) v += 12;
      if (c[3]) v += (c[3] + (has(p, 'shipo') ? 1 : 0)) * w.en * (p.en > 8 ? .5 : 1);
      if (!inC && c[5]) v += Math.min(c[5], miss) * w.heal * danger;
      if (c[4]) {
        if (s.center < 0) v += w.enter * (p.hp <= 3 ? -1 : p.hp <= 5 ? .6 : 1.9);
        else {
          const d = c[4] + plus; for (const i of inC ? foes : [s.center]) { const q = s.ps[i]; if (d === 1 && has(q, 'kara')) continue; v += Math.min(d, q.hp) * w.hit * (q.star >= CFG.goal - 6 ? 1.5 : 1) * (q.hp <= 4 ? 1.25 : 1); if (d >= q.hp) v += (al.length === 2 ? 30 : 3) }
          if (!inC) v += w.enter * (p.hp <= 3 ? -.8 : .5);
        }
      }
      return v;
    };
  }
  const T = {}, STEP = [1, 8, 64, 512, 4096, 32768], key = c => c.reduce((t, x, f) => t + x * STEP[f], 0);
  function table(n) { // n個以下の出目の組をすべて並べ、「1個足した先」と「残し方の一覧」を先に作っておく
    if (T[n]) return T[n]; const all = [], c = [0, 0, 0, 0, 0, 0], id = new Map();
    (function go(f, k) { if (f === 6) { all.push([...c]); return } for (let x = 0; x + k <= n; x++) { c[f] = x; go(f + 1, k + x) } c[f] = 0 })(0, 0);
    const sum = c => c.reduce((a, x) => a + x, 0); all.sort((a, b) => sum(b) - sum(a)); all.forEach((c, i) => id.set(key(c), i));
    const full = all.filter(c => sum(c) === n).length, up = new Int32Array(all.length * 6), sub = [];
    all.forEach((c, i) => { if (i >= full) for (let f = 0; f < 6; f++)up[i * 6 + f] = id.get(key(c) + STEP[f]) });
    for (let i = 0; i < full; i++) { const o = [], k = [0, 0, 0, 0, 0, 0]; (function go(f) { if (f === 6) return o.push(id.get(key(k))); for (let x = 0; x <= all[i][f]; x++) { k[f] = x; go(f + 1) } k[f] = 0 })(0); sub.push(Int32Array.from(o)) }
    return T[n] = { all, id, full, up, sub };
  }
  function keepBest(s, w = W[s.n]) {
    const n = s.dice.length, u = util(s, s.turn, w), { all, id, full, up, sub } = table(n), now = id.get(key(count(s.dice))), E = new Float64Array(all.length); let V = new Float64Array(full);
    for (let i = 0; i < full; i++)V[i] = u(all[i]);
    for (let l = s.left; l > 0; l--) {
      E.set(V); for (let i = full; i < all.length; i++) { let t = 0; for (let f = 0; f < 6; f++)t += E[up[i * 6 + f]]; E[i] = t / 6 }
      if (l > 1) { const N = new Float64Array(full); for (let i = 0; i < full; i++) { let b = -1e9; for (const j of sub[i]) if (E[j] > b) b = E[j]; N[i] = b } V = N }
    }
    let b = -1e9, B = now; for (const j of sub[now]) if (E[j] > b + 1e-9 || (j === now && E[j] > b - 1e-9)) { b = E[j]; B = j }
    const left = [...all[B]]; return s.dice.map(f => left[f] > 0 ? (left[f]--, true) : false);
  }
  function cardVal(s, me, k, w) {
    const p = s.ps[me], C = CARDS[k], al = alive(s), foes = al.filter(i => i !== me), miss = maxHp(p) - p.hp, late = Math.max(...al.map(i => s.ps[i].star)) / CFG.goal, L = 1.3 - late;
    if (C.star && p.star + C.star >= CFG.goal) return 50;
    if (C.dmg) { if (C.self >= p.hp) return -9; let v = 0; for (const i of foes) { const q = s.ps[i]; v += Math.min(C.dmg, q.hp) * .7; if (q.hp <= C.dmg) v += foes.length === 1 ? 40 : 3 } return v - (C.self ? C.self * (p.hp <= 6 ? 1.6 : .8) : 0) }
    if (k === 'jump') return p.hp >= 6 ? 3.6 : 1; if (C.star) return C.star * 1.05 * w.star; if (C.heal) return Math.min(3, miss) * (p.hp <= 4 ? 1.6 : .7);
    return { toge: 5 * w.hit / .62, kara: 3.2, kubi: 6.5, neba: 4, sinz: 2.4 + (p.hp <= 5 ? 2 : 0), shipo: 3.4, medat: 2.8, hoshi: 3.4 * w.star }[k] * L;
  }
  function cpu(s, w = W[s.n]) {
    const me = s.turn, p = s.ps[me];
    if (s.phase === 'roll') { if (!s.dice.length) return { t: 'roll' }; if (!s.left) return { t: 'ok' }; const k = keepBest(s, w); return k.every(Boolean) ? { t: 'ok' } : { t: 'roll', keep: k } }
    if (s.phase === 'flee') { const q = s.ps[s.center], f = alive(s).length - 1; if (w.flee != null) return { t: 'flee', yes: w.flee }; if (q.star + (s.n === 2 ? CFG.center2 : CFG.center) >= CFG.goal && q.hp > 3) return { t: 'flee', yes: false }; return { t: 'flee', yes: q.hp <= w.run } }
    let b = .8, B = null; s.shop.forEach((k, i) => { const c = CARDS[k].c; if (c > p.en) return; const v = cardVal(s, me, k, w) - c * .45 * w.buy; if (v > b) { b = v; B = { t: 'buy', i } } });
    if (B && !w.nobuy) return B; if (p.en >= 9 && !s.swept && !w.nobuy) return { t: 'sweep' }; return { t: 'end' };
  }
  return { CFG, CARDS, create, act, cpu, keepBest, count, starsOf, maxHp, has, alive, W };
})();
if (typeof module !== 'undefined') module.exports = Game;
