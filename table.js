// 番ごとに進むゲームを、友だちの部屋で遊ぶための「卓」。親の端末だけがルールを動かし、進んだ1手ずつを全員に配る。
// 自分の画面も友だちの画面も、同じ「1手」を順番に受け取って演出するだけ。
//
//   const T = Hiroba.table(R, {            // R は Hiroba.enter(window) で受け取った部屋の席
//     create(seats),                       // 最初の状態(ただのJSON)。seats = [{name, cpu}]
//     open(S),                             // (省略可) 始まりのできごと
//     waiting(S),                          // いま操作を待っている席の一覧
//     apply(S, 席, 操作, {auto, live}),     // S を進めて、できごとの一覧を返す。だめな操作なら null (S は変えない)
//     cpu(S, 席, 時間切れか),               // コンピューターの操作。通信が切れた人・時間切れの人の代わりもする
//     limit(S), over(S), fallback,         // 持ち時間(ms、0なら無制限)、決着したか、cpu の操作がだめだったときの操作
//     mask(S, 席), maskEv(できごと, 席)     // (省略可) その席に見せてはいけないものを隠す(写しが渡される)
//     maskAct(操作, 席, 動いた席)          // (省略可) ほかの席に配る「操作」から、見せてはいけないものを隠す
//   });
//   T.me, T.seats
//   const m = await T.next()   次の1手 {S, ev, p:動いた席, a:操作, jump:演出なしで今の状態に合わせる}。呼ぶと「前の1手を見終わった」と伝わる
//   T.idle()                   まだ見ていない手がないか。ないときだけ自分の番の操作を出す
//   T.send(操作)
const Table = (R, o, hub) => {
  const copy = x => JSON.parse(JSON.stringify(x)), seats = R.ppl.map(p => ({ name: p.name, id: p.id, cpu: false })); for (let i = 0; i < R.cpus; i++) seats.push({ name: '', cpu: true });
  const me = R.ppl.findIndex(p => p.id === R.me), alive = () => R.live(), later = (f, ms) => setTimeout(() => alive() && f(), ms);
  let up = null;
  // 通信で来た文字は、ゲームがそのまま画面に入れても平気なように、記号を落としておく
  const safe = x => JSON.parse(JSON.stringify(x), (k, v) => typeof v === 'string' ? v.replace(/[<>&"'`]/g, '') : v);

  /* ---- 親: ルールを動かす ---- */
  if (R.host) {
    let S = null, n = 0, before = [], at = 0, wake = 0; const hum = R.ppl.map((_, s) => s), conn = [], away = hum.map(s => s !== me), acks = [], since = [], slow = [], tm = [];
    const auto = s => seats[s].cpu || away[s], out = (s, m) => s === me ? later(() => get(copy(m)), 0) : conn[s]?.send(m);
    const pack = (s, ev, x) => ({ t: 'step', n, S: o.mask ? o.mask(copy(S), s) : S, ev: o.maskEv ? copy(ev).map(e => o.maskEv(e, s)) : ev, ...x });
    const push = (ev, p, a) => {
      n++; at = Date.now(); const w = o.waiting(S); seats.forEach((_, s) => { if (s === p || !before.includes(s) || !w.includes(s)) { since[s] = n; clearTimeout(tm[s]); tm[s] = 0 } }); before = w; acks.length = 0;
      R.over(!!o.over(S)); hum.forEach(s => away[s] || out(s, pack(s, ev, { p, a: o.maskAct && s !== p ? o.maskAct(a, s, p) : a }))); clearTimeout(wake); wake = later(() => { hum.forEach(s => acks[s] = true); tick() }, 20000); tick();
    };
    const act = (s, a, x) => { let ev = null; try { ev = o.apply(S, s, a, { live: hum.filter(h => !away[h]), auto: auto(s), ...x }) } catch (e) { console.error(e) } if (ev) push(ev, s, a); return !!ev };
    const robot = (s, late) => { slow[s] = late; let a = null; try { a = o.cpu(S, s, late) } catch (e) { console.error(e) } if (!(a && act(s, a)) && !(o.fallback && act(s, o.fallback))) console.error('進められない手', s, JSON.stringify(a)) };
    function tick() { // コンピューターは全員が見終わってから動く。人の持ち時間は、その人が見終わってから数える
      if (!S) return; const w = o.waiting(S), c = w.find(auto), k = n;
      if (c != null && hum.every(s => away[s] || acks[s])) return later(() => k === n && auto(c) && robot(c, false), 0);
      const lim = o.limit(S); if (lim) for (const s of w) if (!auto(s) && acks[s] && !tm[s]) { const ms = slow[s] ? Math.min(lim, 10000) : lim; tm[s] = later(() => o.waiting(S).includes(s) && robot(s, true), ms + 800); out(s, { t: 'time', ms }) }
    }
    const from = (s, m) => {
      if (!S) return; if (m.t === 'ack' && m.n === n) { acks[s] = true; tick() }
      if (m.t === 'act' && m.n >= since[s] && o.waiting(S).includes(s)) { slow[s] = false; if (!m.a || typeof m.a !== 'object' || !act(s, m.a)) out(s, pack(s, [], { jump: true })) }
    };
    const begin = () => { if (S) return; clearTimeout(t0); S = o.create(copy(seats)); push(o.open ? o.open(S) : [], -1, null); hum.forEach(s => away[s] && tell(s, true)) };
    const tell = (s, off) => hum.forEach(h => h !== s && !away[h] && out(h, { t: 'away', s, off }));
    const t0 = later(begin, 9000); up = m => from(me, m);
    R.start({
      msg(c, m) {
        const s = seats.findIndex(x => x.id === c.id); if (s < 0) return; if (m.t !== 'hi') return conn[s] && from(s, safe(m));
        const was = away[s]; conn[s] = c; away[s] = false; slow[s] = false; if (S) { clearTimeout(tm[s]); tm[s] = 0; acks[s] = false; out(s, pack(s, [], { jump: true })); if (was) tell(s, false) } else if (away.every(x => !x)) begin();
      },
      down(c) { const s = seats.findIndex(x => x.id === c.id); if (s < 0 || away[s]) return; away[s] = true; conn[s] = null; clearTimeout(tm[s]); tm[s] = 0; if (S) { tell(s, true); tick() } }
    });
    if (away.every(x => !x)) later(begin, 0);
  }

  /* ---- みんな: 1手ずつ受け取る ---- */
  let q = [], got = 0, last = 0, acked = 0, wait = null, clock = 0;
  const quiet = () => { clearInterval(clock); hub.clock('') };
  function get(m) {
    if (m.t === 'time') { quiet(); if (m.ms < 8000) return; const end = Date.now() + m.ms; clock = setInterval(() => { if (!alive()) return clearInterval(clock); const s = Math.ceil((end - Date.now()) / 1000); if (s <= 20) hub.clock(s > 0 ? `あと${s}秒` : '') }, 500); return }
    if (m.t === 'away' && seats[m.s]) return hub.tip(m.off ? `${seats[m.s].name}の通信が切れたよ。もどるまでコンピューターが代わるね` : `${seats[m.s].name}がもどってきた！`);
    if (m.t !== 'step' || !m.jump && m.n <= got) return; got = m.n;
    if (m.jump) q = [m]; else q.push(m); if (q.length > 6) q = [{ ...m, ev: [], jump: true }]; // おくれすぎたら最新まで飛ばす
    if (wait) { const w = wait; wait = null; quiet(); w(take()) }
  }
  const take = () => { const m = q.shift(); if (!last) m.jump = m.jump || !m.ev.length; last = m.n; return m };
  if (!R.host) { up = R.up; R.start({ up() { up({ t: 'hi' }) }, msg: m => get(safe(m)), down() { } }) }
  return { me, seats, idle: () => !q.length, send(a) { quiet(); up({ t: 'act', n: last, a }) }, next() { if (last && acked !== last) { acked = last; up({ t: 'ack', n: last }) } return new Promise(ok => { if (q.length) { quiet(); ok(take()) } else wait = ok }) } };
};
