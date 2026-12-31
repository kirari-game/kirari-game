// 画面と進行。Game(ルール)が返す「起きたこと」を順番に演出する。
{
  const HUB = (() => { try { return window.parent !== window && window.parent.Hiroba || null } catch { return null } })(), RM = HUB && HUB.enter(window); let T = null; // T=友だちの部屋の卓
  const G = Game, A = Art, $ = s => document.querySelector(s), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const mem = { get(k) { try { return JSON.parse(localStorage.getItem('yagi-' + k)) } catch { return null } }, set(k, v) { try { localStorage.setItem('yagi-' + k, JSON.stringify(v)) } catch { } } };
  let S = null, answer = null, game = 0, fast = !!mem.get('fast'), cfg = mem.get('cfg') || { n: 3, h: 1 };
  const sp = () => fast ? .5 : 1, wait = ms => { const id = game; return new Promise(r => setTimeout(() => { if (id === game) r() }, ms * sp())) };
  const humans = () => S.p.filter(p => !p.cpu).length, mine = q => T ? q === T.me : !S.p[q].cpu;
  const name = q => T ? q === T.me ? 'あなた' : S.p[q].name : S.p[q].cpu || humans() > 1 ? S.p[q].name : 'あなた';
  const col = q => A.G[S.p[q].f].c, pct = x => Math.round(x * 100) + '%', kmax = S => G.stuck(S);

  // ---- 山 ----
  const B = $('#bd'); let M = null, view = {}; // view = いま画面にいるヤギ {`席-がけ`: {el, h}}
  const bx = document.createElement('div'); B.append(bx);
  function layout() {
    if (!S) return; const w = B.clientWidth, h = B.clientHeight, by = h - 53, rh = Math.min(38, (by - 40) / (13 + .35)), cw = w / 11, gs = Math.min(cw * 1.5, rh * 1.85, 58); M = { w, h, by, rh, cw, gs }; view = {};
    bx.innerHTML = `<svg width="${w}" height="${h}" style="position:absolute;inset:0">${A.sky(w, h)}</svg><div class="cd" style="top:${h * .16}px">${A.cloud}</div><div class="cd" style="top:${h * .34}px;width:80px;animation-duration:85s;animation-delay:-40s">${A.cloud}</div><svg width="${w}" height="${h}" style="position:absolute;inset:0">${G.COLS.map(c => A.cliff(c, { cw, rh, by, len: G.LEN[c] })).join('')}${A.ground(w, h, by)}</svg>` +
      G.COLS.map(c => `<div class="sg" data-s="${c}" style="left:${(c - 2) * cw + 1}px;width:${cw - 2}px;top:${h - 45}px">${c}<small>${pct(G.RATE[c])}</small></div>`).join('') + '<div id="mk"></div><div id="gs"></div>';
    sync();
  }
  const X = c => (c - 1.5) * M.cw, Y = h => M.by - h * M.rh, place = (c, h) => `translate(${X(c) - M.gs / 2}px,${Y(h) - M.gs * .96 + 1}px)`;
  function make(q, c, h, mood) { const el = document.createElement('div'); el.className = 'g'; el.style.cssText = `width:${M.gs}px;height:${M.gs}px;--k:${col(q)};transform:${place(c, h)}`; el.innerHTML = `<div class="in">${A.goat(S.p[q].f, mood)}</div>`; $('#gs').append(el); return view[q + '-' + c] = { el, h, q, c, mood } }
  const mood = (g, m) => { if (g.mood !== m) { g.mood = m; g.el.querySelector('.in').innerHTML = A.goat(S.p[g.q].f, m) } }, zed = g => g.el.style.zIndex = 50 - g.h + (g.el.classList.contains('run') ? 40 : 0);
  // 今の状態に画面を合わせる
  function sync() {
    if (!M) return; const want = {}, mk = [];
    S.p.forEach((p, q) => G.COLS.forEach(c => { const o = S.own[c], run = q === S.turn && S.phase !== 'over' && c in S.run; if (o >= 0 && o !== q) return; const h = o === q ? G.LEN[c] : run ? S.run[c] : p.at[c]; if (h > 0) want[q + '-' + c] = { q, c, h, run, top: o === q }; if (run && p.at[c]) mk.push(`<i class="peg" style="--k:${col(q)};left:${X(c)}px;top:${Y(p.at[c])}px"></i>`) }));
    for (const k in view) if (!want[k]) { view[k].el.remove(); delete view[k] }
    for (const k in want) { const w = want[k], g = view[k] || make(w.q, w.c, w.h, ''); g.h = w.h; g.el.style.transform = place(w.c, w.h); g.el.classList.toggle('run', w.run); mood(g, w.top ? 'yay' : w.run || S.turn === w.q ? '' : 'zz'); zed(g) }
    G.COLS.forEach(c => { const o = S.own[c], cl = B.querySelector(`.cl[data-c="${c}"]`), sg = B.querySelector(`[data-s="${c}"]`); for (const e of [cl, sg]) { e.classList.toggle('own', o >= 0); if (o >= 0) e.style.setProperty('--k', col(o)) } if (o >= 0) mk.push(flagAt(c, S.p[o].f)) });
    $('#mk').innerHTML = mk.join('');
  }
  const flagAt = (c, f) => `<div class="top" style="left:${X(c) - M.cw * .52}px;top:${Y(G.LEN[c]) - M.rh * 1.95}px;width:${M.cw * .8}px">${A.flag(f)}</div>`;

  function bars(now = S.turn) {
    $('#round').textContent = S.last >= 0 ? 'さいごの周' : S.round + '周目'; $('#fast').textContent = fast ? 'はやい' : 'ふつう'; $('#snd').textContent = Snd.on ? '音あり' : '音なし';
    $('#ppl').className = 'n' + S.p.length; $('#ppl').innerHTML = S.p.map((p, q) => { const n = G.flags(S, q); return `<div class="pp ${q === now && S.phase !== 'over' ? 'now' : ''}" data-q="${q}" style="--k:${col(q)}">${A.face(p.f)}<div><b>${name(q)}</b><span class="fs">${Array.from({ length: Math.max(3, n) }, (_, i) => i < n ? A.flag(p.f) : '<i></i>').join('')}</span></div>${p.carrot ? A.carrot() : ''}</div>` }).join('');
  }
  function meter() { // 左の空: 落ちる確率。右の空: あと何匹うごけるか
    const r = $('#risk'), n = $('#num'), p = S.p[S.turn], k = Object.keys(S.run).length, on = S.phase !== 'over'; r.hidden = n.hidden = !on; if (!on) return; const x = G.risk(S);
    r.className = 'box' + (p.carrot ? ' safe' : x >= .35 ? ' hot' : ''); r.innerHTML = kmax(S) ? '3匹とも<b>頂上!</b>' : `いま振ると<b>${pct(x)}</b>${p.carrot ? 'ニンジン消費' : 'で落ちる'}`;
    n.innerHTML = `${k < 3 ? 'うごけるのは<br>あと' + (3 - k) + '匹' : 'うごけるのは<br>この3匹だけ'}<span>${[0, 1, 2].map(i => A.goat(p.f, '', i < k ? '' : 'no')).join('')}</span>`;
  }

  // ---- 下の操作パネル ----
  const say = (h, f = S.p[S.turn].f, m = '') => $('#msg').innerHTML = A.face(f, m) + `<p>${h}</p>`;
  const DI = v => `<i>${Dice3D.img(v)}</i>`;
  const tray = () => { $('#act').className = ''; $('#act').innerHTML = `<div class="tray">${'<div class="sl"></div>'.repeat(4)}</div>` };
  function cards(live) { // 分け方の札
    const d = S.dice, left = c => { const n = G.LEN[c] - G.pos(S, c); return n }, line = (a, b, ok, times) => { const c = d[a] + d[b], own = S.own[c] >= 0, h = G.pos(S, c); return `<div class="ln ${ok ? '' : 'x'}">${DI(d[a])}${DI(d[b])}<span>${c}<small>${ok ? (left(c) <= times ? '頂上へ!' : `あと${left(c)}歩`) : own || h >= G.LEN[c] ? '旗がある' : '3匹まで'}</small></span></div>` };
    $('#act').className = S.opts.length > 3 ? 'o6' : S.opts.length > 2 ? 'o3' : '';
    if (S.opts.length > 3) { // 札が多いときは、登れる番号だけを小さく並べ、サイコロは上に出す
      $('#msg').innerHTML = `<span class="dd">${d.map(DI).join('')}</span><p>${live ? '<b>どの番号を登る?</b>' : `${name(S.turn)}が考え中`}</p>`;
      $('#act').innerHTML = S.opts.map((o, i) => { const cs = [...new Set(o.cs)]; return `<button class="op" data-i="${i}" ${live ? '' : 'disabled'}>${cs.join('と')}<small>あと${cs.map(left).join('・')}歩</small></button>` }).join('');
    } else $('#act').innerHTML = S.opts.map((o, i) => { const s = d[o.i[0]] + d[o.i[1]], t = d[o.i[2]] + d[o.i[3]]; return `<button class="op" data-i="${i}" ${live ? '' : 'disabled'}>${line(o.i[0], o.i[1], o.cs.includes(s), 1)}${line(o.i[2], o.i[3], o.cs.includes(t) && (s !== t || o.cs.length > 1), 1)}</button>` }).join('');
    const seen = new Set(); let h = ''; S.opts.forEach(o => o.mv.forEach(([c, , t]) => { const k = c + '-' + t; if (seen.has(k)) return; seen.add(k); h += `<i class="tg" style="left:${X(c) - M.cw * .4}px;top:${Y(t) - M.rh * .85}px;width:${M.cw * .8}px;height:${M.rh * .85}px"></i>`; B.querySelector(`[data-s="${c}"]`).classList.add('on') })); $('#mk').insertAdjacentHTML('beforeend', h);
  }
  const clearMarks = () => { B.querySelectorAll('.tg').forEach(e => e.remove()); B.querySelectorAll('.sg.on').forEach(e => e.classList.remove('on')) };
  function panel() {
    const q = S.turn, p = S.p[q], me = !!answer, k = Object.keys(S.run).length; meter();
    if (S.phase === 'pick') { say(me ? '<b>どっちに分けて登る?</b><br>サイコロ2個の合計が、登るがけの番号だよ' : `<b>${name(q)}</b>が登り方を考えているよ`); cards(me); return }
    if (!me) { say(`<b>${name(q)}の番</b><br>${k ? 'もっと登る? それとも休む?' : 'サイコロを振るよ'}`); if (!$('#act .op')) tray(); return }
    $('#act').className = ''; const up = Object.keys(S.run).filter(c => S.run[c] >= G.LEN[c]);
    if (!k) { say(`<b>${humans() > 1 && !T ? p.name + 'さん' : 'あなた'}の番!</b><br>${S.last >= 0 ? `さいごの番! ${name(S.last)}の旗の数を追いこそう` : 'サイコロ4個を2個ずつに分けて、がけを登るよ'}`); $('#act').innerHTML = '<button class="btn y" data-a="roll" style="font-size:24px">サイコロを振る</button>'; return }
    const st = kmax(S), lose = p.carrot ? '登れない目でも、ニンジンで1回セーフ' : `登れない目が出ると、${k > 1 ? k + '匹とも' : ''}この番の分だけ落ちる`;
    say(st ? '<b>3匹とも頂上に着いた!</b><br>休むと旗が立つよ' : up.length ? `<b>${up.join('と')}の頂上に着いた!</b><br>ここで休むと旗が立つよ` : `<b>もっと登る? ここで休む?</b><br>${lose}`);
    $('#act').innerHTML = `<button class="btn" data-a="stop">ここで休む<small>${up.length ? `旗を${up.length}本立てる` : '登った場所を守る'}${p.carrot ? '' : '<br>ニンジンを1本拾う'}</small></button><button class="btn y" data-a="roll" ${st ? 'disabled' : ''}>もう1回振る<small>${st ? 'もう登れないよ' : `${p.carrot ? 'ニンジンを使う' : '落ちる'}確率 ${pct(G.risk(S))}`}</small></button>`;
  }
  $('#act').onclick = e => {
    const b = e.target.closest('[data-a],[data-i]'); if (!b || b.disabled || !answer) return; Snd.unlock(); Snd.play(b.dataset.i ? 'pick' : 'tap'); const f = answer; answer = null; $('#act').querySelectorAll('button').forEach(x => x.disabled = true); f(b.dataset.i ? { t: 'pick', i: +b.dataset.i } : { t: b.dataset.a });
  };
  const ask = () => new Promise(r => { answer = r; panel() });

  // ---- 演出 ----
  const done = a => new Promise(r => { a.onfinish = a.oncancel = r; setTimeout(r, 2600) });
  function bits(x, y, n, o = {}) { // 土けむり・葉っぱ・紙ふぶき
    if (calm) return; for (let i = 0; i < n; i++) { const e = document.createElement('i'), a = (o.up ? -1.57 : Math.random() * 6.28) + (Math.random() - .5) * (o.w || 1.6), v = (o.v || 34) * (.4 + Math.random()), s = (o.s || 8) * (.6 + Math.random() * .8); e.className = 'pt'; e.style.cssText = `left:${x - s / 2}px;top:${y - s / 2}px;width:${s}px;height:${o.f ? s * .55 : s}px;border-radius:${o.f ? '2px' : '50%'};background:${o.c[i % o.c.length]}`; document.body.append(e); e.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${Math.cos(a) * v}px,${Math.sin(a) * v}px) rotate(200deg)`, opacity: 1, offset: .45, easing: 'ease-in' }, { transform: `translate(${Math.cos(a) * v * 1.5}px,${Math.sin(a) * v + (o.g ?? 26)}px) rotate(420deg) scale(.4)`, opacity: 0 }], { duration: (o.t || 620) * (.7 + Math.random() * .6), easing: 'ease-out' }).onfinish = () => e.remove() }
  }
  const at = (c, h) => { const r = B.getBoundingClientRect(); return [r.left + X(c), r.top + Y(h)] };
  async function hop(g, c, to, big) { // 足場から足場へ、しゃがむ→とぶ→着地
    const from = g.h, y0 = (to - from) * M.rh, up = M.rh * (big ? 1.1 : .55), D = (big ? 520 : 340) * sp(), inn = g.el.querySelector('.in'); g.h = to; zed(g); g.el.style.transform = place(c, to); Snd.play(big ? 'leap' : 'hop', to); if (calm) return wait(200);
    g.el.classList.add('hop'); inn.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16,.78)', offset: .16 }, { transform: 'scale(.9,1.14) rotate(-9deg)', offset: .4 }, { transform: 'scale(1) rotate(5deg)', offset: .82 }, { transform: 'scale(1.18,.78)', offset: .92 }, { transform: 'scale(1)' }], { duration: D });
    const P = [0, .16, .35, .55, .75, .88, 1].map(t => { const k = Math.max(0, Math.min(1, (t - .16) / .72)), e = k * (2 - k), y = y0 * (1 - e) - Math.sin(Math.PI * k) * up; return { transform: `${place(c, to)} translateY(${y}px)`, offset: t } }); await done(g.el.animate(P, { duration: D })); g.el.classList.remove('hop'); const [x, y] = at(c, to); bits(x, y, 4, { c: ['#fff', '#a8e23f'], v: 13, s: 6, g: 4, t: 380 });
  }
  async function fly(fromEl, q, html) { const a = fromEl.getBoundingClientRect ? fromEl.getBoundingClientRect() : fromEl, b = $(`.pp[data-q="${q}"] .fc`).getBoundingClientRect(), e = document.createElement('div'); e.className = 'fly'; e.innerHTML = html; document.body.append(e); await done(e.animate([{ transform: `translate(${a.left}px,${a.top}px) scale(.3)` }, { transform: `translate(${a.left}px,${a.top - 44}px) scale(1.5) rotate(-14deg)`, offset: .35 }, { transform: `translate(${b.left + 12}px,${b.top + 6}px) scale(.8) rotate(360deg)` }], { duration: 780 * sp(), easing: 'ease-in-out' })); e.remove() }
  async function banner(t, k = '', ms = 1300) { const b = $('#ban'); b.textContent = t; b.className = 'd ' + k; b.hidden = false; if (!calm) b.animate([{ transform: 'translateX(-100%) skewX(-8deg)' }, { transform: 'none' }], { duration: 240, easing: 'ease-out' }); await wait(ms); b.hidden = true }
  const shake = (n = 6) => calm || B.animate([0, -n, n, -n * .6, n * .6, 0].map(x => ({ transform: `translate(${x}px,${Math.abs(x) / 2}px)` })), { duration: 330 });
  const goats = (q, run) => Object.keys(run).map(c => view[q + '-' + c]).filter(Boolean);

  async function show(ev) {
    for (const e of ev) {
      if (e.t === 'roll') {
        tray(); say(`<b>${name(e.q)}</b>がサイコロを振った!`, S.p[e.q].f); const sl = [...document.querySelectorAll('.sl')], r = B.getBoundingClientRect(), H = Math.min(r.height * .62, 330);
        await Dice3D.throw({ dice: e.dice.map((v, i) => ({ v, to: sl[i] })), area: { x: r.left + 8, y: r.bottom - H - 6, w: r.width - 16, h: H }, size: 62, speed: (fast ? 1.9 : 1.15) * (mine(e.q) ? 1 : 1.45), rest: mine(e.q) ? 160 : 60, from: mine(e.q) ? 'bottom' : 'top', onland: i => sl[i].replaceChildren(Dice3D.still(e.dice[i])) }); await wait(ev.length > 1 ? 450 : mine(e.q) ? 150 : 50);
      }
      if (e.t === 'move') {
        document.querySelectorAll('.op').forEach(b => { const o = shownOpts[+b.dataset.i]; b.classList.add(o && o.mv.map(m => m[0]).join() === e.mv.map(m => m[0]).join() ? 'hit' : 'no') }); await wait(mine(e.q) ? 160 : 420); clearMarks();
        for (const [c, f, t] of e.mv) { let g = view[e.q + '-' + c]; if (!g) { g = make(e.q, c, 0, ''); const [x, y] = at(c, 0); bits(x, y, 6, { c: ['#a8e23f', '#fff'], v: 20, up: 1 }) } g.el.classList.add('run'); mood(g, ''); await hop(g, c, t, t - f > 1); if (t >= G.LEN[c]) { mood(g, 'yay'); Snd.play('turn'); const [x, y] = at(c, t); bits(x, y - 20, 14, { c: ['#ffd02e', '#fff', '#35c3ff'], v: 46, up: 1, w: 2.4 }); say(`<b>${c}の頂上に着いた!</b><br>休めば旗が立つ。落ちたらやり直し…`); await wait(550) } }
        await wait(120);
      }
      if (e.t === 'saved') { // 足場がくずれる → ニンジンにかみついて止まる
        const gs = goats(e.q, S.run); say('<b>登れるがけがない!</b>', undefined, 'eek'); Snd.play('crack'); shake(); gs.forEach(g => mood(g, 'eek')); await wait(420); Snd.play('save'); gs.forEach(g => { const c = document.createElement('div'); c.style.cssText = `position:absolute;right:-26%;top:22%;width:46%`; c.innerHTML = A.carrot(); g.el.append(c); setTimeout(() => c.remove(), 1700 * sp()); if (!calm) g.el.querySelector('.in').animate([{ transform: 'none' }, { transform: `translateY(${M.rh * .7}px) rotate(38deg)`, offset: .2 }, { transform: `translateY(${M.rh * .5}px) rotate(-16deg)`, offset: .5 }, { transform: 'translateY(-10px) rotate(6deg)', offset: .85 }, { transform: 'none' }], { duration: 1100 * sp() }) }); await banner('ニンジンでふみとどまった!', 'o', 1450); say('<b>セーフ!</b> ニンジンを使ったよ。次に登れない目が出たら落ちる…');
      }
      if (e.t === 'fall') {
        const gs = goats(e.q, e.run), p = S.p[e.q]; say('<b>登れるがけがない!</b>', p.f, 'eek'); Snd.play('crack'); shake(4); gs.forEach(g => { mood(g, 'eek'); if (!calm) g.el.querySelector('.in').animate([-7, 7, -7, 7, 0].map(d => ({ transform: `rotate(${d}deg)` })), { duration: 420 * sp() }) }); await wait(480); Snd.play('fall');
        await Promise.all(gs.map((g, i) => { const to = p.at[g.c], d = (to - g.h) * -M.rh, n = Math.ceil(d / M.rh / 3) || 1, K = [{ transform: place(g.c, g.h) + ' translateY(0) rotate(0)' }]; if (calm) return; K.push({ transform: place(g.c, g.h) + ` translateY(-16px) rotate(-20deg)`, offset: .14, easing: 'ease-in' }); for (let j = 1; j <= n; j++) { const y = d * j / n, side = (j % 2 ? 1 : -1) * M.cw * .3; K.push({ transform: place(g.c, g.h) + ` translate(${j === n ? 0 : side}px,${y}px) rotate(${360 * j}deg)`, offset: .14 + .86 * Math.sqrt(j / n) }) } const D = (620 + d * 1.5) * sp(); for (let j = 0; j < n; j++) setTimeout(() => { const [x, y] = at(g.c, g.h); bits(x, y + d * (j + .5) / n, 5, { c: ['#8672dd', '#4c3a9c', '#fff'], v: 26, s: 9 }) }, D * (.2 + .7 * j / n)); return done(g.el.animate(K, { duration: D, delay: i * 70, fill: 'forwards' })).then(() => { const [x, y] = at(g.c, to); Snd.play('thud'); bits(x, y, 8, { c: ['#fff', '#ffd3c4'], v: 26, up: 1, w: 3 }) }) })); shake(5);
        for (const g of gs) { g.el.getAnimations().forEach(a => a.cancel()); g.h = p.at[g.c]; g.el.classList.remove('run'); if (!g.h) { g.el.remove(); delete view[g.q + '-' + g.c] } else g.el.style.transform = place(g.c, g.h) } $('#mk').querySelectorAll('.peg').forEach(x => x.remove());
        await banner(gs.length ? `${name(e.q)}のヤギが落ちた!` : `${name(e.q)}は登れなかった`, 'r', 1150);
      }
      if (e.t === 'camp') {
        const gs = goats(e.q, e.run), f = S.p[e.q].f; say(`<b>${name(e.q)}はここで休む</b><br>登った場所を守ったよ`, f, 'zz'); Snd.play('camp'); gs.forEach(g => { g.el.classList.remove('run'); mood(g, 'zz'); const [x, y] = at(g.c, g.h); bits(x + 8, y - 6, 7, { c: ['#a8e23f', '#5fd35f'], v: 22, up: 1, s: 7 }); if (!calm) g.el.querySelector('.in').animate([{ transform: 'none' }, { transform: 'scale(1.14,.82)' }, { transform: 'scale(.97,1.04)' }, { transform: 'none' }], { duration: 460 }) }); $('#mk').querySelectorAll('.peg').forEach(x => x.remove());
        if (gs[0] && !had) { await fly(gs[0].el, e.q, A.carrot()); bars(e.q) } else await wait(420);
        for (const c of e.won) {
          Snd.play('flag'); const cl = B.querySelector(`.cl[data-c="${c}"]`), sg = B.querySelector(`[data-s="${c}"]`); for (const x of [cl, sg]) { x.style.setProperty('--k', col(e.q)); x.classList.add('own') } $('#mk').insertAdjacentHTML('beforeend', flagAt(c, f)); const fl = $('#mk').lastElementChild; if (!calm) fl.animate([{ transform: `translateY(${M.rh * 1.5}px) scale(.2)` }, { transform: 'translateY(-12px) scale(1.25)', offset: .6 }, { transform: 'none' }], { duration: 620 * sp() }); bars(e.q);
          const [x, y] = at(c, G.LEN[c]); bits(x, y - 20, 34, { c: [A.G[f].c, '#ffd02e', '#fff', '#c4f24f'], v: 90, up: 1, w: 3, f: 1, g: 90, t: 1300, s: 11 }); const g = view[e.q + '-' + c]; if (g) mood(g, 'yay');
          for (const k in view) { const o = view[k]; if (o.c === c && o.q !== e.q) { mood(o, 'eek'); delete view[k]; const a = o.el.animate([{ transform: place(c, o.h) }, { transform: place(c, o.h) + ' translate(18px,-26px) rotate(20deg)', offset: .3 }, { transform: place(c, o.h) + ` translate(46px,${M.h}px) rotate(300deg)` }], { duration: 1000 * sp(), easing: 'ease-in', fill: 'forwards' }); done(a).then(() => o.el.remove()) } }
          await banner(`${name(e.q)}が${c}の頂上に旗を立てた!`, '', 1500);
        }
      }
      if (e.t === 'last' && S.phase !== 'over') { Bgm.heat(1); await banner(`${name(e.q)}の旗が3本! この周でおしまい`, 'o', 1900) }
      if (e.t === 'turn') { bars(); sync(); $('#act').innerHTML = ''; panel(); if (mine(e.q)) { Snd.play('turn'); if (humans() < 2 || T) await banner('あなたの番!', '', 700) } else await wait(250) }
    }
  }
  let shownOpts = [], had = 0; // 札に出ている登り方 / 休む前にニンジンを持っていたか
  const before = () => { if (S.phase === 'pick') shownOpts = S.opts; had = S.p[S.turn].carrot };

  // ---- 進行 ----
  function open() { $('#ov').hidden = true; answer = null; $('#ban').hidden = true; $('#act').innerHTML = ''; layout(); bars(); panel(); if (!S.rolls && !answer) tray(); Bgm.heat(S.last >= 0 ? 1 : 0) }
  async function loop() {
    const id = ++game; Dice3D.stop(); open(); if (!S.count && !S.rolls && S.phase === 'roll') { await banner(`${name(S.turn)}からスタート!`, '', 1100) }
    while (S.phase !== 'over') {
      const p = S.p[S.turn]; let a; if (!p.cpu && humans() > 1 && !S.rolls) await banner(`${p.name}さんの番。交代してね`, '', 1100);
      if (p.cpu) { panel(); await wait(S.phase === 'pick' ? 420 : S.rolls ? 380 : 200); a = G.think(S, Math.random, { k: p.k }) } else a = await ask();
      if (id !== game) return; before(); const ev = G.act(S, a); mem.set('save', S.phase === 'over' ? null : S); await show(ev); if (id !== game) return; bars(); sync();
    }
    end();
  }
  const cast = seats => { const bold = [.8, 1, 1.25].sort(() => Math.random() - .5); return seats.map((s, i) => ({ f: i, name: s.cpu || !s.name ? A.G[i].n : s.name, cpu: s.cpu, k: bold[i % 3] })) };
  function start() { Snd.unlock(); const { n, h } = cfg; S = G.create(cast(Array.from({ length: n }, (_, i) => ({ cpu: i >= h }))), Math.floor(Math.random() * n)); loop() }

  // ---- 友だちの部屋 ----
  const RULE = {
    create: seats => G.create(cast(seats), Math.floor(Math.random() * seats.length)), waiting: s => s.phase === 'over' ? [] : [s.turn], over: s => s.phase === 'over', limit: () => 45000,
    apply(s, p, a) { const ev = G.act(s, a); return ev.length ? ev : null }, cpu: s => G.think(s, Math.random, { k: s.p[s.turn].k })
  };
  async function online() {
    T = HUB.table(RM, RULE); const id = ++game; $('#ov').hidden = true; let k = 0;
    for (; ;) {
      const m = await T.next(), my = ++k, first = !S; answer = null; if (first || m.jump) { S = m.S; open(); if (first && !S.count && !S.rolls) await banner(`${name(S.turn)}からスタート!`, '', 1100) } else { before(); clearMarks(); S = m.S; await show(m.ev); bars(); sync() }
      if (S.phase === 'over') return end(); if (!T.idle()) continue;
      if (S.turn === T.me) ask().then(a => my === k && T.send(a)); else { panel(); await wait(S.p[S.turn].cpu ? S.phase === 'pick' ? 420 : 380 : 0) }
    }
  }

  // ---- 表紙・遊び方・結果 ----
  const scene = () => { const W = 440, H = 250, rh = 12.5, cw = 40, by = 226, put = (f, c, h, s = 54, m = '') => `<g transform="translate(${(c - 1.5) * cw - s / 2},${by - h * rh - s * .95}) scale(${s / 100})">${A.body(f, m)}</g>`, fl = (f, c) => `<svg x="${(c - 1.5) * cw - 26}" y="${by - G.LEN[c] * rh - 42}" width="28" height="42">${A.flag(f)}</svg>`; return `<div class="pic"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice">${A.sky(W, H)}${G.COLS.map(c => A.cliff(c, { cw, rh, by, len: G.LEN[c] })).join('')}${A.ground(W, H, by)}${fl(0, 7)}${put(0, 7, 13, 60, 'yay')}${put(1, 5, 6)}${put(2, 9, 7)}${put(3, 11, 3, 54, 'eek')}${put(2, 3, 5)}</svg></div>` };
  const how = () => `<div class="card"><h2>遊び方</h2><div class="how"><div><div class="pi"><div class="q"><i>${Dice3D.img(5)}</i><i>${Dice3D.img(3)}</i>8<i>${Dice3D.img(2)}</i><i>${Dice3D.img(4)}</i>6</div></div><p><b>4個を2個ずつに分ける</b><br>合計が8と6なら、8のがけと6のがけを1歩ずつ登る</p></div><div><div class="pi">${A.goat(0)}</div><p><b>1回にうごけるのは3匹まで</b><br>3匹がうごいたあとは、その3つの番号しか登れない</p></div><div><div class="pi" style="background:#8672dd">${A.goat(1, 'eek')}</div><p><b>登れない目が出たら落ちる</b><br>この番に登った分だけなくなって、番が終わる</p></div><div><div class="pi" style="background:#c4f24f">${A.goat(2, 'zz')}${A.carrot()}</div><p><b>休めば、登った場所を守れる</b><br>ニンジンも1本拾う。登れない目が出ても、1回だけ助かる</p></div><div><div class="pi">${A.flag(0)}${A.flag(0)}${A.flag(0)}</div><p><b>頂上に旗を3本立てたら勝ち</b><br>旗が立ったがけは、もうだれも登れない</p></div></div></div>`;
  const more = `<div class="card"><h2>がけの選び方</h2><p class="sub">がけの下の「%」は、サイコロ4個でその番号を作れる確率。出やすい7は13歩、出にくい2と12はたった3歩で頂上だよ。</p></div><div class="card"><h2>こまかいルール</h2><p class="sub">ほかの人のヤギがいる足場は、飛びこえて先に進める。ニンジンは1本まで持てる。だれかが旗を3本立てたら、その周の最後の人まで番が回って終わり。旗が一番多い人の勝ちで、同じ数なら先に3本立てた人の勝ち。先に始める人が得をしないように、あとの番の人のヤギは、はじめから7のがけを少し登っているよ。</p></div>`;
  function title() {
    game++; Dice3D.stop(); const sv = mem.get('save'), seg = (k, a, f) => `<div class="seg">${a.map(v => `<button data-c="${k}" data-v="${v}" aria-pressed="${cfg[k] === v}">${f(v)}</button>`).join('')}</div>`, o = $('#ov'); o.hidden = false;
    o.innerHTML = `<div class="in2"><h1>がけっぷち<br>ヤギ登山</h1>${scene()}${sv ? '<button class="btn" data-o="load">つづきから遊ぶ</button>' : ''}<button class="btn y" data-o="start" style="min-height:62px;font-size:23px">はじめる</button><div class="card"><div class="lab" style="margin-top:0">人数</div>${seg('n', [2, 3, 4], v => v + '人')}<div class="lab">この端末で遊ぶ人(のこりはコンピューター)</div>${seg('h', [1, 2, 3, 4].slice(0, cfg.n), v => v === 1 ? '自分だけ' : v + '人')}</div>${how()}${more}</div>`;
  }
  function help() { const o = $('#ov'), b = '<button class="btn y" data-o="close">ゲームにもどる</button>'; o.hidden = false; o.innerHTML = `<div class="in2">${b}${how()}${more}${b}</div>`; o.scrollTop = 0 }
  function end() {
    const w = S.win, me = T ? T.me : S.p.findIndex(p => !p.cpu), won = !T && humans() > 1 || w.includes(me), o = $('#ov'), sc = q => G.flags(S, q) * 1000 + G.height(S, q) + (w.includes(q) ? 9e5 : 0); Bgm.heat(0); $('#risk').hidden = $('#num').hidden = true; o.hidden = false; o.scrollTop = 0; Snd.play(won ? 'win' : 'lose');
    o.innerHTML = `<div class="in2"><h1>${w.map(name).join('と')}の<br>勝ち!</h1>${scene()}<div class="card"><h2>${S.round}周で決着</h2>${S.p.map((_, q) => q).sort((a, b) => sc(b) - sc(a)).map(q => `<div class="res ${w.includes(q) ? 'w' : ''}">${A.face(S.p[q].f, w.includes(q) ? 'yay' : '')}<b>${name(q)}</b><span>${A.flag(S.p[q].f).repeat(G.flags(S, q))}</span><small>落ちた ${S.p[q].falls}回</small></div>`).join('')}</div>${T && !RM.host ? '<p style="text-align:center">次は部屋を作った人がえらぶよ</p>' : '<button class="btn y" data-o="start" style="min-height:62px;font-size:23px">もう1回遊ぶ</button>'}<button class="btn" data-o="title">${!T ? '人数を変える' : RM.host ? 'ほかのゲーム' : '部屋にもどる'}</button></div>`;
    if (won) for (let i = 0; i < 6; i++) setTimeout(() => { if (!o.hidden) bits(innerWidth * (.15 + Math.random() * .7), innerHeight * (.2 + Math.random() * .3), 24, { c: A.G.map(g => g.c).concat('#fff'), v: 110, f: 1, g: 120, t: 1500, s: 12 }) }, i * 450);
  }
  $('#ov').onclick = e => {
    const c = e.target.closest('[data-c]'), o = e.target.closest('[data-o]')?.dataset.o; Snd.unlock();
    if (c && c.dataset.v) { cfg[c.dataset.c] = +c.dataset.v; cfg.h = Math.min(cfg.h, cfg.n); mem.set('cfg', cfg); Snd.play('tap'); const y = $('#ov').scrollTop; title(); $('#ov').scrollTop = y }
    if (T && o === 'start') return RM.again(); if (T && o === 'title') return RM.exit();
    if (o === 'start') start(); if (o === 'title') title(); if (o === 'close') { Snd.play('tap'); $('#ov').hidden = true } if (o === 'load') { S = mem.get('save'); loop() }
  };
  $('#help').onclick = help; $('#quit').onclick = () => T ? RM.exit() : title(); $('#snd').onclick = () => { Snd.toggle(); bars() }; $('#fast').onclick = () => { fast = !fast; mem.set('fast', fast); bars() };
  let rt = 0; new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => { if (S && M && (B.clientWidth !== M.w || B.clientHeight !== M.h)) { layout(); if (S.phase === 'pick') panel() } }, 150) }).observe(B);
  if (RM) online(); else title();
}
