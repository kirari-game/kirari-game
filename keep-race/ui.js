// 画面。ひとり用も友だちの部屋も、「卓」T から1手ずつ受け取って動きと音にする(部屋の卓は table.js、ひとり用の卓は下の solo)。
{
  const HUB = (() => { try { return window.parent !== window && window.parent.Hiroba || null } catch { return null } })(), RM = HUB && HUB.enter(window);
  const $ = i => document.getElementById(i), load = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }, store = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)) } catch { } };
  let T = null, ME = 0, S = null, gen = 0, lv = load('keeprace-lv') ?? 0, num = load('keeprace-n') || 4, fast = !!load('keeprace-fast'), rec = load('keeprace-rec') || { n: 0, w: 0 }, mode = null, busy = true;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, NA = Game.N, R5 = [0, 1, 2, 3, 4], AN = a => Game.ANI[a].n, copy = x => JSON.parse(JSON.stringify(x));
  const sleep = ms => new Promise(r => setTimeout(r, fast ? ms * .5 : ms)), say = t => { $('msg').textContent = t }, el = (tag, cls, html = '') => { const d = document.createElement(tag); d.className = cls; d.innerHTML = html; return d };
  const nm = p => p === ME ? 'きみ' : !T.seats[p].cpu && T.seats[p].name || Art.NAME[p], sg = n => n > 0 ? '+' + n : n < 0 ? '−' + -n : '0';

  /* ---- ひとり用の卓。部屋の卓と同じ形 ---- */
  function solo(n, from) {
    const G = from || Game.create(n); let first = true, go = null;
    const step = (p, a) => { const ev = Game.act(G, p, a); if (ev) store('keeprace-save', G.phase === 'over' ? null : G); return ev && { S: Game.mask(copy(G), 0), ev: copy(ev).map(e => Game.maskEv(e, 0)), p, a } };
    return {
      me: 0, seats: G.P.map((_, i) => ({ cpu: i > 0, name: '' })), idle: () => true, send(a) { const m = step(0, a); if (m && go) { const f = go; go = null; f(m) } },
      next() { if (first) { first = false; return Promise.resolve({ S: Game.mask(copy(G), 0), ev: from ? [] : [{ t: 'open' }], jump: !!from }) } return G.phase === 'over' || G.turn === 0 ? new Promise(ok => go = ok) : sleep(420).then(() => step(G.turn, Game.think(Game.mask(copy(G), G.turn), G.turn, !lv))) }
    };
  }
  const RULE = {
    create: seats => Game.create(seats.length), open: () => [{ t: 'open' }], waiting: Game.waiting, over: S => S.phase === 'over', limit: () => 45000, apply: (S, p, a) => Game.act(S, p, a),
    cpu: (S, p) => Game.think(Game.mask(copy(S), p), p, false), fallback: { t: 'run' }, mask: Game.mask, maskEv: Game.maskEv
  };

  /* ---- 盤の動物 ---- */
  const pose = R5.map(() => ({ x: 0, y: 0, s: 1, f: 1, r: 0, sx: 1, sy: 1 })), G5 = [];
  $('bg').innerHTML = Art.course();
  for (const a of R5) { const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.innerHTML = `<g class="br" style="animation-delay:${-a * .37}s">${Art.ani(a)}</g>`; G5.push(g) }
  const face = (a, m) => { G5[a].firstChild.innerHTML = Art.ani(a, m) }, put = a => { const p = pose[a]; G5[a].setAttribute('transform', `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) rotate(${p.r}) scale(${p.s * p.f * p.sx} ${p.s * p.sy})`) };
  const spotOf = (c, i) => { const t = Art.pt(c); return { x: t.x + (i % 2 ? 4 : -4) * t.f, y: t.y - i * Art.STEP * t.s, s: t.s, f: t.f, r: 0, sx: 1, sy: 1 } };
  function depth(sq, lift = []) { // 奥の列 → 手前の列。重なりは上から描き、下の動物の顔をかくさない
    const o = []; for (let c = Game.LAST + 1; c > 0; c--) for (let i = sq[c].length - 1; i >= 0; i--) if (!lift.includes(sq[c][i])) o.push(sq[c][i]); [...o, ...lift.slice().reverse()].forEach(a => $('an').append(G5[a]));
  }
  let lead = -1; function crown() { const a = Game.order(S.sq)[0]; let g = $('crn'); if (!g) { $('fx').insertAdjacentHTML('beforeend', `<g id="crn">${Art.crown}</g>`); g = $('crn') } const p = pose[a]; g.setAttribute('transform', `translate(${p.x + [22, 17, 17, 22, 20][a] * p.f * p.s} ${p.y - [33, 45, 40, 42, 33][a] * p.s}) scale(.8)`); g.style.display = ''; if (a !== lead && lead >= 0 && !calm) g.firstElementChild.animate([{ transform: 'scale(2.2)' }, { transform: 'none' }], 350); lead = a }
  function board() { S.sq.forEach((l, c) => l.forEach((a, i) => { Object.assign(pose[a], spotOf(c, i)); put(a) })); depth(S.sq); crown(); traps(); const hot = Game.order(S.sq).some(a => S.sq.findIndex(l => l.includes(a)) >= 12); $('stage').classList.toggle('hot', hot); Bgm.heat(hot ? .55 : 0) }
  const traps = () => { $('tr').innerHTML = S.P.map((p, i) => p.trap ? `<g transform="translate(${Art.pt(p.trap.c).x} ${Art.pt(p.trap.c).y - 2}) scale(${Art.pt(p.trap.c).s})">${Art.trap(p.trap.d, i)}</g>` : '').join('') };
  // f(0〜1) を毎コマ呼ぶ。画面が隠れていてもゲームは先へ進む
  const tween = (ms, f) => new Promise(ok => { ms = calm ? 1 : fast ? ms * .55 : ms; let t0 = 0, end = false; const fin = () => { if (end) return; end = true; clearTimeout(g); f(1); ok() }, g = setTimeout(fin, ms + 700), go = t => { if (end) return; t0 ||= t; const k = (t - t0) / ms; if (k >= 1) return fin(); f(k); requestAnimationFrame(go) }; requestAnimationFrame(go) });
  const io = t => t * t * (3 - 2 * t);
  function dust(x, y, s = 1, col = '#fff3d6', n = 6) { if (calm) return; for (let i = 0; i < n; i++) { const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.setAttribute('r', 3 + Math.random() * 3); c.setAttribute('fill', col); c.setAttribute('cx', x); c.setAttribute('cy', y); $('fx').append(c); c.animate([{ transform: 'none', opacity: .95 }, { transform: `translate(${(Math.random() - .5) * 46 * s}px,${-Math.random() * 18 * s}px)`, opacity: 0 }], { duration: 420 + Math.random() * 200 }).onfinish = () => c.remove() } }
  // unit(下から順)が from マス → to マスへ、下に base 頭いる所へとぶ。とんでいる間は後ろの動物ほど少しおくれてゆれる
  async function hop(unit, to, base, k, big) {
    const A = unit.map(a => ({ ...pose[a] })), B = unit.map((_, i) => spotOf(to, base + i)), up = Math.abs(B[0].y - A[0].y) > 60 ? 44 : 22 + (big ? 12 : 0), curve = A[0].f !== B[0].f; Snd.play('hop', k); dust(A[0].x, A[0].y, .6);
    await tween(curve ? 360 : big ? 330 : 235, t => unit.forEach((a, i) => { const u = Math.max(0, Math.min(1, t * (1 + i * .06) - i * .06 * (1 - t))), e = io(u), p = pose[a], h = Math.sin(Math.PI * u); p.x = A[i].x + (B[i].x - A[i].x) * e + (curve ? h * 26 : 0); p.y = A[i].y + (B[i].y - A[i].y) * e - h * (up + i * 3); p.s = A[i].s + (B[i].s - A[i].s) * e; p.f = u > .5 ? B[i].f : A[i].f; p.r = p.f * (u < .5 ? -12 : 10) * h; p.sy = 1 + h * .08; p.sx = 1 - h * .05; put(a) }));
    unit.forEach((a, i) => { Object.assign(pose[a], B[i]); put(a) }); dust(B[0].x, B[0].y, .8);
  }
  const squash = (as, k = .2) => tween(190, t => as.forEach(a => { const h = Math.sin(Math.PI * t) * k; pose[a].sy = 1 - h; pose[a].sx = 1 + h * .7; put(a) }));
  const spot = (t, col = '#fff') => { const s = $('spot'); s.textContent = t; s.style.color = col; if (t && !calm) s.animate([{ transform: 'translate(-50%,-50%) scale(.3)' }, { transform: 'translate(-50%,-50%) scale(1.15)', offset: .7 }, { transform: 'translate(-50%,-50%)' }], 220) };

  /* ---- 下のようす ---- */
  const tk = (a, t) => `<i class="tk" style="background:${Art.COL[a]};font-style:normal">${t}</i>`, mini = a => `<div class="fs">${Game.ANI[a].d.map(v => `<i style="background:${Art.DARK[a]};font-style:normal">${v || 'z'}</i>`).join('')}</div>`;
  function people(mood = {}) {
    $('ppl').className = S.P.length > 4 ? 'six' : ''; $('ppl').innerHTML = S.P.map((_, k) => { const p = (ME + k) % S.P.length, x = S.P[p], f = S.fin.filter(f => f.p === p).length; return `<div class="p ${S.turn === p && S.phase === 'play' ? 'turn' : ''} ${x.tk.length + (f ? 1 : 0) > 3 ? 'many' : ''}" id="p${p}" aria-label="${nm(p)} コイン${x.coins}枚">${Art.chick(p, mood[p] || 'n')}<div class="c">${Art.coin}${x.coins}</div><div class="t">${x.tk.map(t => tk(t.a, t.v)).join('')}${f ? `<i class="tk f" style="font-style:normal">予${f}</i>` : ''}${!x.tk.length && !f ? nm(p) : ''}</div></div>` }).join('');
  }
  function cards(sp = -1, hide = -1) {
    const o = Game.order(S.sq), my = !busy && T && S.phase === 'play' && S.turn === ME && T.idle(), fin = mode?.k === 'fin', no = fin ? Game.used(S, ME) : []; $('cards').className = my && !mode ? 'can' : '';
    $('cards').replaceChildren(...R5.map(a => {
      const v = Game.value(S, a), r = o.indexOf(a), ran = S.ran[a] != null && a !== hide, b = el('button', `a${sp === a ? ' sp' : ''}${mode && mode.a === a ? ' sel' : ''}${fin && no.includes(a) ? ' dim' : ''}`, `<span class="rk r${r + 1}">${r + 1}位</span>${Art.head(a, S.ran[a] === 0 && ran ? 's' : 'n')}<b>${AN(a)}</b>${ran || a === hide ? '<div class="sl"></div>' : mini(a)}<span class="st ${fin || v ? '' : 'x'}" style="background:${Art.COL[a]}">${fin ? no.includes(a) ? '予想ずみ' : 'えらぶ' : v ? `予想 ${v}枚` : '売切れ'}</span>`);
      if (ran) b.querySelector('.sl').append(Dice3D.still(Art.die(S.ran[a]), 'kr' + a)); b.id = 'a' + a; b.setAttribute('aria-label', `${AN(a)} いま${r + 1}位。${ran ? `サイコロは${S.ran[a]}` : 'まだ走っていない'}。${v ? `当たると${v}枚` : '予想ふだは売切れ'}`);
      b.disabled = !my || (fin ? no.includes(a) : !v || mode?.k === 'trap'); b.onclick = () => { Snd.play('tap'); if (mode?.k === 'fin') mode.a = a; else mode = { k: 'take', a }; ui() }; return b;
    }));
  }
  function all(mood) { $('rd').textContent = `ラウンド${S.leg}`; people(mood); cards() }

  /* ---- 飛ぶふだとコイン ---- */
  const box = e => e?.getBoundingClientRect(), mid = r => [r.left + r.width / 2, r.top + r.height / 2];
  function fly(html, a, b, w, { ms = 420, spin = 0, delay = 0, k = 1 } = {}) {
    if (calm || !a || !b) return Promise.resolve(); const d = el('div', 'fly', html), t = fast ? ms * .6 : ms, dl = fast ? delay * .6 : delay; if (w) d.style.width = w + 'px'; d.style.opacity = 0; document.body.append(d); const W = d.offsetWidth, H = d.offsetHeight, [x, y] = mid(a), [X, Y] = mid(b), at = (x, y, s, r) => `translate(${x - W / 2}px,${y - H / 2}px) rotate(${r}deg) scale(${s})`;
    d.animate([{ transform: at(x, y, 1, 0), opacity: 1 }, { transform: at((x + X) / 2, Math.min(y, Y) - 20, 1.25, spin / 2), opacity: 1 }, { transform: at(X, Y, k, spin), opacity: 1 }], { duration: t, delay: dl, easing: 'cubic-bezier(.35,.1,.4,1)' }); return new Promise(ok => setTimeout(() => { d.remove(); ok() }, dl + t));
  }
  const cell = c => { const m = $('board').getScreenCTM(), p = Art.pt(c), q = new DOMPoint(p.x, p.y).matrixTransform(m); return { left: q.x, top: q.y, width: 0, height: 0 } };
  const pay = async (p, n) => { Snd.play('coin', n); await fly(Art.coin, box($('stage')), box($('p' + p)), 22, { spin: 360, ms: 380 }) };

  /* ---- できごと ---- */
  async function show(ev, N, g) {
    for (const e of ev) {
      if (g !== gen) return;
      if (e.t === 'open') {
        S = N; board(); all(); $('crn').style.display = 'none'; say('さあ、レースのはじまり！'); Snd.play('start'); spot('よーい…'); const from = R5.map(a => ({ ...pose[a] })); R5.forEach(a => { pose[a].x -= 150; put(a); G5[a].classList.add('runs') });
        await tween(900, t => R5.forEach(a => { const u = Math.max(0, Math.min(1, t * 1.4 - a * .1)); pose[a].x = from[a].x - 150 * (1 - io(u)); pose[a].y = from[a].y - Math.abs(Math.sin(u * 12)) * 7 * (1 - u); put(a) })); R5.forEach(a => G5[a].classList.remove('runs')); board(); spot('スタート！', '#ffd23b'); await sleep(700); spot('');
        const b = S.P.filter(p => p.coins > Game.COINS).length; if (b) { say(`${nm(S.turn)}から。番が後ろの人は、はじめのコインが多いよ`); await sleep(1500) }
      }
      if (e.t === 'take') { const a = box($('a' + e.a)?.querySelector('.st')); Snd.play('paper'); say(`${nm(e.p)}は「${AN(e.a)}が1位」と予想(当たれば${e.v}枚)`); await fly(tk(e.a, e.v), a, box($('p' + e.p)?.querySelector('.t')), 0, { spin: -360, k: 1 }); if (g !== gen) return; S = N; all(); await sleep(e.p === ME ? 150 : 650) }
      if (e.t === 'fin') { Snd.play('paper'); say(`${nm(e.p)}は、レースの${e.w > 0 ? '優勝' : 'ビリ'}を予想した${e.a < 0 ? '(だれかはヒミツ)' : `：${AN(e.a)}`}`); await fly(`<i class="tk f" style="font-style:normal">${e.w > 0 ? '優勝' : 'ビリ'}？</i>`, box($('p' + e.p)?.querySelector('.ck')), box($('p' + e.p)?.querySelector('.t')), 0, { ms: 520 }); if (g !== gen) return; S = N; all(); await sleep(e.p === ME ? 300 : 800) }
      if (e.t === 'trap') {
        say(`${nm(e.p)}が ${e.c}番のマスに${e.d > 0 ? 'トランポリン' : 'どろんこ'}を置いた`); Snd.play('put'); const t = Art.pt(e.c); await fly(`<svg viewBox="-24 -24 48 36" width="46">${Art.trap(e.d, e.p)}</svg>`, box($('p' + e.p)), cell(e.c), 46); if (g !== gen) return; S = N; traps(); dust(t.x, t.y); all(); await sleep(e.p === ME ? 200 : 700);
      }
      if (e.t === 'run') await race(e, N, g, ev.some(x => x.t === 'leg'));
      if (e.t === 'leg') await legEnd(e, N, g); if (e.t === 'final') await finals(e, N, g);
    }
  }
  async function race(e, N, g, last) {
    const { a, v, unit } = e, P = S.P[e.p]; P.coins++; people(); say(`${nm(e.p)}がサイコロをふる(+1枚)。走るのは…？`); Snd.play('coin'); fly(Art.coin, box($('msg')), box($('p' + e.p)?.querySelector('.c')), 20, { spin: 360 });
    if (e.rest.length > 1) { const n = 6 + e.rest.length, r = e.rest, at = r.indexOf(a); for (let i = n; i >= 0; i--) { cards(r[((at - i) % r.length + r.length) % r.length]); Snd.play('tick', n - i); await sleep(55 + (n - i) ** 2 * 1.6); if (g !== gen) return } } // だれが走るかのルーレット
    cards(a); Snd.play('pick'); say(`走るのは ${AN(a)}！`); G5[a].classList.add('runs'); squash([a], .25); await sleep(320); if (g !== gen) return; cards(a, a);
    const st = box($('stage')), h = st.height; await Dice3D.throw({ dice: [{ v: Art.die(v), faces: Art.faces(a), to: $('a' + a).querySelector('.sl') }], area: { x: st.left + st.width * .16, y: st.top + h * .46, w: st.width * .68, h: h * .36 }, style: 'kr' + a, size: Math.min(62, h * .19), speed: fast ? 1.8 : 1.15, rest: 380 }); if (g !== gen) return;
    S.ran[a] = v; const own = S.sq[e.from], i0 = own.indexOf(a), grp = v ? own.slice(i0) : [a]; cards(a);
    if (!v) { G5[a].classList.remove('runs'); face(a, 's'); Snd.play('nap'); spot('おひるね…', '#d9c8ff'); say(`${AN(a)}は、おひるね。走らないよ`); await sleep(1100); spot('') }
    else {
      const car = grp.length - 1; spot(v === 4 ? '猛ダッシュ！' : `${v}マス！`, v > 3 ? '#ffd23b' : '#fff'); say(car ? `${AN(a)}が${v}マス走る。上の${car}頭もいっしょ！` : `${AN(a)}が${v}マス走る！`); $('crn').style.display = 'none'; grp.forEach(x => G5[x].classList.add('runs'));
      own.splice(i0); depth(S.sq, grp); for (let c = e.from + 1; c <= e.mid; c++) { await hop(grp, c, S.sq[c].length, c - e.from, v === 4 && !fast); if (g !== gen) return; if (S.sq[c].length && c < e.mid) squash(S.sq[c], .12) } spot('');
      const below = S.sq[e.mid].slice(); grp.forEach(x => G5[x].classList.remove('runs')); if (below.length && e.mid === e.to) { Snd.play('stack'); await squash([...below, ...grp], .22); say(`${AN(a)}が、${AN(below[below.length - 1])}の上に乗った！`); await sleep(420) } else await squash(grp, .14);
      if (e.hit) {
        const { p, d } = e.hit; if (g !== gen) return; Snd.play(d > 0 ? 'boing' : 'splat'); say(d > 0 ? `トランポリンで もう1マス！ 置いた${nm(p)}に +1枚` : `どろんこで 1マスもどる！ 置いた${nm(p)}に +1枚`); spot(d > 0 ? 'びよーん！' : 'べちゃ！', d > 0 ? '#9fe3f3' : '#e9b27a'); const t = Art.pt(e.mid); dust(t.x, t.y, 1.3, d > 0 ? '#bff2ff' : '#6b3f1d', 12); const there = S.sq[e.to];
        if (d > 0) await hop(grp, e.to, there.length, 5, true); else { if (there.length) { const A = there.map(x => pose[x].y); depth(S.sq, []); const lift = tween(330, u => there.forEach((x, i) => { pose[x].y = A[i] - Art.STEP * grp.length * Art.pt(e.to).s * io(u); put(x) })); await Promise.all([lift, slide(grp, e.to)]) } else await slide(grp, e.to) }
        if (g !== gen) return; S.P[p].coins++; people(); pay(p, 2); if (there.length) { Snd.play('stack'); await sleep(200) } await sleep(650); spot('');
      }
      if (d0(e)) S.sq[e.to].unshift(...grp); else S.sq[e.to].push(...grp);
    }
    if (g !== gen) return; const goal = e.to > Game.LAST; if (!last) { S = N; all() } else cards(); grp.forEach(x => G5[x].classList.remove('runs')); board();
    if (goal) { const w = Game.order(S.sq)[0]; face(w, 'g'); spot('ゴール！！', '#ffd23b'); Snd.play('goal'); Bgm.duck(1500); say(S.sq[Game.LAST + 1].length > 1 ? `ゴール！ 一番上に乗っている${AN(w)}が優勝だ！` : `ゴール！ ${AN(w)}が優勝だ！`); confetti(); await tween(1700, t => { pose[w].y = spotOf(17, S.sq[17].indexOf(w)).y - Math.abs(Math.sin(t * 13)) * 16; put(w) }); spot('') }
    else await sleep(v ? 250 : 100); if (!v && !goal) face(a, 'n');
  }
  const d0 = e => !!e.hit && e.hit.d < 0, slide = (grp, to) => { const A = grp.map(x => ({ ...pose[x] })), B = grp.map((_, i) => spotOf(to, i)); return tween(360, t => grp.forEach((x, i) => { const e = io(t), p = pose[x]; p.x = A[i].x + (B[i].x - A[i].x) * e; p.y = A[i].y + (B[i].y - A[i].y) * e; p.s = A[i].s + (B[i].s - A[i].s) * e; p.f = t > .9 ? B[i].f : A[i].f; p.r = Math.sin(t * 18) * 7 * (1 - t); put(x) })) };
  function confetti() { if (calm) return; for (let i = 0; i < 46; i++) { const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); r.setAttribute('width', 6); r.setAttribute('height', 9); r.setAttribute('rx', 1.5); r.setAttribute('fill', [...Art.COL, '#ffd23b', '#fff'][i % 7]); $('fx').append(r); const x = Math.random() * 390; r.animate([{ transform: `translate(${x}px,-20px) rotate(0)` }, { transform: `translate(${x + (Math.random() - .5) * 90}px,360px) rotate(${600 * Math.random()}deg)` }], { duration: 1500 + Math.random() * 1600, delay: Math.random() * 900, fill: 'backwards' }).onfinish = () => r.remove() } }
  const next = (t = '次へ') => new Promise(ok => { const g = gen, k = RM ? setTimeout(() => ok(), 9000) : 0, b = el('button', 'btn go', t); b.onclick = () => { clearTimeout(k); Snd.play('tap'); ok() }; if (g === gen) $('acts').replaceChildren(b) }).then(() => $('acts').replaceChildren());
  // ラウンドの精算
  async function legEnd(e, N, g) {
    const [x, y] = e.o, R = $('res'); await sleep(450); if (g !== gen) return; Snd.play('bell'); say(e.goal ? 'レース終了！ まずはラウンドの予想の答え合わせ' : '5頭みんな走った！ ラウンドの予想の答え合わせ');
    R.innerHTML = `<h3>ラウンド${e.n} けっか</h3><div class="top"><div>${Art.head(x, 'g')}1位 ${AN(x)}</div><div>${Art.head(y)}2位 ${AN(y)}</div></div><div class="ls">${e.pay.map(q => `<div class="ln" data-p="${q.p}">${Art.chick(q.p)}<b>${nm(q.p)}</b><div class="k">${q.l.map(k => `<span class="gn ${k.g < 0 ? 'no2' : ''}" style="visibility:hidden">${Art.head(k.a)}${sg(k.g)}</span>`).join('') || '<span style="opacity:.65">予想なし</span>'}</div><span class="s"></span></div>`).join('')}</div>`; R.hidden = false; if (!calm) R.animate([{ opacity: 0 }, { opacity: 1 }], 200); await sleep(600);
    for (const q of e.pay) { if (g !== gen) return; const ln = R.querySelector(`[data-p="${q.p}"]`), gs = ln.querySelectorAll('.gn'); let s = 0; for (const [i, k] of q.l.entries()) { gs[i].style.visibility = ''; if (!calm) gs[i].animate([{ transform: 'scale(1.6)' }, { transform: 'none' }], 180); s += k.g; ln.querySelector('.s').textContent = sg(s); ln.querySelector('.s').classList.toggle('mi', s < 0); Snd.play(k.g > 0 ? 'coin' : 'miss', k.g); await sleep(170) } if (q.l.length) { S.P[q.p].coins = e.coins[q.p]; people() } }
    S = N; if (!e.goal) { S.phase === 'play' && all() } say(e.goal ? 'つぎは、優勝とビリの予想の答え合わせ' : '当たればふだの枚数、2位なら+1枚、はずれは−1枚'); await next(e.goal ? '優勝・ビリの予想へ' : '次のラウンドへ'); if (g !== gen) return; R.hidden = true; if (!e.goal) { R5.forEach(a => face(a, 'n')); board(); all() }
  }
  async function finals(e, N, g) {
    const R = $('res'), sec = (t, a, l, id) => `<h3>${t}は ${AN(a)}！</h3><div class="fg" id="${id}">${l.map(f => `<div class="fc">${Art.chick(f.p)}<span class="q">？</span></div>`).join('') || 'だれも予想しなかった'}</div>`; R.innerHTML = sec('優勝', e.first, e.a, 'fa') + sec('ビリ', e.last, e.b, 'fb'); R.hidden = false; say(`早く予想した順にめくるよ。当たりは ${Game.FIN.join('・')}枚、はずれは−${Game.FMISS}枚`); await sleep(700);
    for (const [id, l] of [['fa', e.a], ['fb', e.b]]) for (const [i, f] of l.entries()) { if (g !== gen) return; const c = $(id).children[i]; c.innerHTML = `${Art.chick(f.p, f.y ? 'g' : 'o')}${Art.head(f.a)}${sg(f.g)}`; c.className = 'fc ' + (f.y ? 'y' : 'n'); if (!calm) c.animate([{ transform: 'scaleX(0)' }, { transform: 'scale(1.15)' }, { transform: 'none' }], 240); Snd.play(f.y ? 'coin' : 'miss', f.g); S.P[f.p].coins = f.coins; people(); await sleep(f.y ? 520 : 330) }
    S = N; people(); await next('けっか発表'); R.hidden = true;
  }

  /* ---- きみの操作 ---- */
  function send(a) { mode = null; busy = true; $('acts').replaceChildren(); $('cl').innerHTML = ''; T.send(a); cards() }
  const btn = (h, cls, f, dis) => { const b = el('button', 'btn ' + cls, h); b.disabled = !!dis; b.onclick = () => { Snd.play('tap'); f() }; return b };
  function ui() {
    cards(); $('cl').innerHTML = ''; const A = $('acts'), back = () => btn('もどる', '', () => { mode = null; ui() });
    if (!mode) {
      const left = S.ran.filter(x => x == null).length; say(`きみの番！ あと${left}頭走ると、ラウンドの答え合わせ`);
      A.replaceChildren(btn('サイコロをふる<small>かならず +1枚</small>', 'go m', () => send({ t: 'run' })), btn('しかけ<small>ふまれたら+1枚</small>', 'blue', () => { mode = { k: 'trap', d: 1, c: 0 }; ui() }), btn('優勝・ビリ<small>早いほど高い</small>', '', () => { mode = { k: 'fin', w: 1, a: -1 }; ui() }, Game.used(S, ME).length >= NA)); return;
    }
    if (mode.k === 'take') { const v = Game.value(S, mode.a); say(`${AN(mode.a)}が このラウンド1位なら+${v}枚、2位なら+1枚、ほかは−1枚`); A.replaceChildren(back(), btn(`${AN(mode.a)}に予想する`, 'go m', () => send({ t: 'take', a: mode.a }))) }
    if (mode.k === 'fin') {
      const w = mode.w; say(mode.a < 0 ? `レース全体の${w > 0 ? '優勝' : 'ビリ'}になるのは？ 上からえらんでね` : `${AN(mode.a)}が${w > 0 ? '優勝' : 'ビリ'}なら最大+8枚(当てた順に8・5・3・2・1)、はずれは−2枚`);
      A.replaceChildren(back(), btn('優勝', w > 0 ? 'on' : '', () => { mode.w = 1; ui() }), btn('ビリ', w < 0 ? 'on' : '', () => { mode.w = -1; ui() }), btn('決定', 'go', () => send({ t: 'fin', w, a: mode.a }), mode.a < 0));
    }
    if (mode.k === 'trap') {
      const now = S.P[ME].trap, same = now && now.c === mode.c && now.d === mode.d; say(mode.c ? mode.d > 0 ? `${mode.c}番: 止まった動物が1マス先へ。きみに+1枚` : `${mode.c}番: 止まった動物が1マスもどって、下にもぐる。きみに+1枚` : '光っているマスをタップ。動物がいる所と、ほかのしかけの近くはだめ');
      for (let c = 2; c <= Game.LAST; c++) if (Game.canTrap(S, ME, c)) { const p = Art.pt(c), r = document.createElementNS('http://www.w3.org/2000/svg', 'rect'), y = c < 9 ? 296 : 130, h = c < 9 ? 50 : 46; Object.entries({ x: p.x - p.w / 2 + 1, y, width: p.w - 2, height: h, rx: 7, class: 'cell' + (mode.c === c ? ' on' : ''), 'data-c': c, role: 'button', 'aria-label': `${c}番のマス` }).forEach(([k, v]) => r.setAttribute(k, v)); r.onclick = () => { Snd.play('tap'); mode.c = c; ui() }; $('cl').append(r); if (mode.c === c) $('cl').insertAdjacentHTML('beforeend', `<g pointer-events="none" transform="translate(${p.x} ${p.y - 2}) scale(${p.s})">${Art.trap(mode.d, ME)}</g>`) }
      A.replaceChildren(back(), btn('トランポリン<small>+1マス</small>', 'm ' + (mode.d > 0 ? 'on' : ''), () => { mode.d = 1; ui() }), btn('どろんこ<small>−1マス</small>', mode.d < 0 ? 'on' : '', () => { mode.d = -1; ui() }), btn('置く', 'go', () => send({ t: 'trap', c: mode.c, d: mode.d }), !mode.c || same));
    }
  }

  /* ---- 進行 ---- */
  async function run(table) {
    T = table; ME = T.me; S = null; mode = null; busy = true; lead = -1; const g = ++gen; $('title').hidden = true; $('game').hidden = false; $('res').hidden = true; $('acts').replaceChildren(); $('cl').innerHTML = ''; spot(''); R5.forEach(a => face(a, 'n')); scrollTo(0, 0);
    for (; ;) {
      const m = await T.next(); if (g !== gen) return; mode = null; busy = true; $('acts').replaceChildren(); $('cl').innerHTML = '';
      if (m.jump || !S) { if (m.jump) { S = m.S; $('res').hidden = true; Dice3D.stop(); R5.forEach(a => { face(a, 'n'); G5[a].classList.remove('runs') }); spot(''); board(); all() } else { S = copy(m.S); await show(m.ev, m.S, g) } } else await show(m.ev, m.S, g); if (g !== gen) return;
      S = m.S; if (S.phase === 'over') return finish(); all(); busy = false; if (!T.idle()) continue; if (S.turn === ME) { Snd.play('mine'); ui() } else say(`${nm(S.turn)}が考え中…`);
    }
  }
  function finish() {
    const w = S.win, me = w.includes(ME), online = !!RM; people(Object.fromEntries(w.map(p => [p, 'g']))); rec.n++; if (me) rec.w++; store('keeprace-rec', rec); Snd.play(me ? 'win' : 'lose'); say(me ? 'きみの勝ち！' : `${w.map(nm).join('と')}の勝ち`); if (me) confetti();
    const r = S.P.map((_, i) => i).sort((a, b) => S.P[b].coins - S.P[a].coins), t = w.length > 1 ? `${w.map(nm).join('と')}が同点優勝！` : `${nm(w[0])}の勝ち${me ? '！' : ''}`;
    $('end').innerHTML = `<h2>${t}</h2><p>コインを一番ふやした人の勝ち</p><ol id="rank">${r.map(p => `<li class="${w.includes(p) ? 'w' : ''}">${Art.chick(p, w.includes(p) ? 'g' : 'n')}<span>${nm(p)}</span><span>${Art.coin} ${S.P[p].coins}枚</span></li>`).join('')}</ol><p>これまで ${rec.n}回中 ${rec.w}回 勝ち</p>${online && !RM.host ? '<p>次は部屋を作った人がえらぶよ</p>' : ''}<div class="row">${online && !RM.host ? '' : '<button class="btn go" id="again">もう1回</button>'}<button class="btn" id="home">${!online ? 'タイトルへ' : RM.host ? 'ほかのゲーム' : '部屋にもどる'}</button></div>`;
    if ($('again')) $('again').onclick = () => { if (online) return RM.again(); $('end').close(); run(solo(S.P.length)) }; $('home').onclick = () => { if (online) return RM.exit(); $('end').close(); title() }; const g = gen; setTimeout(() => { if (g === gen) $('end').showModal() }, 700);
  }
  function title() {
    gen++; T = null; Dice3D.stop(); Bgm.heat(0); $('game').hidden = true; $('title').hidden = false; $('cont').hidden = !load('keeprace-save'); $('rec').textContent = rec.n ? `これまで ${rec.n}回中 ${rec.w}回 勝ち` : '';
    for (const [k, v] of [['n', num], ['lv', lv]]) document.querySelectorAll(`[data-${k}]`).forEach(b => { const o = +b.dataset[k] === v; b.classList.toggle('on', o); b.setAttribute('aria-pressed', o) });
  }

  /* ---- 題名の絵と説明 ---- */
  const at = (a, x, y, s, r = 0, m = 'n') => `<g class="runs" transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${Art.ani(a, m)}</g>`;
  $('poster').innerHTML = `<svg x="0" y="0" width="400" height="250" viewBox="150 40 160 100" preserveAspectRatio="xMidYMid slice">${Art.course()}</svg><path d="M-5 160H405V255H-5z" fill="#e6ad6b" stroke="${Art.K}" stroke-width="4"/><path d="M-5 170H405M-5 243H405" stroke="#fff" stroke-width="5"/><g stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".8"><path d="M18 120h42M8 150h34M22 186h30"/></g>${at(0, 176, 86, 1.75, -5, 'g')}${at(4, 196, 128, 1.75, -3)}${at(3, 178, 175, 1.75, 0)}${at(1, 192, 226, 1.85, 0)}${at(2, 322, 226, 1.75, -4)}`;
  const rule = (p, b, t) => `<div class="rule"><div class="pic">${p}</div><div><b>${b}</b><span>${t}</span></div></div>`, vb = (b, h) => `<svg viewBox="${b}">${h}</svg>`, g1 = (a, x, y) => `<g transform="translate(${x} ${y})">${Art.ani(a)}</g>`;
  $('help').innerHTML = `<h2>あそびかた</h2><p>動物を操作するゲームじゃないよ。<b>だれが勝つかを予想して</b>、コインを一番ふやした人の勝ち！</p>` +
    rule(vb('-45 -104 90 108', g1(4, 4, -56) + g1(3, -4, -28) + g1(1, 4, 0)), '同じマスでは、上に乗る', '下の動物が走ると、上の動物もいっしょに運ばれる。同じマスなら、上にいるほうが順位が上。') +
    `<p style="font-weight:900;margin-top:16px">自分の番にできるのは、この4つから1つ</p>` +
    rule(vb('-30 -30 60 60', Art.crown.replace('<g>', '<g transform="translate(0 8) scale(1.8)">')), '1. ラウンド1位を予想する', '動物の下の「予想 5枚」をタップ。1位なら書いてある枚数、2位なら+1枚、ほかは−1枚。早い者勝ちで 5→3→2枚と下がる。') +
    rule('<div style="position:relative;width:64px;height:64px;margin:auto" id="hd1"></div>', '2. サイコロをふる', 'かならず+1枚もらえる。まだ走っていない動物から1頭が走る。だれが走るかは運しだい。') +
    rule(vb('-26 -24 52 74', Art.trap(1, 0) + `<g transform="translate(0 36)">${Art.trap(-1, 3)}</g>`), '3. しかけを置く', 'トランポリンは1マス先へ、どろんこは1マスもどって下にもぐる。動物が止まるたびに、置いた人が+1枚。1人1つで、ラウンドが終わると手元にもどる。') +
    rule(vb('0 86 56 82', '<svg x="0" y="80" width="60" height="90" viewBox="0 82 60 90">' + Art.course() + '</svg>'), '4. 優勝・ビリを予想する', 'レース全体の予想。だれをえらんだかは最後までヒミツ。当てた人には、早い順に8・5・3・2・1枚。はずれは−2枚。') +
    `<p><b>5頭みんな走ったら、1ラウンド終わり。</b>答え合わせをして、また5頭が走る。だれかがゴールしたらレース終了！</p><p style="font-weight:900;margin-top:16px">動物のサイコロ(平均はみんな2マス)</p><table class="dt">${['いつも2マス', '1か3', 'たまに4マス猛ダッシュ', 'z は、おひるねで0マス', '1〜3マス'].map((t, a) => `<tr><td>${Art.head(a)}</td><td>${mini(a)}</td><td>${t}</td></tr>`).join('')}</table><p>コインは0枚より下にはならない。はじめは3枚。番が後ろの人は、先の人より不利にならないよう1〜2枚多い。</p><div class="row"><button class="btn go" id="close">わかった</button></div>`;
  $('hd1').append(Dice3D.still(3, 'kr1')); $('close').onclick = () => $('help').close(); $('how0').onclick = $('how1').onclick = () => { $('help').showModal(); $('help').scrollTop = 0 };
  document.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { num = +b.dataset.n; store('keeprace-n', num); Snd.unlock(); Snd.play('tap'); title() }); document.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => { lv = +b.dataset.lv; store('keeprace-lv', lv); Snd.unlock(); Snd.play('tap'); title() });
  $('go').onclick = () => { Snd.unlock(); run(solo(num)) }; $('cont').onclick = () => { Snd.unlock(); const x = load('keeprace-save'); if (x) run(solo(0, x)) };
  const lab = () => { $('snd').textContent = Snd.on ? '音あり' : '音なし'; $('snd').setAttribute('aria-pressed', Snd.on); $('spd').textContent = fast ? 'はやい' : 'ふつう'; $('spd').setAttribute('aria-label', '進む速さ: ' + $('spd').textContent) };
  $('snd').onclick = () => { Snd.toggle(); lab() }; $('spd').onclick = () => { fast = !fast; store('keeprace-fast', fast); lab() }; lab();
  document.addEventListener('pointerup', () => Snd.unlock(), true); // 部屋から来たときは、さいしょのタップで音を出す
  if (RM) run(HUB.table(RM, RULE)); else title();
}
