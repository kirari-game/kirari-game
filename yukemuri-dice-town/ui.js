// 画面と進行。Game(ルール)が返す「起きたこと」を順番に演出する。
{
  const HUB = (() => { try { return window.parent !== window && window.parent.Hiroba || null } catch { return null } })(), RM = HUB && HUB.enter(window); let T = null; // T=友だちの部屋の卓
  const G = Game, $ = s => document.querySelector(s), { use, face } = Art, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  $('#defs').innerHTML = Art.defs;
  const COL = { b: 'var(--b)', g: 'var(--g)', r: 'var(--r)', p: 'var(--p)', l: '#b5601a' }, KIND = { b: 'だれの番でも', g: '自分の番だけ', r: 'ほかの人の番', p: '自分の番だけ', l: '名所' };
  const NAMES = ['カピバラ', 'たぬき', 'きつね', 'おさる'];
  const mem = { get(k) { try { return JSON.parse(localStorage.getItem('yukemuri-' + k)) } catch { return null } }, set(k, v) { try { localStorage.setItem('yukemuri-' + k, JSON.stringify(v)) } catch { } } };
  let S = null, shown = [], view = 0, sel = null, answer = null, game = 0, fast = !!mem.get('fast'), cfg = mem.get('cfg') || { n: 3, h: 1 };
  const wait = ms => { const id = game; return new Promise(r => setTimeout(() => { if (id === game) r() }, ms * (fast ? .45 : 1))) };
  const humans = () => T ? 1 : S.p.filter(p => !p.cpu).length;
  const name = q => T ? q === T.me ? 'あなた' : S.p[q].name : S.p[q].cpu || humans() > 1 ? S.p[q].name : 'あなた';
  const coin = use('coin');

  function desc(i, p) {
    const b = G.B[i], u = p ? G.unit(p, i) : b.v;
    return b.of ? `自分が振って${i}が出たら、${G.B[b.of[0]].n}と${G.B[b.of[1]].n}1軒につき${b.v}枚${p ? `(いまなら${u}枚)` : ''}` :
      { b: `だれが振っても、${i}が出たら${u}枚もらえる`, g: `自分が振って${i}が出たら${u}枚もらえる`, r: `ほかの人が振って${i}が出たら、その人から${u}枚もらう`, p: `自分が振って${i}が出たら、全員から${b.v}枚ずつもらう` }[b.k];
  }
  const LD = ['サイコロを2個振れるようになる。7〜12の土地が自分でも出せる', 'まんじゅう屋・射的場・茶屋・カニ料亭の収入が1軒につき+1枚', 'サイコロ2個でゾロ目なら、もう1回自分の番', '出た目を1つ増やしたり減らしたりできる'];

  // ---- 盤面 ----
  const who = q => `<div class="who" data-w="${q}">${use('f' + S.p[q].f, 'f')}<b>${name(q)}</b><span class="cash">${coin}<span>${shown[q]}</span></span></div>`;
  function draw() {
    const n = S.p.length;
    $('#round').textContent = S.last >= 0 ? 'さいごの周' : S.round + '周目';
    $('#fast').textContent = fast ? 'はやい' : 'ふつう'; $('#snd').textContent = Snd.on ? '音あり' : '音なし';
    $('#opp').innerHTML = Array.from({ length: n - 1 }, (_, k) => (view + k + 1) % n).map(q => {
      const p = S.p[q]; return `<div class="town opp ${S.turn === q ? 'now' : ''}" data-q="${q}">${who(q)}<div class="mini">${p.l.map((x, i) => `<i class="l ${x ? 'on' : ''}">${x ? use('l' + i) : '☆'}</i>`).join('')}${p.b.slice(1).map((c, i) => `<i data-t="${i + 1}" class="${c ? 'on' : ''} ${c > 1 ? 'two' : ''}">${c ? use('b' + (i + 1)) : i + 1}</i>`).join('')}</div></div>`
    }).join('');
    const p = S.p[view], act = answer && S.phase === 'build', me = $('#me'); me.className = 'town' + (S.turn === view ? ' now' : ''); me.dataset.q = view;
    const is = (t, i) => sel && sel.t === t && sel.i === i ? 'sel' : '';
    me.innerHTML = who(view).replace('</b>', ` <small>名所 ${p.l.filter(Boolean).length}/4</small></b>`) + `<div id="plots">` +
      p.l.map((x, i) => `<button class="pl l ${x ? 'on' : ''} ${act && G.canL(S, i) ? 'can' : ''} ${is('l', i)}" data-l="${i}" aria-label="名所 ${G.L[i].n}">${x ? '' : `<s>${coin}${G.L[i].c}</s>`}${use('l' + i)}<em>${G.L[i].n}</em></button>`).join('') +
      p.b.slice(1).map((c, k) => { const i = k + 1, b = G.B[i]; return `<button class="pl ${c ? 'on' : ''} ${c > 1 ? 'two' : ''} ${act && G.canB(S, i) ? 'can' : ''} ${is('b', i)}" data-t="${i}" style="--k:${COL[b.k]}" aria-label="${i}番 ${b.n} ${c}軒"><u>${i}</u>${c < G.max(i) ? `<s>${coin}${b.c}</s>` : ''}${c > 1 ? use('b' + i, 's2') : ''}${use('b' + i, 's1')}<em>${b.n}</em></button>` }).join('') + '</div>';
  }
  $('#me').onclick = e => { const t = e.target.closest('.pl'); if (!t) return; Snd.play('tap'); sel = t.dataset.l ? { t: 'l', i: +t.dataset.l } : { t: 'b', i: +t.dataset.t }; draw(); panel() };

  // ---- 下の操作パネル ----
  let note = '';
  function detail() {
    const p = S.p[view], L = sel.t === 'l', x = L ? G.L[sel.i] : G.B[sel.i], have = L ? p.l[sel.i] : p.b[sel.i], full = L ? have : have >= G.max(sel.i), ok = answer && S.phase === 'build' && (L ? G.canL : G.canB)(S, sel.i);
    const why = full ? 'もう建てきった' : !answer || S.phase !== 'build' ? 'サイコロを振ったあとに建てられる' : `コインがあと${x.c - p.coins}枚たりない`;
    return `<div class="det">${use((L ? 'l' : 'b') + sel.i)}<div><span class="d">${x.n}</span> <span class="chip" style="--k:${COL[L ? 'l' : x.k]}">${!L && x.k === 'g' && sel.i > 6 && !p.l[0] ? '先に赤い大橋がいる' : KIND[L ? 'l' : x.k]}</span><p>${L ? LD[sel.i] : desc(sel.i, p)}</p></div></div>
    <div class="row"><button class="btn" data-a="back" style="flex:.6">もどる</button>${ok ? `<button class="btn y" data-a="buy">建てる(${x.c}枚)</button>` : `<button class="btn" disabled>${why}</button>`}</div>`;
  }
  function panel() {
    const el = $('#pan'); if (!S) return;
    if (sel) { el.innerHTML = detail(); return }
    const p = S.p[S.turn], multi = humans() > 1;
    if (!answer) { el.innerHTML = `<div class="det">${use('f' + p.f)}<div><span class="d">${name(S.turn)}の番</span><p>${note || 'サイコロを振るよ'}</p></div></div><p>自分の町をタップすると、お店の説明が見られるよ</p>`; return }
    if (S.phase === 'roll') el.innerHTML = `<div><span class="d">${multi ? p.name + 'さんの番' : 'あなたの番'}</span><p>${S.round === 1 ? '出た目と同じ番号のお店からコインが入るよ' : !p.l[0] ? '赤い大橋を建てると、サイコロを2個振れるよ' : '1個なら1〜6、2個なら2〜12をねらえる'}</p></div><div class="row">${p.l[0] ? '<button class="btn y" data-a="r1">1個振る</button><button class="btn y" data-a="r2">2個振る</button>' : '<button class="btn y" data-a="r1" style="min-height:58px;font-size:21px">サイコロを振る</button>'}</div>`;
    if (S.phase === 'shift') { const s = G.sum(S), v = d => { const t = s + d; if (t < 1 || t > 12) return ''; const g = G.payout(S, t).coins[S.turn] - p.coins; return `<button class="btn ${d ? '' : 'y'}" data-a="s${d}">${t}にする<small>${g < 0 ? '−' + -g : '+' + g}枚</small></button>` }; el.innerHTML = `<div><span class="d">${s}が出た!目を変える?</span><p>湯けむり城の力で、1つずらせるよ</p></div><div class="row">${v(-1)}${v(0)}${v(1)}</div>` }
    if (S.phase === 'build') { const any = [...Array(12)].some((_, i) => G.canB(S, i + 1)) || [0, 1, 2, 3].some(i => G.canL(S, i)); el.innerHTML = `<div><span class="d">${any ? '1つ建てられるよ' : 'いまは建てられない'}</span><p>${any ? '黄色く光った土地をタップしてね。名所を4つ建てたら勝ち!' : 'コインをためて、次の番に建てよう'}</p></div><div class="row"><button class="btn" data-a="skip">${any ? '建てずにためる' : '番を終わる'}</button>${any ? '<button class="btn y" data-a="tip">おすすめは?</button>' : ''}</div>` }
  }
  $('#pan').onclick = e => {
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return; Snd.unlock(); Snd.play('tap');
    if (a === 'back') { sel = null; draw(); panel(); return }
    if (!answer) return;
    if (a === 'tip') { const t = G.think(S, () => 0, { plan: S.p[S.turn].l[0] ? 2 : 1 }); if (t.t === 'skip') { const el = $('#pan p'); el.textContent = 'おすすめは、建てずに次の名所のためにためること!'; } else { sel = t; draw(); panel() } return }
    const go = a === 'buy' ? { ...sel } : a === 'skip' ? { t: 'skip' } : a[0] === 'r' ? { t: 'roll', k: +a[1] } : { t: 'shift', d: +a.slice(1) };
    const f = answer; answer = null; sel = null; f(go);
  };
  const ask = () => new Promise(r => { answer = r; draw(); panel() });

  // ---- 演出 ----
  const mid = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] };
  const town = q => $(`.town[data-q="${q}"]`), cash = q => $(`.who[data-w="${q}"] .cash`);
  function num(el, v) { if (!el) return; const [x, y] = mid(el), d = document.createElement('div'); d.className = 'num' + (v < 0 ? ' m' : ''); d.textContent = (v < 0 ? '−' : '+') + Math.abs(v); d.style.cssText = `left:${Math.min(x - 14, innerWidth - 56)}px;top:${y - 30}px`; document.body.append(d); d.animate([{ transform: 'scale(.4)' }, { transform: 'translateY(-14px) scale(1.25)', offset: .3 }, { transform: 'translateY(-26px)', opacity: 0 }], { duration: 1300 }).onfinish = () => d.remove() }
  async function fly(from, to, v, q, src) {
    const a = mid(from), b = mid(to), n = calm ? 1 : Math.min(v, 7), T = fast ? 260 : 520;
    for (let i = 0; i < n; i++) { const c = document.createElement('div'); c.className = 'fly'; c.innerHTML = coin; document.body.append(c); const mx = (a[0] + b[0]) / 2 + (i % 3 - 1) * 26, my = Math.min(a[1], b[1]) - 24 - i * 5; c.animate([{ transform: `translate(${a[0] - 11}px,${a[1] - 11}px) scale(.5)` }, { transform: `translate(${mx - 11}px,${my}px)`, offset: .5 }, { transform: `translate(${b[0] - 11}px,${b[1] - 11}px)` }], { duration: T, delay: i * 45, fill: 'both', easing: 'ease-in-out' }).onfinish = () => c.remove(); setTimeout(() => Snd.play('coin', i), T * .8 + i * 45) }
    if (src !== null) { shown[src] -= v; tick(src); num(cash(src), -v) }
    await wait(620); shown[q] += v; tick(q); num(cash(q), v);
  }
  function tick(q) { const w = $(`.who[data-w="${q}"]`); if (!w) return; w.querySelector('.cash span').textContent = shown[q]; w.classList.remove('up'); void w.offsetWidth; w.classList.add('up') }
  const say = (h, s = '') => { const e = $('#say'); e.innerHTML = `<span class="d">${h}</span>${s}` };
  const dies = [...document.querySelectorAll('#bath .die')];
  function still(dice) { dies.forEach((d, i) => { d.hidden = !dice[i]; d.replaceChildren(...(dice[i] ? [Dice3D.still(dice[i])] : [])) }) }
  function ripple(x, y, big = 1) { // 湯に落ちたときの波紋と、しぶき
    if (calm) return; const b = $('#bath'), r = b.getBoundingClientRect(); for (let i = 0; i < 2; i++) { const e = document.createElement('i'); e.className = 'ring'; e.style.cssText = `left:${x - r.left}px;top:${y - r.top}px`; b.append(e); e.animate([{ transform: 'scale(.3)', opacity: .9 }, { transform: `scale(${(1.6 + i * .8) * big})`, opacity: 0 }], { duration: 700 + i * 260, delay: i * 90, fill: 'both', easing: 'ease-out' }).onfinish = () => e.remove() }
    for (let i = 0; i < 7; i++) { const e = document.createElement('i'), a = -.5 - i * .35, v = (22 + Math.random() * 26) * big; e.className = 'drop'; e.style.cssText = `left:${x - r.left}px;top:${y - r.top}px`; b.append(e); e.animate([{ transform: 'scale(1)' }, { transform: `translate(${Math.cos(a) * v}px,${Math.sin(a) * v}px)`, offset: .45, easing: 'ease-in' }, { transform: `translate(${Math.cos(a) * v * 1.7}px,14px) scale(.4)`, opacity: .2 }], { duration: 480 + Math.random() * 180, easing: 'ease-out' }).onfinish = () => e.remove() }
  }
  async function throwDice(dice) {
    say(''); dies.forEach((d, i) => { d.hidden = !dice[i]; d.replaceChildren() }); const r = $('#bath').getBoundingClientRect(), H = Math.max(r.height + 60, 190);
    await Dice3D.throw({ dice: dice.map((v, i) => ({ v, to: dies[i] })), area: { x: r.left, y: r.top + r.height / 2 - H / 2, w: r.width, h: H }, size: 60, speed: fast ? 1.9 : 1, rest: 120, from: S.turn === view ? 'bottom' : 'top', onland: i => { dies[i].replaceChildren(Dice3D.still(dice[i])); const [x, y] = mid(dies[i]); Snd.play('splash'); ripple(x, y + 14) } });
    await wait(260);
  }
  async function banner(t, ms = 1500) { const b = $('#ban'); b.textContent = t; b.hidden = false; if (!calm) b.animate([{ transform: 'translateX(-100%)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' }); await wait(ms); b.hidden = true }
  function sparks(x, y) { if (calm) return; Snd.play('fire'); setTimeout(() => { for (let i = 0; i < 26; i++) { const d = document.createElement('i'), a = i / 26 * 6.283, r = 60 + Math.random() * 60; d.className = 'fw'; d.style.cssText = `left:${x}px;top:${y}px;background:${['#ffc93c', '#fff', '#ff6a4d'][i % 3]}`; document.body.append(d); d.animate([{ transform: 'none' }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r}px)`, opacity: 1, offset: .5 }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r + 40}px) scale(.3)`, opacity: 0 }], { duration: 1200, easing: 'ease-out' }).onfinish = () => d.remove() } }, 420) }

  async function show(ev) {
    const pays = ev.filter(e => e.t === 'pay'), before = [...shown];
    for (const e of ev) {
      if (e.t === 'roll') { await throwDice(e.dice); const s = e.dice.reduce((a, b) => a + b, 0); say(e.dice.length > 1 ? `合計 ${s}` : s + '!') }
      if (e.t === 'hit') {
        document.querySelectorAll(`[data-t="${e.s}"].on`).forEach(x => { x.classList.remove('lit'); void x.offsetWidth; x.classList.add('lit') });
        say(e.s + '番!', pays[0]?.i ? G.B[e.s].n : 'はずれ。湯銭を1枚ひろった'); await wait(350);
        const steal = pays.filter(p => p.from !== null), get = pays.filter(p => p.from === null);
        if (steal.length) { Snd.play(G.B[e.s].k === 'p' ? 'drum' : 'steal'); for (const p of steal) { const src = G.B[e.s].k === 'p' ? cash(p.from) : cash(p.from); await fly(src, cash(p.to), p.v, p.to, p.from) } }
        if (get.length) { if (!get[0].i) Snd.play('miss'); await Promise.all(get.map(p => fly((p.i && town(p.to).querySelector(`[data-t="${p.i}"]`)) || $('#bath'), cash(p.to), p.v, p.to, null))) }
        const diff = S.p.map((p, q) => [q, p.coins - before[q]]).filter(x => x[1]); shown = S.p.map(p => p.coins); diff.sort((a, b) => (b[0] === S.turn) - (a[0] === S.turn));
        say(e.s + '番 ' + (pays[0]?.i ? G.B[e.s].n : 'はずれ'), diff.map(([q, v]) => `${name(q)} ${v < 0 ? '−' + -v : '+' + v}`).join('<br>')); note = ''; await wait(S.p[S.turn].cpu ? 700 : 250);
      }
      if (e.t === 'built' || e.t === 'mark') {
        const x = (e.t === 'mark' ? G.L : G.B)[e.i]; shown = S.p.map(p => p.coins); draw(); Snd.play(e.t === 'mark' ? 'mark' : 'build');
        const el = town(e.q).querySelector(e.t === 'mark' ? (e.q === view ? `[data-l="${e.i}"]` : `.l:nth-child(${e.i + 1})`) : `[data-t="${e.i}"]`); el.classList.add('new', 'lit');
        note = `${x.n}を建てた!`; if (S.phase !== 'over') { const h = $('#pan'); h.innerHTML = `<div class="det">${use((e.t === 'mark' ? 'l' : 'b') + e.i)}<div><span class="d">${name(e.q)}が${x.n}を建てた!</span><p>${e.t === 'mark' ? LD[e.i] : desc(e.i, S.p[e.q])}</p></div></div>` }
        if (e.t === 'mark') { sparks(...mid(el)); await banner(`${name(e.q)}の名所「${x.n}」完成!`, 1500) } else await wait(S.p[e.q].cpu ? 1250 : 800); note = '';
      }
      if (e.t === 'last' && S.phase !== 'over') await banner('名所が4つそろった!この周でおしまい', 1800);
      if (e.t === 'again') { Snd.play('again'); await banner('ゾロ目でもう1回!', 1100) }
      if (e.t === 'turn') { Snd.play('turn'); dies.forEach(d => d.hidden = true); say('') }
    }
  }

  // ---- 進行 ----
  async function loop() {
    const id = ++game; shown = S.p.map(p => p.coins); $('#ov').hidden = true; sel = null; answer = null; note = ''; still(S.dice); say('');
    if (S.phase !== 'over' && S.count === 0) { view = Math.max(0, S.p.findIndex(p => !p.cpu)); draw(); panel(); await banner(`${name(S.turn)}からスタート!`, 1300) }
    while (S.phase !== 'over') {
      const p = S.p[S.turn]; if (!p.cpu && view !== S.turn) { sel = null; view = S.turn; draw(); panel(); await banner(`${p.name}さんの番。交代してね`, 1300) }
      let a; if (p.cpu) { if (S.phase === 'roll') { draw(); panel(); await wait(450) } else await wait(200); a = G.think(S, Math.random, { plan: p.plan, noise: .6 }) } else a = await ask();
      if (id !== game) return; const ev = G.act(S, a); mem.set('save', S.phase === 'over' ? null : S); draw(); if (!sel) panel(); await show(ev); if (id !== game) return; shown = S.p.map(p => p.coins); draw();
    }
    end();
  }
  function start() {
    Snd.unlock(); Snd.play('mark'); const { n, h } = cfg, off = 1 + Math.floor(Math.random() * 3), plan = Math.floor(Math.random() * 2);
    const order = [0, 1, 2, 3]; if (h === 1) for (let i = 1; i < 4; i++)order[i] = 1 + (i - 1 + off) % 3;
    S = G.create(order.slice(0, n).map((f, i) => ({ f, name: NAMES[f], cpu: i >= h, plan: 1 + (i + plan) % 2 })), Math.floor(Math.random() * n)); loop();
  }

  // ---- 友だちの部屋 ----
  const RULE = {
    create(seats) { const free = NAMES.map((_, f) => f).slice(seats.filter(s => !s.cpu).length), pl = Math.floor(Math.random() * 2); return G.create(seats.map((s, i) => { const f = s.cpu ? free.shift() : i; return { f, name: s.cpu ? NAMES[f] : s.name, cpu: s.cpu, plan: 1 + (i + pl) % 2 } }), Math.floor(Math.random() * seats.length)) },
    waiting: s => s.phase === 'over' ? [] : [s.turn], over: s => s.phase === 'over', limit: () => 60000,
    apply(s, p, a) { const ev = G.act(s, a); return ev.length ? ev : null }, cpu: s => G.think(s, Math.random, { plan: s.p[s.turn].plan, noise: .6 })
  };
  async function online() {
    T = HUB.table(RM, RULE); view = T.me; const id = ++game; $('#ov').hidden = true; let k = 0;
    for (; ;) {
      const m = await T.next(), my = ++k, first = !S; answer = null; S = m.S; if (first || m.jump) shown = S.p.map(p => p.coins);
      if (first || m.jump) { still(S.dice); draw(); panel(); if (first && !S.count) { Snd.play('mark'); await banner(`${name(S.turn)}からスタート!`, 1300) } } else { draw(); if (!sel) panel(); await show(m.ev) }
      shown = S.p.map(p => p.coins); draw(); if (S.phase === 'over') return end(); if (!T.idle()) continue;
      if (S.turn === T.me) ask().then(a => my === k && (panel(), T.send(a))); else if (!sel) panel();
    }
  }

  // ---- 表紙・遊び方・結果 ----
  const scene = () => `<div class="pic"><svg style="inset:0;width:100%;height:100%" viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice"><path d="M-20 150L70 40L150 130L240 20L420 160V200H-20z" fill="#a9ded8"/><path d="M70 40l-22 27q12 -5 18 3q9 -8 20 1q6 -5 9 -3zM240 20l-30 37q14 -5 24 4q12 -9 24 2q9 -7 14 -3z" fill="#fff"/><path d="M-20 160q110 -50 210 -14t230 -8v70H-20z" fill="#fff"/><path d="M-20 178q120 -26 220 -4t220 -6v40H-20z" fill="#35c0b6"/><path d="M-20 178q120 -26 220 -4t220 -6v5q-120 -4 -220 7t-220 4z" fill="#bff5ec"/>${[['l3', 160, 52, 100], ['l2', 268, 66, 76], ['b11', 78, 82, 82], ['b3', 14, 106, 62], ['l1', 336, 98, 62], ['l0', 226, 122, 80], ['b2', 132, 122, 52]].map(([i, x, y, w]) => `<use href="#${i}" x="${x}" y="${y}" width="${w}" height="${w * .867}"/>`).join('')}<use href="#f0" x="60" y="140" width="44" height="44"/><use href="#f2" x="112" y="146" width="38" height="38"/><use href="#f1" x="308" y="140" width="42" height="42"/><use href="#f3" x="182" y="146" width="36" height="36"/><path d="M50 184q60 -8 180 0t140 -4v24H50z" fill="#35c0b6"/></svg></div>`;
  const how = `<div class="card"><h2>遊び方</h2><div class="how"><div><span class="die">${face(4)}</span><p><b>サイコロを振る。</b>出た目と同じ番号のお店からコインが入る</p></div><div>${use('b2')}<p><b>お店を1つ建てる。</b>番号がふえるほど当たりやすい。同じお店は2軒まで</p></div><div>${use('l3')}<p><b>名所を4つ建てたら勝ち。</b>建てるたびに特別な力がつく</p></div></div></div>`;
  function title() {
    game++; const sv = mem.get('save'), seg = (k, a, f) => `<div class="seg">${a.map(v => `<button data-c="${k}" data-v="${v}" aria-pressed="${cfg[k] === v}">${f(v)}</button>`).join('')}</div>`, o = $('#ov'); o.hidden = false;
    o.innerHTML = `<div class="in"><h1>湯けむり<br>ダイスタウン</h1>${scene()}${sv ? '<button class="btn" data-o="load">つづきから遊ぶ</button>' : ''}<button class="btn y" data-o="start" style="min-height:62px;font-size:22px">はじめる</button><div class="card"><div class="lab" style="margin-top:0">町の数</div>${seg('n', [2, 3, 4], v => v + '人')}<div class="lab">この端末で遊ぶ人(のこりはコンピューター)</div>${seg('h', [1, 2, 3, 4].slice(0, cfg.n), v => v === 1 ? '自分だけ' : v + '人')}</div>${how}</div>`;
  }
  function help() {
    const o = $('#ov'); o.hidden = false; o.scrollTop = 0; const row = (s, c, i, n, d, k) => `<div>${use(s)}<p><b><u style="--k:${COL[k]}">${i}</u>${n}</b><br>${d}</p><span class="c">${coin}${c}</span></div>`;
    o.innerHTML = `<div class="in"><button class="btn y" data-o="close">ゲームにもどる</button>${how}<div class="card list"><h2>名所</h2>${G.L.map((l, i) => row('l' + i, l.c, '名所', l.n, LD[i], 'l')).join('')}</div><div class="card list"><h2>お店</h2>${G.B.slice(1).map((b, i) => row('b' + (i + 1), b.c, i + 1, b.n, desc(i + 1), b.k)).join('')}</div><div class="card"><h2>こまかいルール</h2><p style="font-size:15px">最初はみかん畑とまんじゅう屋が1軒ずつ。自分の番でお金がまったく動かなかったら、湯銭を1枚ひろえます。先に始める人が得をしないように、だれかが名所を4つそろえても、その周の最後の人まで番が回ります。2人以上そろったら、コインが多い人の勝ち。あとの番の人ほど、最初のコインが少し多めです。</p></div><button class="btn y" data-o="close">ゲームにもどる</button></div>`;
  }
  function end() {
    const me = T ? T.me : S.p.findIndex(p => !p.cpu), w = S.win, won = humans() > 1 || w.includes(me), o = $('#ov'), names = w.map(name).join('と'); o.hidden = false; o.scrollTop = 0; Snd.play(won ? 'win' : 'lose');
    const ord = S.p.map((p, q) => q).sort((a, b) => w.includes(b) - w.includes(a) || S.p[b].l.filter(Boolean).length - S.p[a].l.filter(Boolean).length || S.p[b].coins - S.p[a].coins);
    o.innerHTML = `<div class="in"><h1>${w.length > 1 ? names + 'の引き分け!' : names + 'の勝ち!'}</h1>${scene()}<div class="card"><h2>${S.round}周で決着</h2>${ord.map(q => `<div class="res ${w.includes(q) ? 'w' : ''}">${use('f' + S.p[q].f)}<b>${name(q)}</b><span>${S.p[q].l.map((x, i) => use('l' + i, x ? '' : 'no')).join('')}</span><div class="cash">${coin}${S.p[q].coins}</div></div>`).join('')}</div>${T && !RM.host ? '<p style="text-align:center">次は部屋を作った人がえらぶよ</p>' : '<button class="btn y" data-o="start" style="min-height:62px;font-size:22px">もう1回遊ぶ</button>'}<button class="btn" data-o="title">${!T ? '人数を変える' : RM.host ? 'ほかのゲーム' : '部屋にもどる'}</button></div>`;
    if (won) for (let i = 0; i < 6; i++)setTimeout(() => { if (!o.hidden) sparks(innerWidth * (.15 + Math.random() * .7), innerHeight * (.15 + Math.random() * .4)) }, i * 500);
  }
  $('#ov').onclick = e => {
    const c = e.target.closest('[data-c]'), o = e.target.closest('[data-o]')?.dataset.o; Snd.unlock();
    if (c) { cfg[c.dataset.c] = +c.dataset.v; cfg.h = Math.min(cfg.h, cfg.n); mem.set('cfg', cfg); Snd.play('tap'); const y = $('#ov').scrollTop; title(); $('#ov').scrollTop = y }
    if (T && o === 'start') return RM.again(); if (T && o === 'title') return RM.exit();
    if (o === 'start') start(); if (o === 'title') title(); if (o === 'close') { Snd.play('tap'); $('#ov').hidden = true } if (o === 'load') { S = mem.get('save'); view = Math.max(0, S.p[S.turn].cpu ? S.p.findIndex(p => !p.cpu) : S.turn); loop() }
  };
  $('#help').onclick = help; $('#quit').onclick = () => T ? RM.exit() : title();
  $('#snd').onclick = () => { Snd.toggle(); draw() }; $('#fast').onclick = () => { fast = !fast; mem.set('fast', fast); draw() };
  if (RM) online(); else title();
}
