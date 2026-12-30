// 画面。ひとり用も友だちの部屋も、「卓」T から1手ずつ受け取って動きと音にする(部屋の卓は table.js、ひとり用の卓は下の solo)。
{
  const HUB = (() => { try { return window.parent !== window && window.parent.Hiroba || null } catch { return null } })(), RM = HUB && HUB.enter(window);
  const $ = i => document.getElementById(i), load = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }, store = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)) } catch { } };
  const CPU = ['', 'モグ', 'ペロ', 'カリ', 'ポリ', 'ゴク'], copy = x => JSON.parse(JSON.stringify(x));
  let T = null, ME = 0, S = null, V = 0, gen = 0, lv = load('ghost-lv') ?? 0, fast = !!load('ghost-fast'), rec = load('ghost-rec') || { n: 0, w: 0 };
  // V = 画面の下になる side (観戦中は0)。mine = 自分の side (観戦中は-1)
  let mine = 0, sel = null, lay = null, swap = -1, memo = {}, busy = true, sent = false, els = {};
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, sleep = ms => new Promise(r => setTimeout(r, fast ? ms * .55 : ms)), anim = (e, k, ms, o = {}) => calm || !e ? Promise.resolve() : e.animate(k, { duration: fast ? ms * .6 : ms, easing: 'ease-in-out', ...o }).finished.catch(() => { });
  const nm = p => !T || p == null ? '' : p === ME ? 'きみ' : !T.seats[p].cpu && T.seats[p].name || CPU[p] || 'モグ', who = s => nm(S.F[s]), say = (t, warn) => { $('msg').textContent = t; $('msg').classList.toggle('warn', !!warn) };
  const el = (tag, cls, html = '') => { const d = document.createElement(tag); d.className = cls; d.innerHTML = html; return d }, view = p => V ? 35 - p : p, team = s => s === V ? 0 : 1, xy = p => [view(p) % 6, view(p) / 6 | 0];
  const kind = c => c.w == null ? '?' : c.w ? 'a' : 'k';

  /* ---- ひとり用の卓。部屋の卓と同じ形 ---- */
  function solo(first, from) {
    const G = from || Game.create(2, first), out = []; let go = null; const noise = () => lv ? .08 : .9;
    const push = m => { if (go) { const f = go; go = null; f(m) } else out.push(m) }, pack = (ev, x) => ({ S: Game.mask(copy(G), 0), ev, ...x });
    const step = (p, a) => { const ev = Game.act(G, p, a); if (ev) { store('ghost-save', G.phase === 'over' ? null : G); push(pack(ev, { p, a })) } };
    out.push(pack(from ? [] : [{ t: 'lay' }], { jump: !!from }));
    return {
      me: 0, seats: [{ cpu: false, name: '' }, { cpu: true, name: '' }], idle: () => !out.length, send(a) { step(0, a) },
      next() { if (out.length) return Promise.resolve(out.shift()); return new Promise(ok => { go = ok; if (G.phase !== 'over' && Game.waiting(G).includes(1)) sleep(G.phase === 'set' ? 500 : 650 + Math.random() * 500).then(() => go === ok && step(1, Game.think(G, 1, noise()))) }) }
    };
  }
  const RULE = {
    create: seats => Game.create(seats.length), open: () => [{ t: 'lay' }], waiting: Game.waiting, over: S => S.phase === 'over', limit: S => S.phase === 'set' ? 90000 : S.phase === 'play' ? 60000 : 0,
    apply: (S, p, a, o) => Game.act(S, p, a, S.F.concat(S.q).filter(x => T?.seats[x].cpu || o.live.includes(x))), cpu: (S, p) => Game.think(S, p, .2), mask: Game.mask, maskAct: () => null
  };

  /* ---- 描く ---- */
  const cells = Array.from({ length: 36 }, (_, i) => { const b = el('button', ''); b.onclick = () => tap(view(i)); $('cells').append(b); return b }), cell = p => cells[view(p)];
  $('bg').innerHTML = Art.board();
  function put(c) {
    let e = els[c.id]; if (c.p < 0) { e?.remove(); delete els[c.id]; return } if (!e) { e = els[c.id] = el('div', 'pc', '<div class="in"><div class="fl"></div></div>'); e.querySelector('.fl').style.animationDelay = -(c.id * .37 % 2.6) + 's'; $('pcs').append(e) }
    const [x, y] = xy(c.p); e.style.transform = `translate(${x * 100}%,${y * 100}%)`; e.style.zIndex = y + 1; draw(c);
  }
  function draw(c, mood = 'n') {
    const e = els[c.id]; if (!e) return; const w = S.phase === 'set' && c.s === mine && !S.ready[mine] && lay ? lay[c.id % 8] : c.w, k = w == null ? '?' : w ? 'a' : 'k', key = k + mood + team(c.s); if (e.dataset.k !== key) { e.dataset.k = key; e.querySelector('.fl').innerHTML = Art.svg(k, team(c.s), mood) }
    e.querySelector('.memo')?.remove(); const m = memo[c.id]; if (m && c.w == null) e.append(el('div', 'memo ' + m, m === 'a' ? '甘？' : '辛？'));
  }
  function tray(s) {
    const e = $('t' + team(s)), A = S.ate[s], sl = (k, n) => `<div class="sl ${k === 'k' && n === 3 ? 'near' : ''}"><div data-k="${k}">${[0, 1, 2, 3].map(i => Art.icon(k, i < n)).join('')}</div>${k === 'a' ? '甘い 4つで勝ち' : '辛い 4つで負け'}</div>`, on = S.phase === 'play' && S.turn === s;
    e.className = 'tray' + (on ? ' turn' : ''); e.innerHTML = `<div class="fc">${Art.svg('?', team(s), S.phase === 'over' && S.res.w >= 0 ? S.res.w === s ? 'g' : 'o' : 'n')}</div><div class="nm">${who(s)}<small>${on ? '動かす番' : S.phase === 'set' ? S.ready[s] ? 'ならべた！' : 'ならべ中…' : '食べた数'}</small></div>${sl('a', A.a)}${sl('k', A.k)}`;
  }
  function head() {
    const left = Game.LIMIT - S.ply; document.documentElement.style.setProperty('--dawn', Math.max(0, S.ply / Game.LIMIT - .4) / .6 * 60 + '%'); $('rd').innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${left > 20 ? '<path d="M15 3a9.500 9.500 0 1 0 6 13A8 8 0 0 1 15 3Z" fill="#ffe9a6"/>' : '<circle cx="12" cy="13" r="6" fill="#ffcf4a"/><path d="M12 1v3M3 5l2 2M21 5l-2 2M0 14h3M21 14h3" stroke="#ffcf4a" stroke-width="2.500" stroke-linecap="round"/>'}</svg>夜明けまで${left}手`;
  }
  function marks() {
    const M = sel != null && S.phase === 'play' ? Game.moves(S, mine).filter(m => m.id === sel) : [], sp = sel != null ? S.pcs[sel].p : S.phase === 'set' && swap >= 0 ? S.pcs[mine * 8 + swap].p : -1;
    cells.forEach((b, i) => {
      const p = view(i), c = Game.at(S, p), m = M.some(m => m.to === p); b.className = [p === sp ? 'sel' : '', m ? c ? 'can eat' : 'can' : '', S.last && S.phase === 'play' && p === S.last.from ? 'from' : '', S.last && S.phase === 'play' && p === S.last.to ? 'to' : ''].join(' ');
      const w = c && (S.phase === 'set' && c.s === mine && lay ? lay[c.id % 8] : c.w); b.setAttribute('aria-label', `${i / 6 + 1 | 0}段目 左から${i % 6 + 1}` + (c ? c.s === V ? ` ${mine < 0 ? who(c.s) : 'きみ'}の${w == null ? '' : w ? '甘い' : '辛い'}オバケ` : ` ${who(c.s)}の${w == null ? '' : w ? '甘い' : '辛い'}オバケ` : '') + (m ? c ? ' 食べる' : ' ここへ動く' : ''));
    });
    for (const id in els) els[id].classList.toggle('on', +id === sel || S.phase === 'set' && swap >= 0 && +id === mine * 8 + swap);
  }
  function all() { for (const id in els) if (S.pcs[id].p < 0) { els[id].remove(); delete els[id] } S.pcs.forEach(put); tray(0); tray(1); head(); marks() }
  function sync() { mine = Game.side(S, ME); V = mine === 1 ? 1 : 0 }

  /* ---- できごと ---- */
  const fx = (html, cls, css) => { const d = el('div', cls, html); d.style.cssText = css; $('fx').append(d); return d };
  function word(t, col, ms = 1100) { const d = fx(t, 'word', `color:${col}`); anim(d, [{ transform: 'scale(.2) rotate(-14deg)', opacity: 0 }, { transform: 'scale(1.18) rotate(-5deg)', opacity: 1, offset: .25 }, { transform: 'scale(1) rotate(-5deg)', offset: .4 }, { transform: 'scale(1) rotate(-5deg)', opacity: 1, offset: .85 }, { transform: 'scale(1.1) rotate(-5deg)', opacity: 0 }], ms); setTimeout(() => d.remove(), fast ? ms * .6 : ms) }
  function burst(p, html, n, size = 7) { if (calm) return; const [x, y] = xy(p); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + Math.random() * .6, r = 90 + Math.random() * 110, d = fx(html, '', `width:${size}%;left:${(x + .5) * 16.667 - size / 2}%;top:${(y + .4) * 16.667 - size / 2}%`); anim(d, [{ transform: 'scale(.2)', opacity: 1 }, { transform: `translate(${Math.cos(a) * r}%,${Math.sin(a) * r - 40}%) scale(1) rotate(${a * 50}deg)`, opacity: 1, offset: .6 }, { transform: `translate(${Math.cos(a) * r * 1.3}%,${Math.sin(a) * r}%) scale(.4) rotate(${a * 90}deg)`, opacity: 0 }], 850 + Math.random() * 300, { easing: 'ease-out' }).then(() => d.remove()) } }
  const at = p => { const [x, y] = xy(p); return `translate(${x * 100}%,${y * 100}%)` }, mix = (a, b, k, up = 0) => { const [x, y] = xy(a), [X, Y] = xy(b); return `translate(${(x + (X - x) * k) * 100}%,${(y + (Y - y) * k) * 100 - up}%)` };

  async function show(ev, N, g) {
    for (const e of ev) {
      if (g !== gen) return;
      if (e.t === 'lay') {
        S = N; sync(); if ($('end').open) $('end').close(); sel = null; swap = -1; memo = {}; sent = false; lay = mine >= 0 ? Game.shuffle() : null; $('fx').replaceChildren(); for (const id in els) els[id].remove(); els = {}; all(); $('acts').replaceChildren(); Snd.play('open');
        say(S.q.length ? `${S.match}戦目！ ${who(0)} と ${who(1)} の勝負` : 'オバケが台所にあつまってきた…'); await Promise.all(S.pcs.map((c, i) => anim(els[c.id].firstChild, [{ transform: 'translateY(60%) scale(.1)', opacity: 0 }, { transform: 'translateY(-22%) scale(1.12,.95)', opacity: 1, offset: .7 }, { transform: 'none' }], 480, { delay: i % 8 * 55, fill: 'backwards' }))); await sleep(S.q.length ? 700 : 200);
      }
      if (e.t === 'set') { S = N; if (e.s !== mine) Snd.play('set'); all() }
      if (e.t === 'guess') S = N;
      if (e.t === 'go') { S = N; sel = null; swap = -1; all(); $('acts').replaceChildren(); Snd.play('go'); word('スタート！', '#ffcf4a', 1200); say(`先に動かすのは${who(e.s)}`); await sleep(1250) }
      if (e.t === 'mv') await move(e, N, g);
      if (e.t === 'flee') await flee(e, N, g);
      if (e.t === 'over') { S = N; await ending(e, g) }
    }
  }
  async function move(e, N, g) {
    const O = S, c = O.pcs[e.id], pc = els[e.id], inn = pc?.firstChild; sel = null; memo[e.id] = memo[e.id]; S = { ...O, last: { from: e.from, to: e.to } }; marks(); const v = e.eat && O.pcs[e.eat.id], ve = v && els[v.id];
    if (!pc) { S = N; return all() } pc.style.zIndex = 20;
    if (!v) {
      Snd.play('hop'); anim(inn, [{ transform: 'scale(1.12,.86)' }, { transform: 'scale(.88,1.14)', offset: .4 }, { transform: 'scale(1.14,.86)', offset: .85 }, { transform: 'none' }], 380); await anim(pc, [{ transform: at(e.from) }, { transform: mix(e.from, e.to, .5, 26) }, { transform: at(e.to) }], 340); if (g !== gen) return; c.p = e.to; put(c); S = N; all(); await sleep(120); return;
    }
    // ぱくっ！ 近づいて、大口をあけて、食べて、味が分かる
    say(`${who(e.s)}が、${who(1 - e.s)}のオバケを…`); draw(v, 'x'); Snd.play('open'); draw(c, 'e'); await anim(pc, [{ transform: at(e.from) }, { transform: mix(e.from, e.to, -.18) }], 260, { fill: 'forwards' }); anim(ve?.firstChild, [{ transform: 'translateX(-4%)' }, { transform: 'translateX(4%)' }], 70, { iterations: 6, direction: 'alternate' }); await sleep(330); if (g !== gen) return;
    anim(inn, [{ transform: 'none' }, { transform: 'scale(1.75)', offset: .55 }, { transform: 'scale(1.5)' }], 230, { fill: 'forwards' }); anim(pc, [{ transform: mix(e.from, e.to, -.18) }, { transform: mix(e.from, e.to, .75) }], 200, { fill: 'forwards' }); anim(ve, [{ transform: at(e.to) + ' scale(1)' }, { transform: mix(e.to, e.from, .1) + ' scale(.05)' }], 230, { fill: 'forwards' }); await sleep(210); Snd.play('bite'); if (ve) ve.style.opacity = 0; word('ぱくっ！', '#fff', 620); draw(c, 'n');
    pc.getAnimations().forEach(a => a.cancel()); pc.style.transform = at(e.to); anim(inn, [0, 1, 2, 3].flatMap(() => [{ transform: 'scale(1.62,1.32)' }, { transform: 'scale(1.38,1.6)' }]), 800, { fill: 'forwards' }); say('もぐもぐ… 味は？'); Snd.play('drum'); await sleep(830); if (g !== gen) return;
    const good = e.eat.w; Snd.play(good ? 'sweet' : 'hot'); draw(c, good ? 'g' : 'f'); word(good ? 'あま〜い！' : 'から〜い！！', good ? '#ffb7d2' : '#ff7a3c', 1300); say(good ? `甘いオバケだった！ ${who(e.s)}の得` : `辛いオバケだった！ ${who(1 - e.s)}のわな`);
    if (good) burst(e.to, Art.heart, 9); else { const [x, y] = xy(e.to); if (!calm) for (let i = 0; i < 6; i++) { const d = fx(Art.flame, '', `width:13%;left:${(x + .5) * 16.667 - 6.5}%;top:${(y + .55) * 16.667 - 6.5}%`), dir = x > 2 ? -1 : 1; anim(d, [{ transform: 'scale(.2)', opacity: 1 }, { transform: `translate(${dir * (70 + i * 34)}%,${-20 + i % 3 * 22}%) scale(1.25) rotate(${i * 40}deg)`, opacity: 1, offset: .7 }, { transform: `translate(${dir * (100 + i * 42)}%,${-60 + i % 3 * 26}%) scale(.4)`, opacity: 0 }], 780, { delay: i * 70, fill: 'both' }).then(() => d.remove()) } anim($('board'), [{ transform: 'none' }, { transform: 'translate(-6px,3px)' }, { transform: 'translate(6px,-3px)' }, { transform: 'none' }], 130, { iterations: 4 }) }
    anim(inn, [{ transform: 'scale(1.5)' }, { transform: 'scale(1.7) translateY(-6%)', offset: .3 }, { transform: 'scale(1.5)' }], 420, { iterations: 2, fill: 'forwards' }); await sleep(950); if (g !== gen) return; inn.getAnimations().forEach(a => a.cancel()); anim(inn, [{ transform: 'scale(1.5)' }, { transform: 'none' }], 200);
    // しるしが皿へ飛ぶ
    const t = $('t' + team(e.s)).querySelector(`[data-k="${good ? 'a' : 'k'}"]`)?.children[O.ate[e.s][good ? 'a' : 'k']], b = $('board').getBoundingClientRect(), r = t?.getBoundingClientRect(); if (r && !calm) { const [x, y] = xy(e.to), d = fx(Art.icon(good ? 'a' : 'k'), '', `left:0;top:0`), w = b.width / 6; Snd.play('hop'); await anim(d, [{ transform: `translate(${(x + .3) * w}px,${(y + .2) * w}px) scale(2)` }, { transform: `translate(${r.left - b.left - 7}px,${r.top - b.top - 7}px) scale(1)` }], 420); d.remove() }
    if (g !== gen) return; c.p = e.to; v.p = -1; S = N; all(); draw(S.pcs[e.id]); await sleep(150);
  }
  async function flee(e, N, g) {
    const pc = els[e.id], c = S.pcs[e.id], [x] = xy(e.from), [, y] = xy(e.from), dx = x ? 1 : -1, dy = y ? 1 : -1; if (!pc) return; c.w = true; draw(c, 'g'); pc.style.zIndex = 20; say(`甘いオバケが、出口から逃げた！`); Snd.play('door'); word('にげろ〜！', '#ffcf4a', 1500); burst(e.from, Art.star, 10, 6);
    anim(pc.firstChild, [{ transform: 'none' }, { transform: 'scale(1.7) rotate(-8deg)', offset: .3 }, { transform: 'scale(1.5) rotate(10deg)', offset: .6 }, { transform: 'scale(.5) rotate(-14deg)' }], 1350, { fill: 'forwards' }); await anim(pc, [{ transform: at(e.from) }, { transform: `translate(${x * 100 - dx * 30}%,${y * 100 - dy * 30}%)`, offset: .3 }, { transform: `translate(${(x + dx * 1.5) * 100}%,${(y + dy * 2.3) * 100}%)`, opacity: 1, offset: .9 }, { transform: `translate(${(x + dx * 1.8) * 100}%,${(y + dy * 2.6) * 100}%)`, opacity: 0 }], 1400, { fill: 'forwards' });
  }
  async function ending(e, g) { // のこったオバケの正体を見せてから結果へ
    all(); $('acts').replaceChildren(); const w = e.w, foes = S.pcs.filter(c => c.p >= 0); await sleep(300); say('のこったオバケの正体は…'); Snd.play('drum'); await sleep(500); if (g !== gen) return;
    foes.forEach((c, i) => { draw(c, w < 0 ? 'n' : c.s === w ? 'g' : 'o'); if (c.s !== mine) anim(els[c.id]?.firstChild, [{ transform: 'rotateY(90deg)' }, { transform: 'scale(1.25)', offset: .6 }, { transform: 'none' }], 380, { delay: i * 50, fill: 'backwards' }) }); await sleep(2100);
  }

  /* ---- 操作 ---- */
  function send(a) { sent = true; sel = null; swap = -1; $('acts').replaceChildren(); T.send(a) }
  const btn = (html, cls, f) => { const b = el('button', 'btn ' + cls, html); b.onclick = () => { Snd.play('tap'); f() }; return b }, hint = t => $('acts').replaceChildren(el('p', '', t));
  function controls() {
    if (S.phase === 'over') return; const w = Game.waiting(S), me = w.includes(ME) && !sent;
    if (S.phase === 'set') {
      if (me && mine < 0) { say('どっちが勝つと思う？ よそうしてね'); return $('acts').replaceChildren(...[0, 1].map(s => btn(who(s), s ? '' : 'go', () => { send({ t: 'guess', s }); say(`${who(s)}の勝ちによそう！`) }))) }
      if (me) { say('2ひきタップで、場所を入れかえられるよ'); return $('acts').replaceChildren(btn('まぜる', '', () => { lay = Game.shuffle(); swap = -1; Snd.play('swap'); S.pcs.forEach(c => c.s === mine && (draw(c), anim(els[c.id].firstChild, [{ transform: 'rotateY(90deg)' }, { transform: 'none' }], 220))); marks() }), btn('これで決まり！', 'go m', () => { S.pcs.forEach(c => { if (c.s === mine) c.w = lay[c.id % 8] }); say('相手を待っているよ…'); send({ t: 'set', w: lay }) })) }
      say(`${w.map(nm).join('と')}を待っているよ…`); return hint(mine < 0 ? 'きみは観戦。負けた人と交代で遊べるよ' : '甘いか辛いかは、相手には見えていないよ');
    }
    const foeOut = mine >= 0 && S.pcs.some(c => c.s !== mine && Game.EXIT[1 - mine].includes(c.p)), run = mine >= 0 && S.pcs.find(c => c.s === mine && c.w && Game.EXIT[mine].includes(c.p));
    if (me) {
      if (!busy) Snd.play(foeOut && !run ? 'warn' : 'mine'); busy = true; if (run) { say('出口についている！ 今なら逃げられるよ'); const b = btn('出口から逃げる！ (勝ち)', 'go flee', () => send({ t: 'flee', id: run.id })); return $('acts').replaceChildren(b) }
      foeOut ? say('大変！ 出口に相手のオバケがいる。甘いオバケなら、次で逃げられて負けるよ', true) : say('きみの番。オバケをタップして、動かす先をえらんでね');
      return hint(S.ply < 6 ? '相手のオバケをタップで「甘？」「辛？」のメモができるよ' : S.ate[mine].k === 3 ? 'あと1ぴき辛いのを食べたら負け。気をつけて！' : S.ate[1 - mine].k === 3 ? '相手は、あと1ぴき辛いのを食べたら負けだよ' : '');
    }
    busy = false; say(run ? '出口についた！ 食べられなければ、次で逃げられるよ' : `${who(S.turn)}が考え中…`); hint(mine < 0 ? `観戦中。きみのよそうは「${S.guess[ME] != null ? who(S.guess[ME]) : 'なし'}」` : '');
  }
  function tap(p) {
    if (!S || !T || S.phase === 'over' || mine < 0) return; const c = Game.at(S, p);
    if (S.phase === 'set') {
      if (sent || S.ready[mine] || !lay || c?.s !== mine) return; const i = c.id % 8; if (swap < 0 || swap === i) { swap = swap === i ? -1 : i; Snd.play('pick'); return marks() }
      const a = S.pcs[mine * 8 + swap], ka = lay[swap]; Snd.play('swap'); lay[swap] = lay[i]; lay[i] = ka; const pa = a.p, pc = c.p; draw(a); draw(c); anim(els[a.id], [{ transform: at(pc) }, { transform: at(pa) }], 260); anim(els[c.id], [{ transform: at(pa) }, { transform: at(pc) }], 260); swap = -1; return marks();
    }
    const my = S.turn === mine && !sent && busy;
    if (my && sel != null && Game.moves(S, mine).some(m => m.id === sel && m.to === p)) { const id = sel; return send({ t: 'mv', id, to: p }) }
    if (c && c.s !== mine) { memo[c.id] = memo[c.id] === 'a' ? 'k' : memo[c.id] === 'k' ? '' : 'a'; Snd.play('tap'); return draw(c) }
    if (!my) return; if (c) { sel = sel === c.id ? null : c.id; Snd.play('pick'); if (sel != null) say(c.w ? '甘いオバケ。食べられないように出口をめざそう' : '辛いオバケ。わざと食べさせるのが仕事だよ') } else sel = null; marks();
  }

  /* ---- 進行 ---- */
  async function run(table) {
    T = table; ME = T.me; S = null; sel = null; sent = false; busy = false; lay = null; const g = ++gen; $('title').hidden = true; $('game').hidden = false; $('acts').replaceChildren(); $('fx').replaceChildren(); for (const id in els) els[id].remove(); els = {}; scrollTo(0, 0); let help = !load('ghost-seen'); if (help) { store('ghost-seen', 1); guide() }
    for (; ;) {
      const m = await T.next(); if (g !== gen) return; const own = m.ev.length && m.ev.every(e => e.t === 'set' && e.s !== mine || e.t === 'guess' && m.p !== ME);
      if (m.jump || !S) { S = m.S; sync(); sent = false; sel = null; swap = -1; if (S.phase === 'set' && mine >= 0 && !S.ready[mine]) lay ||= Game.shuffle(); if ($('end').open) $('end').close(); if (m.jump) all(); else await show(m.ev, m.S, g) } else await show(m.ev, m.S, g); if (g !== gen) return;
      if (S.phase === 'over') { finish(m.jump); continue } if (!own) sent = false; if (own && !sent && S.phase === 'set' && Game.waiting(S).includes(ME)) continue; if (T.idle()) controls();
    }
  }
  const WHY = { sweet: ['甘いオバケを4ひき食べた！', 'に、甘いオバケを4ひき食べられてしまった'], hot: ['相手に辛いオバケを4ひき食べさせた！', 'の辛いオバケを、4ひき食べてしまった'], flee: ['甘いオバケが、出口から逃げきった！', 'の甘いオバケに、出口から逃げられた'] };
  function finish(quiet) {
    const { w, why } = S.res, win = w >= 0 && w === mine, online = !!RM, many = S.q.length > 0; if (!quiet) { if (mine >= 0) { rec.n++; if (win) rec.w++; store('ghost-rec', rec) } Snd.play(win || mine < 0 && w >= 0 ? 'win' : 'lose') } tray(0); tray(1); say(w < 0 ? '引き分け' : `${who(w)}の勝ち！`);
    const x = S.ate, t = why === 'dawn' ? `夜が明けた！ ${w < 0 ? '食べた数もおなじだった' : x[0].a !== x[1].a ? `甘いオバケを多く食べた${who(w)}の勝ち` : `甘いのは同じ数。辛いのを食べた数が少ない${who(w)}の勝ち`}` : win || mine < 0 ? (mine < 0 ? who(w) + '：' : '') + WHY[why][0] : who(w) + WHY[why][1];
    let next = ''; if (many) { const out = S.F[w < 0 ? 0 : 1 - w]; next = `<p>${nm(out)}は、待っている${nm(S.q[0])}と交代するよ</p>` }
    const g0 = S.guess[ME], list = online ? `<ol id="rank">${S.wins.map((n, p) => p).sort((a, b) => S.wins[b] - S.wins[a]).map(p => `<li><span>${nm(p)}</span><span>${S.wins[p]}勝${many ? `<small>よそう当たり ${S.hit[p]}回</small>` : ''}</span></li>`).join('')}</ol>` : `<p>これまで ${rec.n}回中 ${rec.w}回 勝ち</p>`;
    $('end').innerHTML = `<h2>${w < 0 ? '引き分け' : win ? 'きみの勝ち！' : who(w) + 'の勝ち'}</h2><div class="hero">${Art.svg(why === 'hot' ? 'k' : 'a', w < 0 ? 0 : team(w), w < 0 ? 'n' : win || mine < 0 ? 'g' : 'o')}</div><p>${t}</p>${g0 != null && w >= 0 ? `<p>${g0 === w ? 'きみのよそう、当たり！' : 'きみのよそうは、はずれ'}</p>` : ''}${list}${next}${online && ME !== 0 ? `<p>次は${nm(0)}がえらぶよ</p>` : ''}<div class="row">${online && ME !== 0 ? '' : `<button class="btn go" id="again">${many ? '次の勝負' : 'もう1回'}</button>`}<button class="btn" id="look">盤を見る</button><button class="btn" id="home">${!online ? 'タイトルへ' : RM.host ? 'ほかのゲーム' : '部屋にもどる'}</button></div>`;
    const again = () => { $('end').close(); if (online) { $('acts').replaceChildren(); T.send({ t: 'next' }) } else run(solo(1 - S.first)) }; if ($('again')) $('again').onclick = again; $('home').onclick = () => { if (online) return RM.exit(); $('end').close(); title() };
    $('look').onclick = () => { $('end').close(); $('acts').replaceChildren(btn('結果にもどる', 'go', () => $('end').showModal())) }; if (!$('end').open) $('end').showModal();
  }
  function title() {
    gen++; T = null; document.documentElement.style.setProperty('--dawn', '0%'); $('game').hidden = true; $('title').hidden = false; $('cont').hidden = !load('ghost-save'); $('rec').textContent = rec.n ? `これまで ${rec.n}回中 ${rec.w}回 勝ち` : ''; document.querySelectorAll('[data-lv]').forEach(b => { const o = +b.dataset.lv === lv; b.classList.toggle('on', o); b.setAttribute('aria-pressed', o) });
  }

  /* ---- 題名の絵と説明 ---- */
  const G = (k, t, m, x, y, s, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${Art.ghost(k, t, m)}</g>`;
  $('poster').innerHTML = `<rect x="14" y="4" width="372" height="196" rx="18" fill="#0f2730" ${Art.st(4)}/><path d="M34 22H366V120H34Z" fill="#24407a" ${Art.st(4)}/><circle cx="200" cy="66" r="36" fill="#ffe9a6"/><circle cx="188" cy="58" r="6" fill="#f3d688"/><circle cx="212" cy="78" r="8" fill="#f3d688"/><path d="M144 22V120M256 22V120" ${Art.st(6)}/><g fill="#fff"><circle cx="70" cy="50" r="2.500"/><circle cx="110" cy="88" r="2"/><circle cx="300" cy="44" r="2.500"/><circle cx="338" cy="90" r="2"/></g>${G('?', 1, 'x', 22, 76, .92, -6)}${G('?', 1, 'n', 288, 70, .92, 6)}<path d="M-4 186H404V246H-4Z" fill="#6b3f2a" ${Art.st(4)}/><path d="M-4 186H404V204H-4Z" fill="#a86a3c" ${Art.st(4)}/>${G('a', 0, 'g', 88, 92, 1.16, -5)}${G('k', 0, 'n', 198, 92, 1.16, 5)}`;
  const rule = (p, b, t) => `<div class="rule"><div class="pic">${p}</div><div><b>${b}</b><span>${t}</span></div></div>`, mini = (x0, body) => `<svg class="wide" viewBox="0 0 200 200" aria-hidden="true">${[0, 1, 2, 3].map(i => `<rect x="${i % 2 * 100}" y="${(i >> 1) * 100}" width="100" height="100" fill="${i % 3 ? '#bfdccb' : '#fdf1d8'}" ${Art.st(3)}/>`).join('')}${body}</svg>`;
  const pl = (k, n) => `<div>${`<div style="display:flex">${Art.icon(k)}${Art.icon(k)}</div>`.repeat(2)}</div>`;
  $('help').innerHTML = `<h2>あそびかた</h2>` +
    rule(Art.svg('a', 0) + Art.svg('k', 0), '正体が見えるのは自分だけ', '甘いオバケと辛いオバケが4ひきずつ。相手からは、どれも同じ「？」に見えている。') +
    rule(mini(0, G('a', 0, 'n', 8, 104, .8) + `<path d="M50 88V48M36 62 50 46 64 62M112 150H150M136 136 152 150 136 164" fill="none" stroke="#f0a81c" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>`), 'かわりばんこに、1マス動かす', 'たてか横に1マス。相手のオバケがいるマスに入ると、ぱくっと食べる。食べると味が分かる。') +
    `<h3>勝ちかたは3つ</h3>` + rule(pl('a'), '甘いのを4ひき食べる', '相手の甘いオバケをぜんぶ見つけて食べる。') + rule(mini(0, `<rect width="100" height="100" fill="#ffcf4a" ${Art.st(3)}/><path d="M14 98V46Q14 12 50 12T86 46V98Z" fill="#1c2b5e" ${Art.st(5)}/><text x="50" y="80" class="q" font-size="28">出口</text>` + G('a', 0, 'g', 106, 6, .76) + `<path d="M150 150Q100 186 56 122M52 148 54 118 82 132" fill="none" stroke="#f0a81c" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>`), '甘いのを出口から逃がす', '奥の角2つが出口。甘いオバケがそこに着いて、次の自分の番まで食べられなければ逃げられる。辛いオバケは逃げられない。') + rule(pl('k'), '辛いのを4ひき食べさせる', '相手がきみの辛いオバケを4ひき食べたら、相手の負け。') +
    `<h3>だましかた</h3>` + rule(Art.svg('k', 0, 'g'), '辛いオバケで出口へ走る', '甘いふりをすると、相手はあわてて食べに来る。逆に、甘いオバケを平気な顔で相手の前に置くのも手。') +
    `<p>${Game.LIMIT}手で夜が明けて終わり。甘いのを多く食べた方の勝ち。同じなら、辛いのを食べた数が少ない方の勝ち。それも同じなら引き分け。</p><p>友だちの部屋に3人以上いるときは、2人が勝負して、ほかの人は勝つ方をよそうしながら観戦。負けた人が次の人と交代するよ。</p><div class="row"><button class="btn go" id="close">わかった</button></div>`;
  const guide = () => { if (!$('help').open) $('help').showModal(); $('help').scrollTop = 0 };
  $('close').onclick = () => $('help').close(); $('how0').onclick = $('how1').onclick = guide;
  document.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => { lv = +b.dataset.lv; store('ghost-lv', lv); Snd.unlock(); Snd.play('tap'); title() });
  $('go').onclick = () => { Snd.unlock(); run(solo()) }; $('cont').onclick = () => { Snd.unlock(); const x = load('ghost-save'); if (x) run(solo(0, x)) };
  const lab = () => { $('snd').textContent = Snd.on ? '音あり' : '音なし'; $('snd').setAttribute('aria-pressed', Snd.on); $('spd').textContent = fast ? 'はやい' : 'ふつう'; $('spd').setAttribute('aria-label', '進む速さ: ' + $('spd').textContent) };
  $('snd').onclick = () => { Snd.toggle(); lab() }; $('spd').onclick = () => { fast = !fast; store('ghost-fast', fast); lab() }; lab();
  document.addEventListener('pointerup', () => Snd.unlock(), true); // 部屋から来たときは、さいしょのタップで音を出す
  if (RM) run(HUB.table(RM, RULE)); else title();
}
