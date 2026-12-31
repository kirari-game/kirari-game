// 画面。ひとり用も友だちの部屋も、「卓」T から1手ずつ受け取って動きと音にする(部屋の卓は table.js、ひとり用の卓は下の solo)。
{
  const HUB = (() => { try { return window.parent !== window && window.parent.Hiroba || null } catch { return null } })(), RM = HUB && HUB.enter(window), G = Game;
  const $ = i => document.getElementById(i), load = k => { try { return JSON.parse(localStorage.getItem('tile-town-' + k)) } catch { return null } }, store = (k, v) => { try { v == null ? localStorage.removeItem('tile-town-' + k) : localStorage.setItem('tile-town-' + k, JSON.stringify(v)) } catch { } };
  let T = null, ME = 0, S = null, gen = 0, sel = null, mine = false, lv = load('lv') ?? 0, num = load('n') || 3, fast = !!load('fast'), rec = load('rec') || { n: 0, w: 0 };
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, sp = ms => fast ? ms * .5 : ms, sleep = ms => new Promise(r => setTimeout(r, sp(ms))), copy = x => JSON.parse(JSON.stringify(x));
  const nm = p => !T ? '' : p === ME ? 'きみ' : !T.seats[p].cpu && T.seats[p].name || Art.NAME[p], say = t => { $('msg').textContent = t }, el = (tag, cls, html = '') => { const d = document.createElement(tag); d.className = cls; d.innerHTML = html; return d };
  const KIND = { c: 'ケーキの町', r: 'チョコの道', t: 'ソフトクリームの塔' }, names = a => a.map(nm).join('と');

  function solo(n, from) {
    const Q = from || G.create(n); let first = true, go = null;
    const step = (p, a) => { const ev = G.act(Q, p, a); if (ev) store('save', Q.over ? null : Q); return ev && { S: copy(Q), ev, p, a } };
    return {
      me: 0, seats: Q.P.map((p, i) => ({ cpu: i > 0, name: '' })), idle: () => true, send(a) { const m = step(0, a); if (m && go) { const f = go; go = null; f(m) } },
      next() { if (first) { first = false; return Promise.resolve({ S: copy(Q), ev: from ? [] : [{ t: 'turn', p: Q.turn }], jump: !!from }) } const c = G.waiting(Q).find(p => p !== 0); return c == null ? new Promise(ok => go = ok) : sleep(650).then(() => step(c, G.think(Q, c, !lv))) }
    };
  }
  const RULE = { create: s => G.create(s.length), open: S => [{ t: 'turn', p: S.turn }], waiting: G.waiting, over: S => S.over, limit: () => 80000, apply: (S, p, a) => G.act(S, p, a), cpu: (S, p) => G.think(S, p, false), mask: G.mask };

  /* ---- カメラ ---- 盤の座標はタイル1枚が100 */
  const cam = { x: 50, y: 50, s: .6 }; let aim = null, raf = 0, held = false; // held = 自分で動かした
  const size = () => [$('view').clientWidth, $('view').clientHeight];
  function place() { const [w, h] = size(); $('z0').hidden = !held; $('z1').hidden = held; $('cam').setAttribute('transform', `translate(${(w / 2 - cam.x * cam.s).toFixed(2)} ${(h / 2 - cam.y * cam.s).toFixed(2)}) scale(${cam.s.toFixed(4)})`) }
  function move(to, now) {
    aim = to; if (now || calm) { Object.assign(cam, to); aim = null; return place() } if (raf) return; let last = performance.now();
    const f = t => { raf = 0; if (!aim) return; const k = 1 - Math.exp(-(t - last) / (fast ? 60 : 110)); last = t; for (const i in cam) cam[i] += (aim[i] - cam[i]) * k; if (Math.abs(aim.x - cam.x) + Math.abs(aim.y - cam.y) < .4 && Math.abs(aim.s - cam.s) < .001) { Object.assign(cam, aim); aim = null } else raf = requestAnimationFrame(f); place() }; raf = requestAnimationFrame(f);
  }
  function fit(cells, now, max = .92) { const [w, h] = size(), X = cells.map(c => c[0]), Y = cells.map(c => c[1]), x0 = Math.min(...X), x1 = Math.max(...X) + 1, y0 = Math.min(...Y), y1 = Math.max(...Y) + 1; const go = W => { const s = Math.max(.2, Math.min(max, W / ((x1 - x0) * 100 + 26), h / ((y1 - y0) * 100 + 50))); return { x: (x0 + x1) * 50 + (w - W) / 2 / s, y: (y0 + y1) * 50 - 8, s } }; let to = go(w);
    if (cells.some(([x, y]) => (x * 100 + 90 - to.x) * to.s > w / 2 - 54 && (y * 100 + 10 - to.y) * to.s < 54 - h / 2)) to = go(w - 54); move(to, now) } // 右上のボタンの下にマスがかくれないように
  const allCells = () => [...S.tiles.map(t => [t.x, t.y]), ...(sel ? sel.sp : [])], home = now => { held = false; fit(allCells(), now) };
  const scr = (x, y) => { const r = $('view').getBoundingClientRect(); return [r.left + r.width / 2 + (x - cam.x) * cam.s, r.top + r.height / 2 + (y - cam.y) * cam.s] };
  function focus(x, y, min = .5) { // 置く場所が小さすぎたら近づく
    const s = Math.max(aim?.s ?? cam.s, min), [w, h] = size(), k = { x: aim?.x ?? cam.x, y: aim?.y ?? cam.y, s }, cl = (v, c, half) => Math.max(c - half, Math.min(c + half, v)); k.x = cl(k.x, x * 100 + 50, Math.max(0, w / 2 / s - 85)); k.y = cl(k.y, y * 100 + 50, Math.max(0, h / 2 / s - 95)); move(k);
  }
  {
    const v = $('view'), P = new Map(); let far = 0, st = null;
    const snap = () => { const a = [...P.values()]; st = { x: a.reduce((q, p) => q + p[0], 0) / a.length, y: a.reduce((q, p) => q + p[1], 0) / a.length, d: a.length > 1 ? Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) : 0 } };
    v.addEventListener('pointerdown', e => { if (e.target.closest('#zm')) return; v.setPointerCapture(e.pointerId); if (!P.size) far = 0; P.set(e.pointerId, [e.clientX, e.clientY]); snap() });
    v.addEventListener('pointermove', e => {
      if (!P.has(e.pointerId)) return; const o = st; P.set(e.pointerId, [e.clientX, e.clientY]); snap(); far += Math.hypot(st.x - o.x, st.y - o.y) + (P.size > 1 ? 9 : 0); if (far < 9 || !S) return; aim = null; held = true; const r = v.getBoundingClientRect(), z = o.d && st.d ? st.d / o.d : 1; zoom(z, o.x - r.left, o.y - r.top); cam.x -= (st.x - o.x) / cam.s; cam.y -= (st.y - o.y) / cam.s; keep(); place()
    });
    const up = e => { if (!P.delete(e.pointerId)) return; if (P.size) return snap(); if (e.type === 'pointerup' && far < 9) tap(e.clientX, e.clientY) }; v.addEventListener('pointerup', up); v.addEventListener('pointercancel', up);
    const zoom = (z, px, py) => { const [w, h] = size(), s = Math.max(.2, Math.min(1.5, cam.s * z)), a = (px - w / 2), b = (py - h / 2); cam.x += a / cam.s - a / s; cam.y += b / cam.s - b / s; cam.s = s };
    const keep = () => { const c = S.tiles, X = c.map(t => t.x * 100), Y = c.map(t => t.y * 100); cam.x = Math.max(Math.min(...X), Math.min(Math.max(...X) + 100, cam.x)); cam.y = Math.max(Math.min(...Y), Math.min(Math.max(...Y) + 100, cam.y)) };
    v.addEventListener('wheel', e => { e.preventDefault(); if (!S) return; aim = null; held = true; const r = v.getBoundingClientRect(); zoom(Math.exp(-e.deltaY / 500), e.clientX - r.left, e.clientY - r.top); keep(); place() }, { passive: false });
    $('z1').onclick = () => { if (S) { held = true; move({ ...cam, s: Math.min(1.5, cam.s * 1.4) }) } }; $('z0').onclick = () => S && home(); new ResizeObserver(() => S && (held ? place() : home(true))).observe(v);
  }

  /* ---- 描く ---- */
  const cells = (list, cls) => list.map(([x, y]) => `<rect class="hl ${cls}" x="${x * 100 + 3}" y="${y * 100 + 3}" width="94" height="94" rx="7"/>`).join('');
  function board() {
    const cs = G.comps(S), ts = S.tiles.map((t, i) => ({ t, i })).sort((a, b) => a.t.y - b.t.y || a.t.x - b.t.x);
    $('gr').innerHTML = ts.map(({ t }) => `<rect x="${t.x * 100}" y="${t.y * 100 + 9}" width="100" height="100" rx="7" fill="#7d4620"/>`).join('') + ts.map(({ t, i }) => `<g id="g${i}" transform="translate(${t.x * 100} ${t.y * 100})"><g transform="rotate(${t.r * 90} 50 50)">${Art.ground(t.k, cs.of[i].flatMap((c, j) => c.open ? [] : [j]))}</g></g>`).join('');
    $('st').innerHTML = ts.map(({ t, i }) => `<g id="s${i}" transform="translate(${t.x * 100} ${t.y * 100})">${Art.stand(t.k, t.r)}${t.g ? `<g id="m${i}">${Art.stood(t.g.p, ...Art.at(t.k, t.r, t.g.f))}</g>` : ''}</g>`).join('');
  }
  function people(mood = {}) {
    $('rd').textContent = S.over ? 'おしまい' : `のこり${Math.ceil(S.left / S.P.length)}周`;
    $('pl').innerHTML = S.P.map((q, p) => `<div class="p${!S.over && S.turn === p ? ' t' : ''}" id="p${p}" style="--c:${Art.COL[p][0]}">${Art.bear(p, mood[p])}<div><span class="n">${nm(p)}</span><span class="s">${q.pt}<small>点</small></span><span class="g" role="img" aria-label="手もとのグミ${q.g}こ">${Array.from({ length: G.GUMMY }, (_, i) => `<i class="${i < q.g ? '' : 'x'}"></i>`).join('')}</span></div></div>`).join('');
  }
  const cand = c => c ? `<span class="cn">${Art.ICON.k}+${c}点</span>` : '';
  function tray(on) {
    $('pan').innerHTML = `<div class="tray">${S.tray.map((o, i) => { const no = !G.spots(S, o.k).length; return `<button class="pt${sel?.i === i ? ' on' : ''}${no ? ' no' : ''}" data-i="${i}" ${on && !no ? '' : 'aria-disabled="true"'} aria-label="お皿${i + 1}${o.c ? `、こんぺいとう${o.c}こ` : ''}"><div class="pl">${Art.tile(o.k)}</div><span>${no ? 'いまは置けない' : cand(o.c)}</span></button>` }).join('')}</div><p>えらばれなかったお皿は、こんぺいとうが1つ増える</p>`;
    $('pan').querySelectorAll('.pt').forEach(b => b.onclick = () => { if (!mine) return; const i = +b.dataset.i; if (!G.spots(S, S.tray[i].k).length) return say('そのタイルが合うマスは、いまはないよ'); pick(i) });
  }
  function all(mood) { board(); people(mood); $('hi').innerHTML = $('sp').innerHTML = $('gh').innerHTML = '' }

  /* ---- きみの番 ---- */
  function pick(i) { Snd.play('pick'); const k = S.tray[i].k; sel = { i, k, sp: G.spots(S, k), x: null, r: 0, g: -1 }; tray(true); spots(); $('gh').innerHTML = $('hi').innerHTML = ''; if (!held || sel.sp.length < 4) home(); say('光っているマスをタップ。絵が合う場所だけ光るよ') }
  const spots = () => { $('sp').innerHTML = !sel ? '' : sel.sp.filter(([x, y]) => x !== sel.x || y !== sel.y).map(([x, y]) => `<g class="sp${sel.x == null ? '' : ' dim'}"><rect x="${x * 100 + 7}" y="${y * 100 + 7}" width="86" height="86" rx="12"/><path d="M${x * 100 + 50} ${y * 100 + 36}v28M${x * 100 + 36} ${y * 100 + 50}h28"/></g>`).join('') };
  function tap(px, py) {
    if (!mine) return; const r = $('view').getBoundingClientRect(), x = cam.x + (px - r.left - r.width / 2) / cam.s, y = cam.y + (py - r.top - r.height / 2) / cam.s; if (!sel) return say('さきに、下のお皿から1枚えらんでね');
    let b = null, bd = 95; for (const [a, c] of sel.sp) { const d = Math.max(Math.abs(a * 100 + 50 - x), Math.abs(c * 100 + 50 - y)); if (d < bd) { bd = d; b = [a, c] } } if (!b || bd > 50 && bd * cam.s > 34) return;
    if (b[0] === sel.x && b[1] === sel.y) return spin(); [sel.x, sel.y] = b; sel.rs = G.turns(S, sel.k, ...b); sel.r = sel.rs[0]; sel.g = -1; Snd.play('put'); if (!held) fit(S.tiles.map(t => [t.x, t.y]).concat([b])); focus(...b); set('drop');
  }
  function spin() { if (sel.rs.length < 2) return; const o = sel.r; sel.r = sel.rs[(sel.rs.indexOf(sel.r) + 1) % sel.rs.length]; if (sel.g >= 0 && sel.L[sel.g].own.some(Boolean)) sel.g = -1; Snd.play('turn'); set('spin', o) }
  const dir = (f, r) => ['上', '右', '下', '左'][(f.e[0] + r) % 4];
  // 置いたらどうなるか。g にグミを置いたときの、この1手の点
  function gain() { let v = S.tray[sel.i].c; for (const c of sel.L) { const own = [...c.own]; if (c.j === sel.g) own[ME]++; const m = Math.max(...own); if (!c.open && m && own[ME] === m) v += G.points(c) } const m = G.grid(S); for (const c of G.comps(S, m).list) if (c.k === 't' && c.open === 1 && c.own[ME]) { const t = S.tiles[[...c.cells][0]]; if (Math.abs(t.x - sel.x) < 2 && Math.abs(t.y - sel.y) < 2) v += 9 } return v }
  function set(how, from) {
    const { k, r, x, y } = sel, m = G.grid(S), cs = G.comps(S, m), F = G.TILE[k].f; sel.L = G.look(S, k, r, x, y, m, cs); if (sel.g >= 0 && sel.L[sel.g].own.some(Boolean)) sel.g = -1; spots();
    const g = sel.g < 0 ? '' : Art.stood(ME, ...Art.at(k, r, sel.g)), inner = `<rect y="9" width="100" height="100" rx="7" fill="#7d4620"/><g id="gg"><g transform="rotate(${r * 90} 50 50)">${Art.ground(k, sel.L.flatMap(c => c.open ? [] : [c.j]))}</g></g><g id="gs">${Art.stand(k, r)}${g}</g><rect x="1" y="1" width="98" height="98" rx="7" fill="none" stroke="#fff" stroke-width="8"/><rect x="1" y="1" width="98" height="98" rx="7" fill="none" stroke="#e8274a" stroke-width="4.500"/>`;
    $('gh').innerHTML = `<g transform="translate(${x * 100} ${y * 100 - 5})"><g class="gh" id="gt">${inner}</g></g>`; anim($('gt'), how, r, from);
    const lit = sel.g < 0 ? [] : sel.L[sel.g].was.flatMap(c => [...c.cells]).map(i => [S.tiles[i].x, S.tiles[i].y]); $('hi').innerHTML = cells(lit, 'w');
    const many = kd => F.filter(f => f.k === kd).length > 1, left = S.P[ME].g, btn = c => {
      const f = F[c.j], w = c.own.some(Boolean), won = w && G.owners({ own: c.own }), v = G.points(c, true), nam = (many(c.k) ? dir(f, r) + 'の' : '') + (c.k === 'r' ? many('r') ? '道' : 'チョコの道' : c.k === 'c' ? 'ケーキ' : 'ソフト塔');
      const t = w ? c.open ? `${names(won)}の場所` : `完成！${names(won)}に+${v}` : !c.open ? `完成！ +${v}点` : c.k === 't' ? `まわり${c.around - 1}/8` : `いま${c.cells.size}枚ぶん`;
      return `<button data-g="${c.j}" ${w || !left ? 'disabled' : ''} aria-pressed="${sel.g === c.j}">${Art.ICON[c.k]}<span>${nam}<small>${t}</small></span></button>`;
    }, up = gain();
    $('pan').innerHTML = `<div class="set"><div class="L">${Art.tile(k, r, g)}${sel.rs.length > 1 ? '<button class="btn on" id="tn">まわす</button>' : '<b style="font-size:13px">向きは1つだけ</b>'}</div><div class="op">${sel.L.map(btn).join('')}<button class="z${sel.L.length % 2 ? '' : ' w'}" data-g="-1" aria-pressed="${sel.g < 0}">グミを置かない</button></div></div><div class="dc"><button class="btn" id="bk">えらび直す</button><button class="btn go" id="ok">これで決まり${up ? ` +${up}点` : ''}</button></div>`;
    $('pan').querySelectorAll('[data-g]').forEach(b => b.onclick = () => { const v = +b.dataset.g; if (v === sel.g) return; sel.g = v; Snd.play(v < 0 ? 'tap' : 'gum'); set(v < 0 ? '' : 'gum') });
    if ($('tn')) $('tn').onclick = spin; $('pan').querySelector('.L .tl').onclick = spin; $('bk').onclick = () => { Snd.play('tap'); sel = null; $('gh').innerHTML = $('hi').innerHTML = ''; spots(); tray(true); say('お皿から1枚えらんでね') };
    $('ok').onclick = () => { mine = false; const { i, x, y, r, g } = sel; $('sp').innerHTML = $('hi').innerHTML = ''; tray(false); T.send({ t: 'put', i, x, y, r, g }) };
    say(!left ? 'グミが品切れ！ どこかが完成するともどるよ' : sel.g < 0 ? 'グミをどこに置く？ 置いた場所が完成すると点になる' : sel.L[sel.g].open ? `${KIND[F[sel.g].k]}に置くよ。${sel.L[sel.g].k === 't' ? 'まわりの8マスをうめたら9点' : `あと${sel.L[sel.g].open}か所つなげば完成`}` : 'その場で完成！ グミはすぐもどってくるよ');
  }
  function anim(e, how, r, from) {
    if (calm || !how || !e) return; e.style.transformBox = 'fill-box'; e.style.transformOrigin = '50% 50%'; const A = (q, k, o) => q?.animate(k, { duration: sp(260), easing: 'cubic-bezier(.3,1.500,.5,1)', ...o });
    if (how === 'drop') A(e, [{ transform: 'translateY(-46px) scale(1.12)', opacity: .4 }, { transform: 'none', opacity: 1 }]);
    if (how === 'spin') { const g = $('gg'); g.style.transformBox = 'view-box'; g.style.transformOrigin = '0 0'; const d = ((r - from + 4) % 4) * 90, t = a => `translate(50px,50px) rotate(${a}deg) translate(-50px,-50px)`; A(g, [{ transform: t(-d) }, { transform: t(0) }], { duration: 280 }); A($('gs'), [{ opacity: 0 }, { opacity: 0, offset: .5 }, { opacity: 1 }], { easing: 'linear' }) }
    if (how === 'gum') A($('gh').querySelector('.gp'), [{ transform: 'translateY(-70px) scale(.8,1.3)' }, { transform: 'scale(1.25,.7)', offset: .6 }, { transform: 'none' }], { duration: 340 });
  }

  /* ---- 飛ぶもの ---- */
  const mid = r => [r.left + r.width / 2, r.top + r.height / 2];
  function fly(html, a, b, w, w2 = w, { ms = 420, spin = 0, arc = 60, delay = 0 } = {}) {
    if (calm) return Promise.resolve(); const d = el('div', 'fly', html); d.style.width = w + 'px'; d.style.opacity = 0; document.body.append(d); const h = d.offsetHeight, t = (p, k, r) => `translate(${p[0] - w / 2}px,${p[1] - h / 2}px) scale(${k}) rotate(${r}deg)`, k = w2 / w;
    d.animate([{ transform: t(a, 1, 0), opacity: 1 }, { transform: t([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - arc], (1 + k) / 2 * 1.15, spin / 2), opacity: 1, offset: .5 }, { transform: t(b, k, spin), opacity: 1 }], { duration: sp(ms), delay: sp(delay), easing: 'cubic-bezier(.4,.1,.5,1)' }); return new Promise(ok => setTimeout(() => { d.remove(); ok() }, sp(ms + delay)));
  }
  function burst(x, y, n = 7) { if (calm) return; const [a, b] = scr(x, y), r = $('view').getBoundingClientRect(); for (let i = 0; i < n; i++) { const d = el('i', 'bit'), q = Math.random() * 6.3, f = 30 + Math.random() * 52; d.style.background = ['#ee2f4b', '#ffd447', '#fff', '#8f46dc', '#2583ec', '#ff86a8'][i % 6]; $('view').append(d); const X = a - r.left, Y = b - r.top; d.animate([{ transform: `translate(${X}px,${Y}px) rotate(0)`, opacity: 1 }, { transform: `translate(${X + Math.cos(q) * f}px,${Y + Math.sin(q) * f - 18}px) rotate(${q * 90}deg)`, opacity: 1, offset: .6 }, { transform: `translate(${X + Math.cos(q) * f * 1.2}px,${Y + Math.sin(q) * f + 26}px) rotate(${q * 160}deg)`, opacity: 0 }], { duration: sp(800), easing: 'ease-out' }); setTimeout(() => d.remove(), sp(790)) } }
  const plus = (p, v) => { S.P[p].pt += v; const e = $('p' + p); e.querySelector('.s').innerHTML = S.P[p].pt + '<small>点</small>'; e.querySelector('em')?.remove(); e.append(el('em', '', '+' + v)) };
  const pop = (html, ms) => { const d = el('div', '', html); $('pop').replaceChildren(d); if (!calm) d.animate([{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.08)', opacity: 1, offset: .6 }, { transform: 'none' }], sp(260)); if (ms) setTimeout(() => d.remove(), sp(ms)) };
  const face = a => a.map(p => Art.bear(p, 'g')).join('');

  /* ---- できごと ---- S を少しずつ進めながら見せる。最後に正しい状態と入れかえる */
  async function show(ev, g) {
    let at = [0, 0]; for (const e of ev) {
      if (g !== gen) return;
      if (e.t === 'put') {
        at = [e.x, e.y]; const own = e.p === ME && sel && sel.x === e.x && sel.y === e.y && sel.r === e.r && sel.g === e.g, c = [e.x * 100 + 50, e.y * 100 + 50], from = mid($('pan').querySelectorAll('.pl')[e.i]?.getBoundingClientRect() || $('pan').getBoundingClientRect());
        if (!own) { $('gh').innerHTML = $('hi').innerHTML = $('sp').innerHTML = ''; sel = null; tray(false); $('pan').querySelectorAll('.pt')[e.i]?.classList.add('on'); say(`${nm(e.p)}がタイルを置くよ`); held = false; fit(S.tiles.map(t => [t.x, t.y]).concat([at])); Snd.play('fly'); await sleep(260); if (g !== gen) return; const p = $('pan').querySelectorAll('.pl')[e.i]; if (p) p.parentNode.style.visibility = 'hidden'; await fly(Art.tile(e.k, e.r), from, scr(...c), 92, 104 * (aim?.s || cam.s), { arc: 40 }); if (g !== gen) return }
        S.tiles.push({ x: e.x, y: e.y, k: e.k, r: e.r, p: e.p, g: e.g < 0 ? null : { p: e.p, f: e.g } }); if (e.g >= 0) S.P[e.p].g--; sel = null; const n = S.tiles.length - 1, tr = S.tray; S.tray = tr.map((o, i) => i === e.i ? { ...o, c: 0 } : o); all(); $('hi').innerHTML = cells([at], ''); setTimeout(() => { if (g === gen && $('hi').childElementCount === 1) $('hi').innerHTML = '' }, sp(500)); Snd.play('put');
        const gm = $('m' + n), q = gm?.querySelector('.gp'); if (!calm) { for (const d of [$('g' + n), $('s' + n)]) { d.firstElementChild && d.animate([{ transform: `translate(${e.x * 100}px,${e.y * 100 - 7}px)` }, { transform: `translate(${e.x * 100}px,${e.y * 100 + 3}px)`, offset: .5 }, { transform: `translate(${e.x * 100}px,${e.y * 100}px)` }], sp(220)) } if (q && !own) { q.animate([{ transform: 'translateY(-90px) scale(.8,1.3)', opacity: 0 }, { transform: 'translateY(-90px) scale(.8,1.3)', opacity: 1, offset: .3 }, { transform: 'scale(1.3,.65)', offset: .75 }, { transform: 'none' }], { duration: sp(520), easing: 'ease-in' }); setTimeout(() => g === gen && Snd.play('gum'), sp(330)) } }
        if (e.g >= 0 && !own) say(`${nm(e.p)}が${KIND[G.TILE[e.k].f[e.g].k]}にグミを置いた`);
        if (e.c) { Snd.play('candy', 0); await Promise.all(Array.from({ length: e.c }, (_, i) => fly(Art.ICON.k, from, mid($('p' + e.p).getBoundingClientRect()), 26, 22, { spin: 360, delay: i * 90, arc: 20, ms: 480 }))); if (g !== gen) return; plus(e.p, e.c) } await sleep(own ? 160 : e.g < 0 ? 260 : 520);
      }
      if (e.t === 'done') await finishArea(e, at, g);
      if (e.t === 'final') { all(); $('pan').innerHTML = ''; say('タイルがなくなった！ 作りかけの場所も、今ある分だけ点になるよ'); pop('<span class="big">さいごの点数</span>'); Snd.play('end'); held = false; fit(S.tiles.map(t => [t.x, t.y])); await sleep(1700); for (const x of e.items) { if (g !== gen) return; await leftover(x, g) } $('pop').replaceChildren(); $('hi').innerHTML = ''; await sleep(500) }
      if (e.t === 'turn' && e.p !== ME) say(`${nm(e.p)}の番`);
    }
  }
  const xy = i => [S.tiles[i].x, S.tiles[i].y];
  async function finishArea(e, at, g) {
    const c = e.cells.map(xy).sort((a, b) => Math.hypot(a[0] - at[0], a[1] - at[1]) - Math.hypot(b[0] - at[0], b[1] - at[1])); $('hi').innerHTML = ''; if (e.k !== 't') { fitIn(c); await sleep(120) }
    for (const [i, q] of c.entries()) { if (g !== gen) return; $('hi').insertAdjacentHTML('beforeend', cells([q], '')); Snd.play('cell', i); burst(q[0] * 100 + 50, q[1] * 100 + 50, c.length > 7 ? 4 : 7); await sleep(c.length > 7 ? 80 : 125) }
    Snd.play('done'); const how = e.k === 't' ? 'まわりの8マスがうまった' : e.k === 'r' ? `タイル${c.length}枚` : `タイル${c.length}枚${e.s ? `+いちご${e.s}こ` : ''}、1つ2点`;
    if (!e.w.length) { pop(`${KIND[e.k]}が完成<br>だれのグミもいないので0点`, 1500); await sleep(900); $('hi').innerHTML = ''; return }
    const up = c.reduce((a, q) => a + q[1] * 100 + 50, 0) / c.length < cam.y; $('pop').style.cssText = up ? 'top:auto;bottom:12px' : '';
    pop(`${KIND[e.k]}が完成！<span class="big">${face(e.w)}+${e.v}点</span>${how}`); say(e.w.length > 1 ? `グミが同じ数！ ${names(e.w)}が、どちらも${e.v}点` : e.own.filter(Boolean).length > 1 ? `グミが多い${nm(e.w[0])}が、${e.v}点をひとりじめ！` : `${nm(e.w[0])}に${e.v}点！`); await sleep(420);
    await Promise.all(e.back.map((b, i) => { const t = S.tiles[b.i], a = Art.at(t.k, t.r, b.f), m = $('m' + b.i); if (m) m.style.visibility = 'hidden'; return fly(Art.bear(b.p, 'g'), scr(t.x * 100 + a[0], t.y * 100 + a[1]), mid($('p' + b.p).getBoundingClientRect()), 34, 30, { ms: 560, delay: i * 110, spin: 360, arc: 46 }) })); if (g !== gen) return;
    e.back.forEach(b => { S.tiles[b.i].g = null; S.P[b.p].g++ }); const old = S.P.map(q => q.pt); board(); people(Object.fromEntries(e.w.map(p => [p, 'g']))); S.P.forEach((q, i) => q.pt = old[i]); e.w.forEach(p => plus(p, e.v)); Snd.play('pt'); await sleep(950); $('hi').innerHTML = ''; $('pop').replaceChildren();
  }
  const fitIn = c => { const [w, h] = size(), out = c.some(([x, y]) => { const a = (x * 100 + 50 - cam.x) * cam.s, b = (y * 100 + 50 - cam.y) * cam.s; return Math.abs(a) > w / 2 - 20 || Math.abs(b) > h / 2 - 20 }); if (out) fit(S.tiles.map(t => [t.x, t.y])) };
  async function leftover(e, g) { $('hi').innerHTML = cells(e.cells.map(xy), ''); $('pop').style.cssText = S.tiles[e.cells[0]].y * 100 + 50 < cam.y ? 'top:auto;bottom:12px' : ''; pop(`作りかけの${KIND[e.k]}<span class="big">${face(e.w)}+${e.v}点</span>`); Snd.play('pt'); e.w.forEach(p => plus(p, e.v)); await sleep(820) }

  /* ---- 進行 ---- */
  function controls() { if (S.over) return; mine = S.turn === ME; sel = null; tray(mine); if (!mine) return say(`${nm(S.turn)}が考え中…`); Snd.play('mine'); say(S.tiles.length < 2 + S.P.length ? 'きみの番！ お皿から1枚えらんで、町につなげよう' : 'きみの番！ お皿から1枚えらんでね') }
  async function run(table) {
    T = table; ME = T.me; S = null; sel = null; mine = false; const g = ++gen; $('title').hidden = true; $('game').hidden = false; $('pop').replaceChildren(); $('pan').innerHTML = ''; held = false; scrollTo(0, 0);
    for (; ;) {
      const m = await T.next(); if (g !== gen) return; mine = false; Bgm.heat(m.S.left <= m.S.P.length * 2 ? .55 : 0);
      if (m.jump || !S) { S = m.S; sel = null; all(); home(true) } else { await show(m.ev, g); if (g !== gen) return; S = m.S; sel = null; if (!S.over) { all(); if (!held) home() } }
      if (S.over) return finish(); tray(false); if (T.idle()) controls();
    }
  }
  function finish() {
    const W = S.win, me = W.includes(ME), on = !!RM; board(); people(Object.fromEntries(S.P.map((_, p) => [p, W.includes(p) ? 'g' : '']))); $('pan').innerHTML = ''; rec.n++; if (me) rec.w++; store('rec', rec); Bgm.heat(0); Snd.play(me ? 'win' : 'lose'); if (me) for (let i = 0; i < 6; i++) setTimeout(() => { const t = S.tiles[Math.random() * S.tiles.length | 0]; burst(t.x * 100 + 50, t.y * 100 + 50, 12) }, i * 160);
    const who = W.length > 1 ? `${names(W)}の引き分け` : `${nm(W[0])}の勝ち`; say(who + '！'); const row = (k, n) => `<tr><td>${n}</td>${S.P.map((q, p) => `<td class="${W.includes(p) ? 'win' : ''}">${q.by[k]}</td>`).join('')}</tr>`;
    $('end').innerHTML = `<h2>${who}！</h2><table><tr><td></td>${S.P.map((_, p) => `<th class="${W.includes(p) ? 'win' : ''}">${Art.bear(p, W.includes(p) ? 'g' : '')}<span>${nm(p)}</span></th>`).join('')}</tr>${row('c', 'ケーキの町')}${row('r', 'チョコの道')}${row('t', 'ソフト塔')}${row('k', 'こんぺいとう')}<tr><td>合計</td>${S.P.map((q, p) => `<td class="big ${W.includes(p) ? 'win' : ''}">${q.pt}</td>`).join('')}</tr></table><p>これまで ${rec.n}回中 ${rec.w}回 勝ち</p>${on && !RM.host ? '<p>次は部屋を作った人がえらぶよ</p>' : ''}<div class="row">${on && !RM.host ? '' : '<button class="btn go" id="again">もう1回</button>'}<button class="btn" id="see">町をながめる</button><button class="btn" id="home">${!on ? 'タイトルへ' : RM.host ? 'ほかのゲーム' : '部屋にもどる'}</button></div>`;
    if ($('again')) $('again').onclick = () => { if (on) return RM.again(); $('end').close(); run(solo(S.P.length)) }; $('home').onclick = () => { if (on) return RM.exit(); $('end').close(); title() }; $('see').onclick = () => $('end').close();
    const back = el('button', 'btn go', '結果にもどる'); back.style.margin = 'auto'; back.onclick = () => $('end').showModal(); $('pan').append(back); const g = gen; setTimeout(() => { if (g === gen) $('end').showModal() }, 1500);
  }
  function title() {
    gen++; T = null; S = null; mine = false; $('game').hidden = true; $('title').hidden = false; $('cont').hidden = !load('save'); $('rec').textContent = rec.n ? `これまで ${rec.n}回中 ${rec.w}回 勝ち` : ''; Bgm.heat(0);
    for (const [k, v] of [['n', num], ['lv', lv]]) document.querySelectorAll(`[data-${k}]`).forEach(b => { const o = +b.dataset[k] === v; b.classList.toggle('on', o); b.setAttribute('aria-pressed', o) });
  }

  /* ---- 題名の絵と説明 ---- */
  const PO = [[9, 0], [22, 1], [1, 2], [13, 2], [20, 3], [18, 1], [7, 3], [0, 0], [4, 1], [10, 3], [21, 1], [16, 0], [19, 1], [8, 0], [17, 0]], bear = { 1: [1, 0], 4: [3, 0], 7: [0, 0], 8: [2, 0], 11: [1, 0], 13: [0, 0] };
  $('poster').innerHTML = PO.map((_, i) => `<rect x="${i % 5 * 100}" y="${(i / 5 | 0) * 100 + 9}" width="100" height="100" rx="7" fill="#7d4620"/>`).join('') + PO.map(([k, r], i) => `<g transform="translate(${i % 5 * 100} ${(i / 5 | 0) * 100}) rotate(${r * 90} 50 50)">${Art.ground(k)}</g>`).join('') + PO.map(([k, r], i) => `<g transform="translate(${i % 5 * 100} ${(i / 5 | 0) * 100})">${Art.stand(k, r)}${bear[i] ? Art.stood(bear[i][0], ...Art.at(k, r, bear[i][1]), .95) : ''}</g>`).join('');
  const rule = (p, b, t, c = '') => `<div class="rule"><div class="pic ${c}">${p}</div><div><b>${b}</b>${t}</div></div>`;
  $('help').innerHTML = `<h2>あそびかた</h2>` +
    rule(Art.tile(16, 1) + Art.tile(17, 0), 'お皿から1枚えらんで、つなぐ', '道は道、ケーキはケーキ、草は草と、となりの絵が合うように置く。', 'd') +
    rule(Art.bear(0, 'g'), '自分のグミを1つ置ける', `置けるのは、いま置いたタイルの上だけ。もうだれかのグミがいる場所には置けない。グミは1人${G.GUMMY}こ。`) +
    rule(Art.ICON.r, 'チョコの道', '両はしが行き止まりになったら完成。タイル1枚につき1点。') +
    rule(Art.ICON.c, 'ケーキの町', 'クリームのかべで、ぐるっと囲んだら完成。タイル1枚につき2点。いちごがあると、1こにつき2点ふえる。') +
    rule(Art.ICON.t, 'ソフトクリームの塔', 'まわりの8マスがぜんぶうまったら完成。9点。') +
    rule(Art.bear(1) + Art.bear(2), '完成すると、グミがもどる', '別々に作っていた場所がつながって、グミが何人もいたら、多い人が点をもらう。同じ数なら、みんながもらう。', 'd') +
    rule(Art.ICON.k, 'こんぺいとうは1つ1点', `えらばれなかったお皿には、1つずつ増える(${G.CANDY}つまで)。いらないタイルも、だんだんおいしくなる。`) +
    `<p>全員が同じ枚数だけ置いたら終わり(2人なら16枚ずつ、3人なら13枚ずつ、4人なら11枚ずつ)。作りかけの場所も、置いたタイルといちごが1つ1点になる。塔は、塔とまわりのタイルが1枚1点。合計が一番多い人の勝ち！</p><p>盤は指で動かせる。2本の指で広げると大きくなるよ。</p><div class="row"><button class="btn go" id="close">わかった</button></div>`;
  document.querySelectorAll('.pic.d .gm').forEach(e => e.style.width = '46px');
  $('close').onclick = () => $('help').close(); $('how0').onclick = $('how1').onclick = () => { $('help').showModal(); $('help').scrollTop = 0 };
  document.querySelectorAll('[data-n],[data-lv]').forEach(b => b.onclick = () => { if (b.dataset.n) store('n', num = +b.dataset.n); else store('lv', lv = +b.dataset.lv); Snd.unlock(); Snd.play('tap'); title() });
  $('go').onclick = () => { Snd.unlock(); run(solo(num)) }; $('cont').onclick = () => { Snd.unlock(); const x = load('save'); if (x) run(solo(0, x)) };
  const lab = () => { $('snd').textContent = Snd.on ? '音あり' : '音なし'; $('snd').setAttribute('aria-pressed', Snd.on); $('spd').textContent = fast ? 'はやい' : 'ふつう'; $('spd').setAttribute('aria-label', '進む速さ: ' + $('spd').textContent) };
  $('snd').onclick = () => { Snd.toggle(); lab() }; $('spd').onclick = () => { fast = !fast; store('fast', fast); lab() }; lab();
  document.addEventListener('pointerup', () => Snd.unlock(), true); // 部屋から来たときは、さいしょのタップで音を出す
  if (RM) run(HUB.table(RM, RULE)); else title();
}
