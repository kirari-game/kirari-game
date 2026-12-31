// 画面。ひとり用も友だちの部屋も、「卓」T から1手ずつ受け取って動きと音にする(部屋の卓は table.js、ひとり用の卓は下の solo)。
{
  const HUB = (() => { try { return window.parent !== window && window.parent.Hiroba || null } catch { return null } })(), RM = HUB && HUB.enter(window);
  const $ = i => document.getElementById(i), load = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }, store = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)) } catch { } };
  let T = null, ME = 0, S = null, gen = 0, lv = load('block-lv') ?? 0, num = load('block-n') || 2, fast = !!load('block-fast'), rec = load('block-rec') || { n: 0, w: 0 };
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, away = () => !RM && S && S.P[ME].out && !S.over; // きみが終わったあとは早送り
  const sleep = ms => new Promise(r => setTimeout(r, ms * (fast ? .55 : 1) * (away() ? .5 : 1)));
  const nm = p => p === ME ? 'きみ' : !T.seats[p].cpu && T.seats[p].name || Art.CH[p].n, el = (tag, cls, html = '') => { const d = document.createElement(tag); d.className = cls; d.innerHTML = html; return d };
  const say = (t, ng) => { $('msg').textContent = t; $('msg').classList.toggle('ng', !!ng) };

  /* ---- ひとり用の卓。部屋の卓と同じ形 ---- */
  function solo(n, from) {
    const G = from || Game.create(n), copy = x => JSON.parse(JSON.stringify(x)); let first = true, go = null;
    const step = (p, a) => { const ev = Game.act(G, p, a); if (ev) store('block-save', G.over ? null : G); return ev && { S: copy(G), ev, p, a } };
    return {
      me: 0, seats: G.P.map((p, i) => ({ cpu: i > 0, name: '' })), idle: () => true,
      send(a) { const m = step(0, a); if (m && go) { const f = go; go = null; f(m) } },
      next() { if (first) { first = false; return Promise.resolve({ S: copy(G), ev: from ? [] : [{ t: 'open' }], jump: !!from }) } if (G.over || G.turn === 0) return new Promise(ok => go = ok); const c = G.turn; return sleep(250).then(() => step(c, Game.think(G, c, !lv))) }
    };
  }
  const RULE = { create: seats => Game.create(seats.length), open: () => [{ t: 'open' }], waiting: Game.waiting, over: S => S.over, limit: () => 75000, apply: (S, p, a) => Game.act(S, p, a), cpu: (S, p) => Game.think(S, p, false) };

  /* ---- 盤を描く ---- */
  let U = 24, B = null, F = null, hide = -1, sel = null /* {k,o,x,y} えらんでいるブロック */, ori = {}, spots = [], drag = null, raf = 0, wink = {}, FX = [], legal = [], lastP = -1, wave = null;
  const xy = i => [i % S.w, Math.floor(i / S.w)], cs = c => c.map(xy), now = () => performance.now(), mine = () => S && !S.over && S.turn === ME && !busy, can = () => S && !S.over && !S.P[ME].out;
  let busy = false;
  function size() {
    if (!S) return; const w = innerWidth, h = Math.max(innerHeight, 570), tr = Math.min(50, Math.max(38, h * .066)), room = h - (40 + 60 + 40 + tr * 2 + 4 + 56 + 5 * 5 + 8 + 13); const px = Math.max(240, Math.min(w - 18, 540, room)); U = Math.floor(px / S.w * 4) / 4;
    B = Art.setup($('bg'), S.w, S.w, U); F = Art.setup($('fx'), S.w, S.w, U); $('bd').style.width = $('bd').style.height = S.w * U + 6 + 'px'; paint(); tick();
  }
  function paint() {
    if (!B) return; const g = B, { w } = S; g.clearRect(0, 0, w, w); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) Art.tile(g, x, y);
    const lake = S.g.flatMap((v, i) => v === Game.LAKE ? [xy(i)] : []);
    if (lake.length) { g.fillStyle = '#6fae7a'; g.fill(Art.path(lake, -.02, .3)); g.fillStyle = '#3fb4d8'; g.fill(Art.path(lake, .1, .3)); g.strokeStyle = '#c9f3ff'; g.lineWidth = .09; g.lineCap = 'round'; lake.forEach(([x, y]) => { if ((x * 3 + y * 5) % 7 === 0) { g.beginPath(); g.moveTo(x + .2, y + .5); g.quadraticCurveTo(x + .35, y + .35, x + .5, y + .5); g.quadraticCurveTo(x + .65, y + .65, x + .8, y + .5); g.stroke() } }) }
    S.st.forEach((i, p) => { if (S.g[i]) return; const [x, y] = xy(i); g.fillStyle = Art.CH[p].c; g.beginPath(); g.roundRect(x + .06, y + .06, .88, .88, .25); g.fill(); g.strokeStyle = Art.INK; g.lineWidth = .07; g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x + .36, y + .25); g.lineTo(x + .74, y + .5); g.lineTo(x + .36, y + .75); g.closePath(); g.fill() });
    S.stars.forEach(i => { if (!S.g[i] || hide >= 0 && S.log[hide].c.includes(i)) { const [x, y] = xy(i); Art.star(g, x + .5, y + .53, 1.12) } });
    const L = S.log.map((q, i) => ({ ...q, i, xy: cs(q.c) })).filter(q => q.i !== hide && !(wave && wave.p === q.p)); L.forEach(q => Art.body(g, q.xy, q.p)); S.P.forEach((_, p) => { const a = L.filter(q => q.p === p).flatMap(q => q.c); Art.links(a, a, w).forEach(l => Art.hand(g, ...l, p)) });
    L.forEach(q => Art.face(g, q.xy, q.p, wink[q.i] || (S.over ? 'g' : 'n'), {}));
    if (lastP >= 0 && S.log[lastP] && lastP !== hide && !S.over) { g.strokeStyle = '#fff'; g.lineWidth = .1; g.setLineDash([.22, .14]); const c = cs(S.log[lastP].c); for (const [x, y] of c) for (const [a, b, x1, y1, x2, y2] of [[0, -1, 0, 0, 1, 0], [0, 1, 0, 1, 1, 1], [-1, 0, 0, 0, 0, 1], [1, 0, 1, 0, 1, 1]]) if (!c.some(q => q[0] === x + a && q[1] === y + b)) { g.beginPath(); g.moveTo(x + x1, y + y1); g.lineTo(x + x2, y + y2); g.stroke() } g.setLineDash([]) }
  }
  // まばたき
  setInterval(() => { if (!S || document.hidden || calm || busy || $('game').hidden || S.over) return; for (let i = 0; i < 3; i++) { const j = Math.floor(Math.random() * S.log.length); wink[j] = Math.random() < .3 ? 'g' : 'z' } paint(); setTimeout(() => { wink = {}; if (S && !busy) paint() }, 170) }, 2300);

  /* ---- 上に重ねる絵 (置く前のブロック・光るかど・着地) ---- */
  const ghost = () => sel && Game.O[sel.k][sel.o].map(([x, y]) => [x + sel.x, y + sel.y]), why = () => sel && can() ? Game.why(S, ME, sel) : 'x';
  function badCells(c, r) { const D = [[1, 0], [-1, 0], [0, 1], [0, -1]], { w, g } = S; return c.filter(([x, y]) => x < 0 || y < 0 || x >= w || y >= w ? false : r === 'full' ? g[y * w + x] : r === 'side' ? D.some(([a, b]) => x + a >= 0 && x + a < w && y + b >= 0 && y + b < w && g[(y + b) * w + x + a] === ME + 1) : false) }
  function frame(t) {
    raf = 0; if (!S || !F || $('game').hidden) return; const g = F, { w } = S; g.clearRect(0, 0, w, w); let live = false;
    if (can() && (mine() || sel)) {
      live = !calm; const k = calm ? .5 : (Math.sin(t / 260) + 1) / 2; g.globalAlpha = mine() ? 1 : .45; for (const i of spots) { const [x, y] = xy(i); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + .5, y + .5, .27 + k * .06, 0, 7); g.fill(); g.fillStyle = Art.CH[ME].c; g.beginPath(); g.arc(x + .5, y + .5, .17 + k * .05, 0, 7); g.fill() } g.globalAlpha = 1;
      if (sel) {
        const c = ghost(), r = why(), up = drag?.on ? .22 : .1; g.fillStyle = r ? '#c4143a66' : '#ffffffd0'; for (const [x, y] of c) g.fillRect(x, y, 1, 1); g.fillStyle = '#2b1a3d55'; g.fill(Art.path(c, .04, .3)); g.save(); g.globalAlpha = mine() ? 1 : .6; g.translate(0, -up - (r || calm ? 0 : k * .07)); Art.piece(g, c, ME, r ? 'x' : drag?.on ? 'o' : 'g', { dead: !!r });
        g.restore(); if (!r) { const own = S.g.flatMap((v, i) => v === ME + 1 ? [i] : []), a = c.map(([x, y]) => y * w + x), before = new Set(Art.links(own, own, w).map(String)); Art.links(a, [...own, ...a], w).filter(l => !before.has(String(l))).forEach(l => Art.hand(g, ...l, ME, 1)) }
        else for (const [x, y] of badCells(c, r)) { for (const [s, l] of [['#fff', .3], ['#e01f3d', .16]]) { g.strokeStyle = s; g.lineWidth = l; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + .28, y + .28); g.lineTo(x + .72, y + .72); g.moveTo(x + .72, y + .28); g.lineTo(x + .28, y + .72); g.stroke() } }
      }
    }
    FX = FX.filter(f => { const k = (t - f.t0) / f.ms; if (k < 0) return true; if (k >= 1) { f.end?.(); return false } g.save(); f.draw(g, k); g.restore(); return true }); if (live || FX.length) tick();
  }
  const tick = () => { if (!raf) raf = requestAnimationFrame(frame) };
  const anim = (ms, draw) => new Promise(end => { ms *= (fast ? .6 : 1) * (away() ? .6 : 1); if (calm) ms = 1; FX.push({ t0: now(), ms, draw, end }); tick(); setTimeout(end, ms + 400) }); // 画面が裏にあっても進むように

  /* ---- まわりの表示 ---- */
  const cnt = p => Game.SHAPES.length - S.log.filter(q => q.p === p).length;
  function people() {
    if ($('ppl').children.length !== S.n || $('ppl').dataset.g !== String(gen)) { $('ppl').dataset.g = gen; $('ppl').replaceChildren(...S.P.map((_, p) => { const d = el('div', 'pl', `<canvas></canvas><div><span>${nm(p)}</span><b></b><em></em></div>`); d.id = 'p' + p; Art.portrait(d.firstChild, p, S.n > 3 ? 22 : 29, 'n'); return d })) }
    S.P.forEach((q, p) => { const d = $('p' + p); d.classList.toggle('turn', !S.over && S.turn === p); d.querySelector('b').innerHTML = `${q.sc}<small>点</small>`; d.querySelector('em').textContent = q.full ? '使い切り' : q.out ? 'おわり' : `あと${q.left.length}個` });
    const o = S.over ? [] : [S.turn, ...Game.upcoming(S, 5)]; $('ord').innerHTML = o.length ? `<span>順番</span>${o.map((p, i) => `<i class="${p === ME ? 'me' : ''}" style="background:${Art.CH[p].c}">${p === ME ? '君' : ''}</i>${i ? '' : '▶'}`).join('')}` : '';
  }
  function tray() {
    const box = $('tray'), left = S.P[ME].left, use = can() ? Game.usable(S, ME) : []; if (box.dataset.g !== String(gen)) { box.dataset.g = gen; box.replaceChildren(...Game.SHAPES.map((_, i) => i).reverse().map(k => { const b = el('button', '', '<canvas></canvas>'); b.dataset.k = k; b.setAttribute('aria-label', `${Game.SIZE[k]}マスのブロック`); b.addEventListener('pointerdown', e => grab(e, k)); b.onclick = e => { if (!e.detail) choose(k) }; return b })) }
    for (const b of box.children) { const k = +b.dataset.k, o = sel?.k === k ? sel.o : ori[k] || 0, key = o + ''; b.className = left.includes(k) ? (use.includes(k) ? '' : 'no') + (sel?.k === k ? ' sel' : '') : 'used'; if (b.dataset.o !== key) { b.dataset.o = key; const c = Game.O[k][o], w = Math.max(...c.map(q => q[0])) + 1, h = Math.max(...c.map(q => q[1])) + 1, W = b.clientWidth || 42, H = b.clientHeight || 42, u = Math.min((W - 6) / w, (H - 7) / (h + .1), 14); const g = Art.setup(b.firstChild, w, h + .1, u); g.translate(0, .1); Art.piece(g, c, ME) } }
    return use;
  }
  const WHY = { out: '盤からはみ出しているよ', full: 'ほかのブロックや池と重なっているよ', side: '「辺」がくっついているよ。「かど」だけにしてね', corner: '自分の色の「かど」につながっていないよ', start: 'さいしょは、角の◎のマスに重ねて置いてね' };
  function gain() { const c = ghost().map(([x, y]) => y * S.w + x), s = c.filter(i => S.stars.includes(i)).length; return { s, v: c.length + s * Game.STAR } }
  function controls() { // えらんでいるブロックに合わせて、ボタンと案内を直す
    if (!S) return; const r = why(), on = !!sel && can(), m = mine(); $('rot').disabled = $('flip').disabled = !on; $('put').disabled = !on || !m || !!r;
    if (S.over) { $('put').textContent = 'おしまい'; return } if (!can()) { $('put').textContent = 'おつかれさま！'; return }
    $('put').textContent = !m ? sel ? 'きみの番を待とう' : `${nm(S.turn)}の番` : !sel ? 'ブロックをえらんでね' : r ? 'ここには置けない' : `ここに置く +${gain().v}点`;
    if (!m) return; if (!sel) return say(!S.log.some(q => q.p === ME) ? 'きみの番！ 下のブロックを1つタップしよう' : 'きみの番！ 光っている「かど」につなげて置こう');
    if (r) return say(WHY[r], true); const { s } = gain(); say(s ? `星を${s}つゲットできる！` : drag ? 'はなすと、ここにピタッ' : 'ゆびで動かせるよ。タップすると回るよ');
  }
  const all = () => { spots = can() ? Game.anchors(S, ME) : []; people(); tray(); paint(); controls(); tick() };

  /* ---- えらぶ・動かす・回す ---- */
  const dim = (k, o) => [Math.max(...Game.O[k][o].map(q => q[0])) + 1, Math.max(...Game.O[k][o].map(q => q[1])) + 1];
  function fits(k, o) { const out = [], { w } = S; for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) if (!Game.why(S, ME, { k, o, x, y })) out.push([x, y]); return out }
  const nearest = (x, y, lim = 99) => { let b = null, d = lim; for (const q of legal) { const v = Math.hypot(q[0] - x, q[1] - y); if (v < d) { d = v; b = q } } return b };
  const clamp = () => { const [a, b] = dim(sel.k, sel.o); sel.x = Math.max(0, Math.min(S.w - a, sel.x)); sel.y = Math.max(0, Math.min(S.w - b, sel.y)) };
  function snap(lim, loud = true) { const q = nearest(sel.x, sel.y, lim); if (q) { [sel.x, sel.y] = q; loud && Snd.play('snap') } else { clamp(); if (loud && why()) Snd.play('bad') } return !!q }
  function choose(k, at) { // ブロックをえらぶ。置ける場所があれば、そこに出す
    if (!can() || !S.P[ME].left.includes(k)) return; let o = ori[k] || 0; const old = sel; legal = fits(k, o); if (!legal.length) for (const q of Game.UNI[k]) { const f = fits(k, q); if (f.length) { o = q; legal = f; break } }
    if (!legal.length) { Snd.play('bad'); sel = null; all(); say(S.log.some(q => q.p === ME) ? 'この形は、もう置ける場所がないよ' : 'この形は、角の◎には置けないよ', true); return } const [a, b] = dim(k, o), mid = old ? [old.x, old.y] : [(S.w - a) / 2, (S.w - b) / 2]; ori[k] = o; sel = { k, o, x: 0, y: 0 }; [sel.x, sel.y] = at || nearest(...mid); Snd.play('pick', Game.SIZE[k]); tray(); controls(); tick();
  }
  function turn(flip) {
    if (!sel || !can()) return; const [a, b] = dim(sel.k, sel.o), cx = sel.x + a / 2, cy = sel.y + b / 2, r = sel.o % 4, f = sel.o > 3; sel.o = flip ? (4 - r) % 4 + (f ? 0 : 4) : (r + 1) % 4 + (f ? 4 : 0); ori[sel.k] = sel.o; const [c, d] = dim(sel.k, sel.o);
    sel.x = Math.round(cx - c / 2 + .01); sel.y = Math.round(cy - d / 2 + .01); legal = fits(sel.k, sel.o); Snd.play('turn'); snap(4, false); tray(); controls(); tick();
  }
  const cell = e => { const r = $('fx').getBoundingClientRect(), z = r.width / S.w; return [(e.clientX - r.left) / z, (e.clientY - r.top) / z] };
  // 下のブロックを、そのまま盤までひっぱって来てもいい。ゆびでかくれないよう、少し上にうかせる
  function grab(e, k) { if (!can()) return; e.preventDefault(); Snd.unlock(); drag = { id: e.pointerId, tray: k, x: e.clientX, y: e.clientY, on: false } }
  $('bd').addEventListener('pointerdown', e => { if (!S || !can() || drag) return; e.preventDefault(); const p = cell(e); drag = { id: e.pointerId, x: e.clientX, y: e.clientY, p, from: sel && [sel.x, sel.y], on: false } });
  addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id || !S) return; const far = Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 7; if (!drag.on && !far) return;
    if (drag.tray != null) { if (!drag.on) { if (sel?.k !== drag.tray) choose(drag.tray); if (sel?.k !== drag.tray) return drag = null; drag.on = true } const [x, y] = cell(e), [a, b] = dim(sel.k, sel.o); move(Math.round(x - a / 2), Math.round(y - b - 46 / U)) }
    else { if (!sel) return; drag.on = true; const [x, y] = cell(e); move(Math.round(drag.from[0] + x - drag.p[0]), Math.round(drag.from[1] + y - drag.p[1])) }
  });
  function move(x, y) { const [px, py] = [sel.x, sel.y]; sel.x = x; sel.y = y; clamp(); if (sel.x !== px || sel.y !== py) controls(); tick() }
  const drop = e => {
    if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; if (!S || !can()) return;
    if (d.on) { if (sel) { snap(1.6); controls(); tick() } return } if (e.type === 'pointercancel') return;
    if (d.tray != null) { if (sel?.k === d.tray) turn(false); else choose(d.tray); return }
    if (!sel) { if (mine()) { Snd.play('tap'); say('先に、下のブロックを1つえらんでね') } return }
    const [x, y] = d.p.map(Math.floor); if (ghost().some(q => q[0] === x && q[1] === y)) return turn(false);
    const c = Game.O[sel.k][sel.o], [a, b] = dim(sel.k, sel.o), on = legal.filter(q => c.some(z => z[0] + q[0] === x && z[1] + q[1] === y)), q = on.sort((m, n) => Math.hypot(m[0] + a / 2 - d.p[0], m[1] + b / 2 - d.p[1]) - Math.hypot(n[0] + a / 2 - d.p[0], n[1] + b / 2 - d.p[1]))[0]; sel.x = Math.round(d.p[0] - a / 2); sel.y = Math.round(d.p[1] - b / 2); if (q) { [sel.x, sel.y] = q; Snd.play('snap') } else snap(1.6); controls(); tick();
  };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop); $('rot').onclick = () => turn(false); $('flip').onclick = () => turn(true);
  $('put').onclick = () => { if (!mine() || !sel || why()) return; const a = { ...sel }; busy = true; $('put').disabled = true; T.send(a) };
  addEventListener('keydown', e => { if (!sel || $('game').hidden || document.querySelector('dialog[open]')) return; const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d) { e.preventDefault(); move(sel.x + d[0], sel.y + d[1]) } else if (e.key === 'r') turn(false); else if (e.key === 'f') turn(true); else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') $('put').click() });

  /* ---- できごと ---- */
  async function cut(t, ms = 1100) { const d = $('cut'); d.innerHTML = `<div>${t}</div>`; d.hidden = false; if (!calm) d.firstChild.animate([{ transform: 'scale(.3) rotate(-8deg)', opacity: 0 }, { transform: 'scale(1.12) rotate(3deg)', opacity: 1, offset: .6 }, { transform: 'none' }], 280); await sleep(ms); d.hidden = true }
  function flyTo(html, from, to, ms = 620) { if (calm || !from || !to) return Promise.resolve(); ms *= fast ? .6 : 1; const d = el('div', 'fly', html); document.body.append(d); const at = (x, y, s) => `translate(${x - d.offsetWidth / 2}px,${y - d.offsetHeight / 2}px) scale(${s})`, X = to.left + to.width / 2, Y = to.top + to.height / 2; d.animate([{ transform: at(...from, .4) }, { transform: at(from[0], from[1] - 26, 1.3), offset: .35 }, { transform: at(X, Y, .8) }], { duration: ms, easing: 'ease-in-out', fill: 'forwards' }); return new Promise(ok => setTimeout(() => { d.remove(); ok() }, ms)) }
  function burst(c, k) { // 着地したときの、つぶつぶ
    const b = Array.from({ length: 16 }, (_, i) => { const q = c[i % c.length], a = Math.random() * 6.3; return { x: q[0] + .5, y: q[1] + .5, a, v: .8 + Math.random() * 1.3, r: .07 + Math.random() * .1 } }); anim(480, (g, t) => { g.globalAlpha = 1 - t; g.fillStyle = Art.CH[k].l; b.forEach(p => { g.beginPath(); g.arc(p.x + Math.cos(p.a) * p.v * t * 1.6, p.y + Math.sin(p.a) * p.v * t * 1.6 + t * t * .6, p.r, 0, 7); g.fill() }) });
  }
  async function put(e, N, g) {
    const { p, c } = e, me = p === ME, q = cs(c), old = S; S = N; hide = S.log.length - 1; lastP = hide; const sp = Art.spot(q), r = $('fx').getBoundingClientRect(), z = r.width / S.w; if (me) { sel = null; legal = [] } paint(); tray();
    const from = $('p' + p).getBoundingClientRect(), fx = me ? sp.x : (from.left + from.width / 2 - r.left) / z, fy = me ? sp.y - .5 : -1.6; if (!me) say(`${nm(p)}の番`);
    await anim(me ? 150 : 430, (g, t) => { const u = me ? t * t : t < .72 ? 1 - (1 - t / .72) ** 3 : 1, d = me ? 0 : t < .72 ? .55 : .55 * (1 - ((t - .72) / .28) ** 2), s = me ? 1.06 : .55 + .53 * u; g.fillStyle = '#2b1a3d40'; if (u > .6) g.fill(Art.path(q, .04, .3)); g.translate((fx - sp.x) * (1 - u) + sp.x, (fy - sp.y) * (1 - u) + sp.y - d - (me ? .3 * (1 - u) : 0)); g.scale(s, s); g.translate(-sp.x, -sp.y); Art.piece(g, q, p, 'o') }); if (g !== gen) return;
    Snd.play('put', c.length); if (c.length > 3) { $('bd').classList.remove('shake'); void $('bd').offsetWidth; $('bd').classList.add('shake') } burst(q, p);
    const by = Math.max(...q.map(v => v[1])) + 1, own = S.g.flatMap((v, i) => v === p + 1 ? [i] : []), nl = Art.links(c, own, S.w).filter(l => !Art.links(c, c, S.w).some(m => m[0] === l[0] && m[1] === l[1])); if (nl.length) Snd.play('link', Math.min(4, nl.length));
    await anim(300, (g, t) => { const w = Math.sin(t * Math.PI * 2.5) * (1 - t) * .24; g.save(); g.translate(sp.x, by); g.scale(1 + w, 1 - w); g.translate(-sp.x, -by); Art.piece(g, q, p, 'g'); g.restore(); nl.forEach(l => Art.hand(g, ...l, p, Math.min(1, t * 2.2) * (1 + .25 * Math.sin(t * 9) * (1 - t)))) }); if (g !== gen) return;
    hide = -1; wink = { [lastP]: 'g' }; paint(); wink = {}; const chip = $('p' + p), to = chip.getBoundingClientRect(), pt = ([x, y]) => [r.left + (x + .5) * z, r.top + (y + .5) * z];
    if (e.got.length) { Snd.play('star', me ? 0 : -5); say(`${nm(p)}が星をゲット！ +${e.got.length * Game.STAR}点`); await Promise.all(cs(e.got).map((s, i) => flyTo(`★+${Game.STAR}`, pt(s), to, 720 + i * 120))) } if (g !== gen) return;
    people(); chip.classList.remove('turn'); if (!calm) chip.querySelector('b').animate([{ transform: 'scale(1.5)' }, { transform: 'none' }], 240); Bgm.heat(Math.max(0, S.log.length / (S.n * 13) - .55) * 1.6);
  }
  async function show(ev, N, g) {
    for (const e of ev) {
      if (g !== gen) return;
      if (e.t === 'open') { S = N; all(); $('ppl').querySelectorAll('.pl').forEach((d, i) => calm || d.animate([{ transform: 'translateY(-60px)' }, { transform: 'translateY(6px)', offset: .7 }, { transform: 'none' }], { duration: 380, delay: i * 90, fill: 'backwards' })); say('かどとかどでつながって、国を広げよう'); await cut(S.turn === ME ? 'きみからスタート！' : `${nm(S.turn)}からスタート！`, 1300) }
      if (e.t === 'put') await put(e, N, g);
      if (e.t === 'full') { Snd.play('full'); await cut(`${nm(e.p)}がぜんぶ置いた！<br>+${Game.FULL}点`, 1700) }
      if (e.t === 'out' && !S.P[e.p].full) { Snd.play('out'); if (e.p === ME) { sel = null; tray(); if (!S.over) await cut('もう置ける場所がない！<br>きみはここまで', 1700) } else { say(`${nm(e.p)}は、もう置けない`); await sleep(650) } }
    }
  }

  /* ---- 進行 ---- */
  async function run(table) {
    T = table; ME = T.me; S = null; sel = null; ori = {}; hide = lastP = -1; wave = null; FX = []; busy = true; drag = null; const g = ++gen; document.documentElement.style.setProperty('--me', Art.CH[ME].c); $('title').hidden = true; $('game').hidden = false; $('cut').hidden = true; scrollTo(0, 0); Bgm.heat(0);
    for (; ;) {
      const was = S && !S.over && S.turn; const m = await T.next(); if (g !== gen) return; busy = true; const first = !S; if (first) { S = m.S; size() }
      if (m.jump) { S = m.S; hide = -1; lastP = S.log.length - 1; if (!S.over && !can()) sel = null } else await show(m.ev, m.S, g); if (g !== gen) return; S = m.S; hide = -1; busy = false;
      if (sel) { if (!can() || !S.P[ME].left.includes(sel.k)) sel = null; else { legal = fits(sel.k, sel.o); if (why() && mine() && !drag) if (legal.length) snap(99, false); else if (!Game.can(S, ME, [sel.k])) sel = null; else choose(sel.k) } }
      all(); if (S.over) return finish(g);
      if (S.turn === ME && T.idle()) { if (!first || m.jump || S.first === ME) { Snd.play('mine'); if (was === ME && !m.jump && m.ev.some(e => e.t === 'put') && S.log.at(-1)?.p === ME) { controls(); if (!sel) say(S.P.filter(q => !q.out).length > 1 ? 'つづけて、もう1回きみの番！ (順番は1周ごとに逆まわり)' : 'のこりは、きみだけ。置けるだけ置こう！') } } } else if (S.turn !== ME) say(can() ? `${nm(S.turn)}が考え中…` : `${nm(S.turn)}が考え中… きみはここまで`);
    }
  }
  // さいごに、1人ずつ国がジャンプして点をかぞえる
  async function finish(g) {
    busy = true; sel = null; lastP = -1; paint(); const R = Game.ranks(S), top = R.filter(q => q.r === 1), win = top.some(q => q.p === ME); rec.n++; if (win) rec.w++; store('block-rec', rec); await cut('おしまい！', 1000); if (g !== gen) return;
    for (const q of [...R].reverse()) { const L = S.log.filter(z => z.p === q.p).map(z => cs(z.c)), n = L.flat().length; wave = q; paint(); say(`${nm(q.p)}の国は ${n}マス${q.star ? ` + 星${q.star}つで${q.star * Game.STAR}点` : ''}${q.full ? ` + 使い切り${Game.FULL}点` : ''}`); let k0 = -1; const b = $('p' + q.p).querySelector('b');
      await anim(950, (c, t) => { const k = Math.floor(t * 9); if (k !== k0) { k0 = k; Snd.play('count', k); b.innerHTML = `${Math.round(q.sc * Math.min(1, t * 1.15))}<small>点</small>` } L.forEach((z, i) => { const h = Math.sin(Math.max(0, Math.min(1, t * 1.7 - i / L.length * .7)) * Math.PI) * .75; c.save(); c.translate(0, -h); Art.piece(c, z, q.p, 'g'); c.restore() }) }); if (g !== gen) return; b.innerHTML = `${q.sc}<small>点</small>`; wave = null; paint(); await sleep(250) }
    Snd.play(win ? 'win' : 'lose'); say(top.length > 1 ? `${top.map(q => nm(q.p)).join('と')}が同じ点で1位！` : `${nm(top[0].p)}の勝ち！`); const conf = Array.from({ length: 60 }, () => ({ x: Math.random() * S.w, y: -Math.random() * 6, v: 1 + Math.random(), c: Art.CH[top[Math.floor(Math.random() * top.length)].p][Math.random() < .5 ? 'c' : 'l'], r: Math.random() * 6 })); anim(2600, (c, t) => conf.forEach(q => { c.save(); c.translate(q.x + Math.sin(t * 9 + q.r) * .5, q.y + t * q.v * S.w * 1.3); c.rotate(q.r + t * 9); c.fillStyle = q.c; c.fillRect(-.2, -.12, .4, .24); c.restore() })); await sleep(1300); if (g !== gen) return;
    const online = !!RM; $('end').innerHTML = `<h2>${top.length > 1 ? win ? 'いっしょに1位！' : '同じ点で1位！' : win ? 'きみの国が一番！' : nm(top[0].p) + 'の勝ち'}</h2><ol id="rank">${R.map(q => { const c = q.sc - q.star * Game.STAR - (q.full ? Game.FULL : 0); return `<li class="${q.r === 1 ? 'w' : ''}"><canvas data-p="${q.p}"></canvas><span>${q.r}位 ${nm(q.p)}<small>${c}マス${q.star ? ` + 星${q.star}つ` : ''}${q.full ? ` + 使い切り${Game.FULL}点` : ''}</small></span><b>${q.sc}点</b></li>` }).join('')}</ol><p>これまで ${rec.n}回中 ${rec.w}回 1位</p>${online && !RM.host ? '<p>次は部屋を作った人がえらぶよ</p>' : ''}<div class="row">${online && !RM.host ? '' : '<button class="btn go" id="again">もう1回</button>'}<button class="btn" id="look">盤を見る</button><button class="btn" id="home">${!online ? 'タイトルへ' : RM.host ? 'ほかのゲーム' : '部屋にもどる'}</button></div>`;
    $('end').querySelectorAll('canvas').forEach(c => { const p = +c.dataset.p; Art.portrait(c, p, 34, R.find(q => q.p === p).r === 1 ? 'g' : 'n') }); if ($('again')) $('again').onclick = () => { if (online) return RM.again(); $('end').close(); run(solo(S.n)) }; $('home').onclick = () => { if (online) return RM.exit(); $('end').close(); title() };
    $('look').onclick = () => { $('end').close(); $('put').disabled = false; $('put').textContent = '結果にもどる' }; $('end').showModal();
  }
  $('put').addEventListener('click', () => { if (S?.over && !$('put').disabled && $('end').innerHTML && !$('end').open) $('end').showModal() });
  function title() {
    gen++; T = null; S = null; Bgm.heat(0); $('game').hidden = true; $('title').hidden = false; $('cont').hidden = !load('block-save'); $('rec').textContent = rec.n ? `これまで ${rec.n}回中 ${rec.w}回 1位` : '';
    document.querySelectorAll('[data-n]').forEach(b => { const o = +b.dataset.n === num; b.classList.toggle('on', o); b.setAttribute('aria-pressed', o) }); document.querySelectorAll('[data-lv]').forEach(b => { const o = +b.dataset.lv === lv; b.classList.toggle('on', o); b.setAttribute('aria-pressed', o) });
  }

  /* ---- 題名の絵と説明 ---- */
  const P = (k, o, x, y) => Game.O[k][o].map(([a, b]) => [a + x, b + y]);
  const OK = [{ k: 0, c: P(3, 0, 0, 2) }, { k: 0, c: P(1, 0, 2, 1), m: 'g' }], NG = [{ k: 0, c: P(3, 0, 0, 2) }, { k: 0, c: P(1, 0, 1, 1), m: 'x' }];
  const art = () => {
    Art.scene($('poster'), 13, 7, Math.min(26, (innerWidth - 34) / 13), [{ k: 0, c: P(13, 0, 0, 3), m: 'g' }, { k: 0, c: P(4, 0, 2, 2), m: 'n' }, { k: 0, c: P(5, 0, 1, 0), m: 'n' }, { k: 1, c: P(12, 0, 4, 3), m: 'g' }, { k: 1, c: P(1, 0, 7, 6) }, { k: 1, c: P(3, 1, 2, 5), m: 'o' }, { k: 2, c: P(14, 0, 6, 0), m: 'g' }, { k: 2, c: P(5, 0, 8, 3), m: 'n' }, { k: 3, c: P(11, 0, 10, 5), m: 'g' }, { k: 3, c: P(8, 0, 10, 0), m: 'o' }, { k: 3, c: P(3, 3, 11, 2), m: 'n' }].filter(p => p.c.every(q => q[0] < 13 && q[1] < 7)), { stars: [[9, 2], [0, 1]] });
    Art.scene($('fo'), 5, 4, 24, OK); Art.scene($('fx0'), 5, 4, 24, NG, { bad: [[1.5, 2]] });
  };
  $('help').innerHTML = `<h2>あそびかた</h2>${[['h1', 'さいしょは、スタートのマスから', 'きみの色のスタートのマスに重ねて、ブロックを1つ置く。'], ['h2', '同じ色は「かど」でつなぐ', '2つめからは、自分の色の「かど」と「かど」がふれる所に置く。光っているマスが、つなげられるかど。'], ['h3', '同じ色の「辺」はくっつけない', '辺がくっつく所には置けない。ほかの色とは、くっついても大丈夫。すきまを通って、相手の国にも入りこめるよ。'], ['h4', '1マス1点、星は+3点', `星のマスにブロックを重ねると、星がもらえる。星の場所は毎回変わる。${Game.SHAPES.length}個をぜんぶ置けたら、さらに+${Game.FULL}点。`]].map(([i, b, t]) => `<div class="rule"><canvas id="${i}"></canvas><div><b>${b}</b><span>${t}</span></div></div>`).join('')}<p><b>順番は、1周ごとに逆まわり。</b>先に置く人だけが得をしないようにするため。順番は盤の上に出ているよ。</p><p>置ける場所がなくなった人から終わり。全員が終わって、点がいちばん多い人の勝ち。大きいブロックは、あとになるほど置きにくいよ。</p><p><b>動かし方:</b> ブロックをタップして、盤の上でゆびをすべらせる。ブロックをタップすると回る。</p><div class="row"><button class="btn go" id="close">わかった</button></div>`;
  const help = () => { Art.scene($('h1'), 4, 4, 26, [{ k: 0, c: P(3, 1, 0, 2), m: 'g' }]); Art.scene($('h2'), 4, 4, 26, [{ k: 0, c: P(3, 1, 0, 2) }, { k: 0, c: P(1, 0, 2, 1), m: 'g' }]); Art.scene($('h3'), 4, 4, 26, [{ k: 0, c: P(3, 1, 0, 2) }, { k: 0, c: P(1, 0, 1, 1), m: 'x' }, { k: 1, c: P(1, 1, 3, 1), m: 'n' }], { bad: [[1.5, 2]] }); Art.scene($('h4'), 4, 4, 26, [{ k: 0, c: P(3, 0, 0, 1), m: 'g' }], { stars: [[3, 1], [2, 3]] }) };
  $('close').onclick = () => $('help').close(); $('how0').onclick = $('how1').onclick = () => { help(); $('help').showModal(); $('help').scrollTop = 0 };
  document.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { num = +b.dataset.n; store('block-n', num); Snd.unlock(); Snd.play('tap'); title() }); document.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => { lv = +b.dataset.lv; store('block-lv', lv); Snd.unlock(); Snd.play('tap'); title() });
  $('go').onclick = () => { Snd.unlock(); run(solo(num)) }; $('cont').onclick = () => { Snd.unlock(); const x = load('block-save'); if (x) run(solo(0, x)) };
  const lab = () => { $('snd').textContent = Snd.on ? '音あり' : '音なし'; $('snd').setAttribute('aria-pressed', Snd.on); $('spd').textContent = fast ? 'はやい' : 'ふつう'; $('spd').setAttribute('aria-label', '進む速さ: ' + $('spd').textContent) };
  $('snd').onclick = () => { Snd.toggle(); lab() }; $('spd').onclick = () => { fast = !fast; store('block-fast', fast); lab() }; lab(); art();
  document.addEventListener('pointerup', () => Snd.unlock(), true); // 部屋から来たときは、さいしょのタップで音を出す
  let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (S) { size(); $('tray').querySelectorAll('button').forEach(b => delete b.dataset.o); tray() } else art() }, 80) });
  if (RM) run(HUB.table(RM, RULE)); else title();
}
