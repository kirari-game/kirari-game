// 画面。ひとり用も友だちの部屋も、「卓」T から1手ずつ受け取って動きと音にする(部屋の卓は table.js、ひとり用の卓は下の solo)。
{
  const HUB = (() => { try { return window.parent !== window && window.parent.Hiroba || null } catch { return null } })(), RM = HUB && HUB.enter(window);
  const $ = i => document.getElementById(i), load = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }, store = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)) } catch { } }, copy = x => JSON.parse(JSON.stringify(x));
  let T = null, ME = 0, S = null, gen = 0, lv = load('dobon-lv') ?? 0, num = load('dobon-n') || 5, fast = !!load('dobon-fast'), rec = load('dobon-rec') || { n: 0, w: 0 };
  let sel = 0, sent = '';
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, sleep = ms => new Promise(r => setTimeout(r, fast ? ms * .55 : ms));
  const nm = p => !T ? '' : p === ME ? 'きみ' : !T.seats[p].cpu && T.seats[p].name || Art.CH[p].n, say = t => { $('msg').textContent = t };
  const el = (tag, cls, html = '') => { const d = document.createElement(tag); d.className = cls; d.innerHTML = html; return d };

  /* ---- ひとり用の卓。部屋の卓と同じ形 ---- */
  function solo(n, from) {
    const G = from || Game.create(Array.from({ length: n }, () => ({}))); let first = true, go = null;
    const step = (p, a) => { const ev = Game.act(G, p, a); if (ev) store('dobon-save', G.phase === 'over' ? null : G); return ev && { S: copy(G), ev, p, a } };
    return {
      me: 0, seats: G.P.map((_, i) => ({ cpu: i > 0, name: '' })), idle: () => true,
      send(a) { const m = step(0, a); if (m && go) { const f = go; go = null; f(m) } },
      next() { if (first) { first = false; return Promise.resolve({ S: copy(G), ev: from ? [] : [{ t: 'deal' }], jump: !!from }) } const w = Game.waiting(G); return !w.length || w.includes(0) ? new Promise(ok => go = ok) : sleep(G.phase === 'row' ? 1100 : 130).then(() => step(w[0], Game.think(Game.mask(copy(G), w[0]), w[0], !lv))) }
    };
  }
  const RULE = {
    create: seats => Game.create(seats.map(() => ({}))), open: () => [{ t: 'deal' }], waiting: Game.waiting, over: S => S.phase === 'over', limit: S => S.phase === 'row' ? 30000 : 50000,
    apply: (S, p, a) => Game.act(S, p, a), cpu: (S, p) => Game.think(Game.mask(copy(S), p), p, false), mask: Game.mask
  };

  /* ---- 描く ---- */
  const tag = (p, d) => `<div class="tag" style="--c:${Art.CH[p].c}"><b>${nm(p)}</b>${d == null ? '' : `<i>${Art.drop()}<span>${d}</span></i>`}</div>`;
  const man = (p, m = 'n') => `<div class="fc">${Art.chara(p, m)}</div>${tag(p, S.P[p].drops)}${S.phase === 'pick' && S.P[p].pick ? `<div class="pk">${Art.svg(0)}</div>` : ''}`;
  function people(mood = {}) {
    const n = S.P.length; $('ops').innerHTML = Array.from({ length: n - 1 }, (_, i) => (ME + 1 + i) % n).map(p => `<div class="op" id="p${p}">${man(p, mood[p])}</div>`).join('');
    $('me').innerHTML = `<div class="op" id="p${ME}">${man(ME, mood[ME])}</div>`;
  }
  const mood = (p, m) => { $('p' + p).querySelector('.fc').innerHTML = Art.chara(p, m) };
  // r 番目の氷。aim=いまえらんでいるペンギンが乗りそうな所
  function floe(r, aim) {
    const a = S.rows[r], full = a.length >= Game.FULL, g = aim && !full, f = el('button', 'fl' + (full ? ' full' : '') + (aim ? ' aim' : ''));
    f.innerHTML = `<div class="bob">${Art.ICE('l')}${Art.ICE('r')}${Art.crack}<div class="sl">${Array.from({ length: Game.FULL }, (_, i) => `<div class="${i === a.length - 1 ? 'last' : ''}${g && i === a.length ? 'ghost' : ''}">${a[i] ? Art.svg(a[i]) : g && i === a.length ? Art.svg(sel, 'j') : ''}</div>`).join('')}</div></div><div class="end"><b>${Art.drop()}<span>${Game.sum(a)}</span></b><u>${full ? '次で<br>ドボン！' : `あと${Game.FULL - a.length}ひき`}</u></div>`;
    f.setAttribute('aria-label', `${r + 1}番目の氷。${a.join('、')}。水しぶき${Game.sum(a)}`); f.tabIndex = -1; f.onclick = () => breakIt(r); return f;
  }
  const board = () => { const aim = sel && S.phase === 'pick' ? Game.fit(S.rows, sel) : -1; $('ice').replaceChildren(...S.rows.map((_, r) => floe(r, r === aim))) };
  const redo = r => $('ice').children[r].replaceWith(floe(r));
  function hand() {
    $('hand').replaceChildren(...S.P[ME].hand.map(c => { const b = el('button', 'c' + (c === sel ? ' sel' : ''), Art.svg(c, c === sel ? 'j' : 'n')); b.dataset.c = c; b.setAttribute('aria-label', `${c}、水しぶき${Game.drops(c)}`); b.setAttribute('aria-pressed', c === sel); if (S.P[ME].pick === c) b.style.visibility = 'hidden'; b.onclick = () => tap(c); return b }));
  }
  const head = () => { $('rd').textContent = `${S.round === 1 ? '前半' : '後半'} ${S.turn}/${Game.HAND}ぴき目` };
  function all() { head(); people(); board(); hand(); $('que').hidden = true; mine() }

  /* ---- 動き ---- */
  const box = e => { if (!e) return null; const { left, top, width, height, right, bottom } = e.getBoundingClientRect(); return { left, top, width, height, right, bottom } }, mid = r => [r.left + r.width / 2, r.top + r.height / 2];
  // from から to へ弧をえがいて飛ぶ
  function fly(html, a, b, { ms = 460, h = 60, spin = 0, delay = 0, cls = '' } = {}) {
    if (calm || !a || !b) return Promise.resolve(); const d = el('div', 'fly ' + cls, html), k = fast ? .6 : 1; d.style.width = a.width + 'px'; d.style.opacity = 0; document.body.append(d);
    const [x, y] = mid(a), [X, Y] = mid(b), H = d.offsetHeight, q = b.width / a.width, N = 10, fr = [];
    for (let i = 0; i <= N; i++) { const t = i / N; fr.push({ opacity: 1, transform: `translate(${x + (X - x) * t - a.width / 2}px,${y + (Y - y) * t - h * 4 * t * (1 - t) - H / 2}px) rotate(${spin * t}deg) scale(${1 + (q - 1) * t})` }) }
    d.animate(fr, { duration: ms * k, delay: delay * k, fill: 'forwards' }); return new Promise(ok => setTimeout(() => { d.remove(); ok() }, (ms + delay) * k));
  }
  const squash = e => { if (!calm && e) e.animate([{ transform: 'scale(1.25,.7)' }, { transform: 'scale(.9,1.13)', offset: .45 }, { transform: 'scale(1.04,.96)', offset: .75 }, { transform: 'none' }], 300) };
  const slot = (r, i) => $('ice').children[r].querySelector('.sl').children[i], spot = (r, i) => { const b = box(slot(r, i)), h = b.height, w = Math.min(b.width, h * 64 / 89); return { left: b.left + (b.width - w) / 2, top: b.bottom - w * 89 / 64, width: w, height: w * 89 / 64 } };
  function splashAt(x, y, w, i = 0, delay = 0) {
    setTimeout(() => { Snd.play('splash', i); if (calm) return; const d = el('div', 'fly', Art.splash); d.style.cssText = `width:${w}px;left:${x - w / 2}px;top:${y - w * .75}px;transform-origin:50% 100%`; document.body.append(d); d.animate([{ transform: 'scale(.5,.1)', opacity: 1 }, { transform: 'scale(1,1.15)', opacity: 1, offset: .35 }, { transform: 'scale(1.15,.2)', opacity: 0 }], { duration: 560, easing: 'ease-out', fill: 'forwards' }); setTimeout(() => d.remove(), 560) }, fast ? delay * .6 : delay);
  }
  function stamp(t, b, col = '#fff') { const d = el('div', '', t); d.id = 'stamp'; d.style.color = col; document.body.append(d); const w = d.offsetWidth, [x, y] = mid(b), at = `translate(${Math.max(8, Math.min(innerWidth - w - 8, x - w / 2))}px,${y - 20}px)`; d.animate(calm ? [{ transform: at }, { transform: at }] : [{ transform: at + ' scale(.2) rotate(-14deg)', opacity: 0 }, { transform: at + ' scale(1.35) rotate(-6deg)', opacity: 1, offset: .16 }, { transform: at + ' scale(1) rotate(-6deg)', opacity: 1, offset: .26 }, { transform: at + ' rotate(-6deg)', opacity: 1, offset: .85 }, { transform: at + ' translateY(-14px) rotate(-6deg)', opacity: 0 }], { duration: fast ? 900 : 1500, fill: 'forwards' }); setTimeout(() => d.remove(), fast ? 900 : 1500) }

  async function open(e, g) { // みんなのペンギンが列にならび、いっせいにふり向いて、小さい順に入れかわる
    const seats = [...e.q].sort((a, b) => a.p - b.p), Q = $('qs'); sel = 0; Q.innerHTML = seats.map(x => `<div class="q" data-p="${x.p}"><div class="w" style="visibility:hidden">${Art.svg(0)}</div>${tag(x.p)}</div>`).join(''); $('qt').textContent = 'みんなのペンギンは…？'; $('que').hidden = false; board();
    const cell = p => Q.querySelector(`[data-p="${p}"]`); Snd.play('jump');
    await Promise.all(seats.map((x, i) => fly(Art.svg(0), box($('p' + x.p).querySelector('.pk') || $('p' + x.p).querySelector('.fc')), box(cell(x.p).firstChild), { ms: 380, h: 30, delay: i * 45 }))); if (g !== gen) return;
    for (const x of seats) cell(x.p).firstChild.style.visibility = ''; e.q.forEach(x => S.P[x.p].pick = 0); people(); hand(); await sleep(330); if (g !== gen) return;
    seats.forEach((x, i) => { const w = cell(x.p).firstChild; Snd.play('flip', i); if (calm) return w.innerHTML = Art.svg(x.c); w.animate([{ transform: 'none' }, { transform: 'scaleX(0) translateY(-10px)' }], { duration: 120, fill: 'forwards' }).onfinish = () => { w.innerHTML = Art.svg(x.c); w.animate([{ transform: 'scaleX(0) translateY(-10px)' }, { transform: 'scaleX(1.12) translateY(-6px)' }, { transform: 'none' }], { duration: 200, fill: 'forwards' }) } });
    await sleep(850); if (g !== gen) return; const was = new Map(seats.map(x => [x.p, box(cell(x.p)).left])); e.q.forEach(x => Q.append(cell(x.p))); $('qt').textContent = '数字の小さい順に、氷へ飛び乗るよ'; say('小さい順に飛び乗るよ'); let moved = false;
    for (const x of e.q) { const d = was.get(x.p) - box(cell(x.p)).left; if (Math.abs(d) > 1) { moved = true; if (!calm) cell(x.p).animate([{ transform: `translateX(${d}px)` }, { transform: `translate(${d / 2}px,${d > 0 ? -16 : 12}px)`, offset: .5 }, { transform: 'none' }], { duration: fast ? 260 : 430, easing: 'ease-in-out' }) } } await sleep(moved ? 720 : 350);
  }
  const qcell = p => $('qs').querySelector(`[data-p="${p}"]`), setNow = p => { $('qs').querySelectorAll('.now').forEach(x => x.classList.remove('now')); qcell(p)?.classList.add('now') };
  function queueNow(q) { if ($('que').hidden) { $('qs').innerHTML = q.map(x => `<div class="q" data-p="${x.p}"><div class="w">${Art.svg(x.c)}</div>${tag(x.p)}</div>`).join(''); $('qt').textContent = '数字の小さい順に、氷へ飛び乗るよ'; $('que').hidden = false } }

  async function hop(e, g) {
    const c = qcell(e.p), a = S.rows[e.r], from = box(c?.querySelector('.w')); setNow(e.p); say(`${nm(e.p)}の${e.c}は、${a[a.length - 1]}の後ろへ`); c?.classList.add('done'); Snd.play('jump'); await fly(Art.svg(e.c, 'j'), from, spot(e.r, a.length), { h: 46 }); if (g !== gen) return;
    a.push(e.c); redo(e.r); const f = $('ice').children[e.r]; squash(slot(e.r, a.length - 1).firstElementChild); Snd.play('land', a.length - 1); if (!calm) f.firstChild.animate([{ transform: 'none' }, { transform: 'translateY(7px)' }, { transform: 'translateY(-2px)' }, { transform: 'none' }], 380); if (a.length >= Game.FULL) { Snd.play('brr'); await sleep(120) } await sleep(330);
  }
  // 氷がわれて、乗っていたペンギンが海に落ちる。水しぶきは e.p がかぶる
  async function dobon(e, g) {
    const c = qcell(e.p), f = $('ice').children[e.r], bob = f.firstChild, from = box(c?.querySelector('.w')), n = e.got.length, at = i => spot(e.r, i); $('ice').classList.remove('ask'); setNow(e.p); mood(e.p, 'x'); c?.classList.add('done');
    say(e.low ? `${nm(e.p)}の${e.c}が、${e.r + 1}番目の氷に体当たり！` : `${nm(e.p)}の${e.c}が6ぴき目！`); Snd.play('jump'); const b5 = at(4), hit = e.low ? at(Math.min(2, n - 1)) : { ...b5, left: b5.left + b5.width * .55 };
    await fly(Art.svg(e.c, 'j'), from, hit, { h: 70, ms: 540 }); if (g !== gen) return; f.classList.add(e.low ? 'hit' : 'full'); Snd.play('crack');
    const six = el('div', 'fly', Art.svg(e.c, 'j')); six.style.cssText = `width:${hit.width}px;left:${hit.left}px;top:${hit.top}px`; document.body.append(six); six.querySelector('svg').style.transformOrigin = '50% 100%'; squash(six.firstChild);
    f.querySelectorAll('.sl .pg').forEach((s, i) => s.outerHTML = Art.svg(e.got[i], 'x')); if (!calm) bob.animate([{ transform: 'none' }, { transform: 'translate(-4px,5px) rotate(-.8deg)' }, { transform: 'translate(4px,3px) rotate(.8deg)' }, { transform: 'translate(-3px,5px) rotate(-.6deg)' }, { transform: 'none' }], 420); await sleep(480); if (g !== gen) return six.remove();
    // われる
    const R = e.got.map((_, i) => at(i)), low = box(f).bottom, [L, Rt] = f.querySelectorAll('.hf'), o = { duration: fast ? 420 : 700, easing: 'ease-in', fill: 'forwards' }; f.querySelector('.sl').style.visibility = 'hidden'; f.querySelector('.ck').style.visibility = 'hidden'; f.classList.add('brk');
    if (!calm) { L.style.transformOrigin = '25% 50%'; Rt.style.transformOrigin = '75% 50%'; L.animate([{ transform: 'none' }, { transform: 'translate(-6px,3px) rotate(9deg)', offset: .4, opacity: 1 }, { transform: 'translate(-12px,24px) rotate(20deg)', opacity: 0 }], o); Rt.animate([{ transform: 'none' }, { transform: 'translate(6px,3px) rotate(-9deg)', offset: .4, opacity: 1 }, { transform: 'translate(12px,24px) rotate(-20deg)', opacity: 0 }], o); six.animate([{ transform: 'none' }, { transform: 'translateY(-46px)', offset: .45, easing: 'ease-in-out' }, { transform: 'translateY(-40px)' }], { duration: fast ? 420 : 700, easing: 'ease-out', fill: 'forwards' }) } else L.style.opacity = Rt.style.opacity = 0;
    stamp('ドボン！', { ...box(f), height: 40 }, '#ffd23f');
    await Promise.all(R.map((b, i) => { const dir = i < 2 ? -1 : i > 2 ? 1 : i % 2 ? 1 : -1, to = { ...b, left: b.left + dir * 12, top: low - b.height * .35 }; splashAt(to.left + b.width / 2, low + 4, b.width * 1.5, i, 330 + i * 60); return fly(Art.svg(e.got[i], 'x'), b, to, { h: 34, ms: 400, spin: dir * 150, delay: i * 60 }) })); if (g !== gen) return six.remove();
    // 水しぶきが飛んでいく
    await sleep(160); const t = box($('p' + e.p).querySelector('.fc')), num = $('p' + e.p).querySelector('.tag span'), src = { left: box(f).left + box(f).width * .4, top: low - 34, width: 17, height: 21 }; let v = S.P[e.p].drops;
    const land = i => setTimeout(() => { if (g !== gen) return; num.textContent = ++v; Snd.play('drip', i) }, (fast ? .6 : 1) * (460 + i * 55)); for (let i = 0; i < e.d; i++) land(i);
    await Promise.all(Array.from({ length: e.d }, (_, i) => fly(Art.drop(), { ...src, left: src.left + (Math.random() - .5) * box(f).width * .6 }, { ...t, left: t.left + t.width * (.2 + Math.random() * .4), top: t.top + 6, width: 17, height: 21 }, { h: 50, ms: 460, delay: i * 55 }))); if (calm) await sleep(500); if (g !== gen) return six.remove();
    S.P[e.p].drops = e.total; num.textContent = e.total; mood(e.p, 'w'); const F = $('p' + e.p).querySelector('.fc'); F.classList.add('brr'); Snd.play('brr'); say(`${nm(e.p)}が 水しぶきを${e.d}つぶ かぶった！`); await sleep(650); if (g !== gen) return six.remove();
    // 新しい氷がうかんで、1ぴき目になる
    S.rows[e.r] = [e.c]; const hold = box(six); redo(e.r); const nf = $('ice').children[e.r], me1 = slot(e.r, 0).firstElementChild; me1.style.visibility = 'hidden'; Snd.play('rise'); if (!calm) nf.firstChild.animate([{ transform: 'translateY(26px) scale(.9)', opacity: 0 }, { transform: 'translateY(-5px)', opacity: 1, offset: .7 }, { transform: 'none' }], fast ? 220 : 380); six.style.opacity = calm ? 0 : 1; await sleep(300); six.remove(); await fly(Art.svg(e.c, 'j'), hold, spot(e.r, 0), { h: 20, ms: 340 }); if (g !== gen) return; me1.style.visibility = ''; squash(me1); Snd.play('land', 0); await sleep(420); mood(e.p, 'n');
  }

  async function show(ev, N, g) {
    for (const e of ev) {
      if (g !== gen) return;
      if (e.t === 'picked') { if (S.P[e.p].pick) continue; S.P[e.p].pick = e.p === ME && N.P[ME].pick || -1; const h = $('p' + e.p); if (!h.querySelector('.pk')) { h.append(el('div', 'pk', Art.svg(0))); Snd.play('pick') } if (e.p === ME) hand(); if (N.phase !== 'pick' || ev.length > 1) await sleep(260); }
      if (e.t === 'open') { e.q.forEach(x => { if (x.p === ME) S.P[ME].hand = S.P[ME].hand.filter(c => c !== x.c) }); S.queue = e.q.slice(); await open(e, g) }
      if (e.t === 'hop' || e.t === 'dobon') { queueNow(S.queue); await (e.t === 'hop' ? hop : dobon)(e, g); S.queue.shift(); S.phase = 'pick' }
      if (e.t === 'low') { queueNow(S.queue); setNow(e.p); mood(e.p, 'x'); Snd.play('low'); say(`${nm(e.p)}の${e.c}は、どの氷の最後の数字よりも小さい！`); await sleep(1100) }
      if (e.t === 'half') { $('que').hidden = true; await half(g) }
      if (e.t === 'deal') await deal(N, g);
    }
  }
  async function deal(N, g) {
    S = copy(N); sel = 0; all(); mine(); say(`${S.round === 1 ? '前半' : '後半'}スタート！ 10ぴきずつ配ったよ`); Snd.play('deal'); $('send').textContent = '…';
    if (!calm) { [...$('ice').children].forEach((f, i) => f.firstChild.animate([{ transform: 'translateY(40px)', opacity: 0 }, { transform: 'translateY(-6px)', opacity: 1, offset: .7 }, { transform: 'none' }], { duration: 420, delay: i * 90, fill: 'backwards' })); [...$('hand').children].forEach((b, i) => b.animate([{ transform: 'translateY(90px) scale(.6)', opacity: 0 }, { transform: 'translateY(-9px) scale(1.05)', opacity: 1, offset: .7 }, { transform: 'none' }], { duration: 330, delay: 150 + i * 60, fill: 'backwards' })) } await sleep(1250);
  }
  const wait = (d, ms) => new Promise(ok => { const b = d.querySelector('.go'), t = ms ? setTimeout(fin, ms) : 0; function fin() { clearTimeout(t); d.oncancel = null; if (d.open) d.close(); ok() } b.onclick = () => { Snd.play('tap'); fin() }; d.oncancel = x => { x.preventDefault(); fin() } });
  const order = () => S.P.map((_, i) => i).sort((a, b) => S.P[a].drops - S.P[b].drops || S.P[a].falls - S.P[b].falls), ranks = win => `<ol id="rank">${order().map(p => `<li class="${win.includes(p) ? 'w' : ''}"><div class="fc">${Art.chara(p, win.includes(p) ? 'g' : 'n')}</div><span>${nm(p)}</span><span>${Art.drop()} ${S.P[p].drops}つぶ</span></li>`).join('')}</ol>`;
  async function half(g) { const d = $('half'); d.innerHTML = `<h2>前半おわり！</h2><p>いまの水しぶき。少ないほうが上だよ。</p>${ranks([])}<div class="row"><button class="btn go">後半へ</button></div>`; d.showModal(); await wait(d, RM ? 9000 : 0) }

  /* ---- きみの操作 ---- */
  const key = () => S.round + ':' + S.turn + S.phase + S.queue.length, can = () => Game.waiting(S).includes(ME) && sent !== key();
  let live = false; // いま手をえらべるか
  function mine() {
    const pick = live && S.phase === 'pick' && can(); $('pad').classList.toggle('off', !pick); $('send').disabled = !pick || !sel; $('send').textContent = !pick ? S.P[ME].pick ? 'みんなを待っているよ' : '…' : sel ? `${sel}を出す` : 'ペンギンをえらんでね';
    const ask = live && S.phase === 'row' && can(); $('ice').classList.toggle('ask', ask); [...$('ice').children].forEach(f => f.tabIndex = ask ? 0 : -1);
  }
  function hint() {
    if (!sel) return say('1ぴきえらぼう。同時に出して、小さい順に氷へ乗るよ'); const r = Game.fit(S.rows, sel);
    say(r < 0 ? `いま${sel}が乗れる氷はない。氷を1つえらんで、わることになりそう` : S.rows[r].length >= Game.FULL ? `このままだと、${r + 1}番目の氷でドボン！` : `いまなら${r + 1}番目の氷。ほかの人しだいで変わるよ`);
  }
  function controls(fresh) {
    live = true; if (S.phase === 'over') return; const w = Game.waiting(S);
    if (S.phase === 'pick') { if (fresh) { $('que').hidden = true; hand(); board() } mine(); if (can()) { if (fresh) { Snd.play('mine'); hint() } } else say(w.length ? `みんなを待っているよ… あと${w.length}人` : '') }
    else { queueNow(S.queue); setNow(w[0]); mine(); if (can()) { Snd.play('mine'); say('どの氷をわる？ 氷をタップ。その水しぶきをかぶるよ') } else say(`${nm(w[0])}が、どの氷をわるか考え中…`) }
  }
  function tap(c) { if (!live || S.phase !== 'pick' || !can()) return; Snd.unlock(); Snd.play('tap'); sel = sel === c ? 0 : c; hand(); board(); mine(); hint() }
  function push(a) { sent = key(); mine(); T.send(a) }
  $('send').onclick = () => { if (!live || !sel || !can()) return; const c = sel; sel = 0; S.P[ME].pick = c; $('p' + ME).append(el('div', 'pk', Art.svg(0))); Snd.play('pick'); hand(); board(); say('みんなを待っているよ…'); push({ t: 'pick', c }) };
  function breakIt(r) { if (!live || S.phase !== 'row' || !can()) return; Snd.play('tap'); push({ t: 'row', r }) }

  /* ---- 進行 ---- */
  async function run(table) {
    T = table; ME = T.me; S = null; sel = 0; sent = ''; live = false; const g = ++gen; $('title').hidden = true; $('game').hidden = false; $('que').hidden = true; scrollTo(0, 0);
    for (; ;) {
      const m = await T.next(); if (g !== gen) return; const quiet = S && !m.jump && m.ev.every(e => e.t === 'picked'); if (!quiet) live = false;
      if (m.jump || !S) { S = copy(m.S); sent = ''; sel = 0; if (m.jump) all(); else await show(m.ev, m.S, g) } else await show(m.ev, m.S, g); if (g !== gen) return;
      if (quiet) { S.P.forEach((p, i) => { if (i !== ME || m.S.P[i].pick) p.pick = m.S.P[i].pick }) } else S = copy(m.S);
      Bgm.heat(S.phase === 'over' ? 0 : S.rows.filter(r => r.length >= Game.FULL).length * .22 + (S.round === 2 && S.turn > 7 ? .2 : 0)); if (S.phase === 'over') return finish(); if (!quiet) { head(); people(S.phase === 'row' ? { [S.queue[0].p]: 'x' } : {}) } if (T.idle()) controls(!quiet);
    }
  }
  function finish() {
    const W = S.win, me = W.includes(ME), online = !!RM; $('que').hidden = true; live = false; mine(); $('send').textContent = 'おしまい'; people(Object.fromEntries(W.map(w => [w, 'g']))); rec.n++; if (me) rec.w++; store('dobon-rec', rec); Snd.play(me ? 'win' : 'lose'); const t = W.map(nm).join('と') + 'の勝ち'; say(t + '！');
    $('end').innerHTML = `<h2>${t}！</h2><p>${W.length > 1 ? '水しぶきも、かぶった回数も同じ。なかよく1位！' : S.P.filter(p => p.drops === S.P[W[0]].drops).length > 1 ? '水しぶきが同じだったので、かぶった回数が少ない人の勝ち' : 'かぶった水しぶきが一番少なかったよ'}</p>${ranks(W)}<p>これまで ${rec.n}回中 ${rec.w}回 勝ち</p>${online && !RM.host ? '<p>次は部屋を作った人がえらぶよ</p>' : ''}<div class="row">${online && !RM.host ? '' : '<button class="btn go" id="again">もう1回</button>'}<button class="btn" id="home">${!online ? 'タイトルへ' : RM.host ? 'ほかのゲーム' : '部屋にもどる'}</button></div>`;
    if ($('again')) $('again').onclick = () => { if (online) return RM.again(); $('end').close(); run(solo(S.P.length)) }; $('home').onclick = () => { if (online) return RM.exit(); $('end').close(); title() };
    const g = gen; setTimeout(() => { if (g === gen) $('end').showModal() }, 1100);
  }
  function title() {
    gen++; T = null; Bgm.heat(0); $('game').hidden = true; $('title').hidden = false; $('cont').hidden = !load('dobon-save'); $('rec').textContent = rec.n ? `これまで ${rec.n}回中 ${rec.w}回 勝ち` : '';
    for (const [k, v] of [['n', num], ['lv', lv]]) document.querySelectorAll(`[data-${k}]`).forEach(b => { const o = +b.dataset[k] === v; b.classList.toggle('on', o); b.setAttribute('aria-pressed', o) });
  }

  /* ---- 題名の絵と説明 ---- */
  const pg = (c, m, x, y, s, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${Art.penguin(c, m)}</g>`, wide = 'q10-7 20 0t20 0'.repeat(12);
  $('wv').innerHTML = `<g>${Art.wave(14, '#4aa9e6')}</g><g>${Art.wave(26, '#1f86cf')}${[95, 160, 225, 290].map(y => `<path d="M0 ${y}${wide}" fill="none" stroke="#fff" stroke-width="2" opacity=".16"/>`).join('')}</g>`;
  $('poster').innerHTML = `<rect width="400" height="260" fill="#bfe9fb"/><circle cx="330" cy="46" r="26" fill="#fff6c9"/><path d="M-10 150 50 78 84 112 128 62 196 150ZM230 150 292 92 326 122 362 84 420 150Z" fill="#fff" stroke="#9fd2ea" stroke-width="3" stroke-linejoin="round"/><g transform="translate(-20 0)">${Art.wave(142, '#4aa9e6')}</g>${Art.wave(160, '#1f86cf')}<path d="M14 206 40 190H318L346 205 332 230 296 240 230 234 160 243 84 236 40 240Z" fill="#7cc6ea" ${Art.st(4)}/><path d="M14 206 40 190H318L346 205 312 215 230 211 160 218 84 212 44 216Z" fill="#f2fcff"/><path d="M286 192 278 206 292 214 282 228 288 240M292 214 308 210" fill="none" ${Art.st(3.5)}/>${[4, 15, 28, 33, 40].map((c, i) => pg(c, i > 2 ? 'x' : 'n', 34 + i * 54, 116 + (i % 2) * 3, 1.12, i > 2 ? -5 : 0)).join('')}${pg(41, 'j', 312, 36, 1.35, 16)}<path d="M322 24 312 8M350 14 350-4M296 48 280 38" fill="none" ${Art.st(5)}/>${Art.dropAt(364, 186, 1.5)}${Art.dropAt(384, 168, 1)}`;
  const rule = (p, b, t) => `<div class="rule"><div class="pic">${p}</div><div><b>${b}</b><span>${t}</span></div></div>`, pp = (...a) => a.map(([c, m]) => Art.svg(c, m)).join('');
  $('help').innerHTML = `<h2>あそびかた</h2>` +
    rule(pp([0], [0], [0]), 'みんな同時に1ぴき出す', '10ぴきの中からえらぶ。全員が出したら、いっせいに数字を見せるよ。') +
    rule(pp([21], [23, 'j']), '小さい順に、氷へ飛び乗る', '乗るのは「自分より小さくて、一番近い数字」の後ろ。23なら、最後が21の氷。18の氷より近いからね。') +
    rule(pp([44, 'x'], [46, 'j']), '6ぴき目は、ドボン！', '氷に乗れるのは5ひきまで。6ぴき目を乗せた人が、落ちた5ひきぶんの水しぶきをかぶる。') +
    rule(pp([3, 'j'], [7, 'x']), '小さすぎると、乗れない', 'どの氷の最後の数字よりも小さいときは、好きな氷を1つわって、その水しぶきをかぶる。少ない氷をえらぼう。') +
    rule(pp([15], [20], [33]), '足もとの水しぶきを見よう', 'ふつうは1つぶ。おしりが5の数字は2つぶ、0は3つぶ、11や22のようなゾロ目は5つぶ。') +
    rule(Art.chara(0, 'g'), '水しぶきが少ない人の勝ち', `10ぴき出したら前半おわり。配り直して後半もやり、合計がいちばん少ない人の勝ち。同じなら、かぶった回数が少ない人。`) +
    `<p>ペンギンは人数×10+4ひき。4人なら1〜44で、全部かならず出てくるよ。もう出た数字を覚えておくと、次が読めるかも。</p><div class="row"><button class="btn go" id="close">わかった</button></div>`;
  $('close').onclick = () => $('help').close(); $('how0').onclick = $('how1').onclick = () => { $('help').showModal(); $('help').scrollTop = 0 };
  document.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { num = +b.dataset.n; store('dobon-n', num); Snd.unlock(); Snd.play('tap'); title() }); document.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => { lv = +b.dataset.lv; store('dobon-lv', lv); Snd.unlock(); Snd.play('tap'); title() });
  $('go').onclick = () => { Snd.unlock(); run(solo(num)) }; $('cont').onclick = () => { Snd.unlock(); const x = load('dobon-save'); if (x) run(solo(0, x)) };
  const lab = () => { $('snd').textContent = Snd.on ? '音あり' : '音なし'; $('snd').setAttribute('aria-pressed', Snd.on); $('spd').textContent = fast ? 'はやい' : 'ふつう'; $('spd').setAttribute('aria-label', '進む速さ: ' + $('spd').textContent) };
  $('snd').onclick = () => { Snd.toggle(); lab() }; $('spd').onclick = () => { fast = !fast; store('dobon-fast', fast); lab() }; lab();
  document.addEventListener('pointerup', () => Snd.unlock(), true); // 部屋から来たときは、さいしょのタップで音を出す
  if (RM) run(HUB.table(RM, RULE)); else title();
}
