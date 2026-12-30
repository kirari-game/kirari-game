{
const LEAF = new Path2D('M0 9C-11 4-10-7 0-12 10-7 11 4 0 9Z'), VEIN = new Path2D('M0 13V-7M0 3-5-2M0 1 5-4');
Dice3D.style('leaf', { body: [255, 250, 240], ink: Art.K, pip: Art.K, draw(c, v) { if (v > 1) { for (const i of [[], [2, 6], [2, 4, 6], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]][v - 1]) { c.beginPath(); c.arc((i % 3 - 1) * 23, ((i / 3 | 0) - 1) * 23, 9.6, 0, 7); c.fillStyle = Art.K; c.fill() } return } c.save(); c.scale(3, 3); c.fillStyle = '#6fae2e'; c.fill(LEAF); c.strokeStyle = '#33630f'; c.lineWidth = 1.8; c.lineCap = 'round'; c.stroke(VEIN); c.restore() } });
const $ = i => document.getElementById(i), app = $('app'), { chara, die, dieG, cup, lamp, leaf, CH } = Art, KS = Object.keys(CH);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';'), copy = o => JSON.parse(JSON.stringify(o));
const LS = { get(k) { try { return JSON.parse(localStorage.getItem('bakekurabe-' + k)) } catch { return null } }, set(k, v) { try { v == null ? localStorage.removeItem('bakekurabe-' + k) : localStorage.setItem('bakekurabe-' + k, JSON.stringify(v)) } catch { } } };
// ゲーム広場の中で開かれたときは広場の部屋を使う。RM=部屋の席(ひとり用で開かれたら null)
const HUB = (() => { try { return window.parent !== window && window.parent.Hiroba || null } catch { return null } })(), RM = HUB && HUB.enter(window);
// Claudeのページの中では通信が止められているので、オンラインの入口を出さない
const CANNET = !HUB && !window.claude && 'RTCPeerConnection' in window;
const U = Object.assign({ n: 4, lv: 0, ch: 'tanuki', name: '', tok: Math.random().toString(36).slice(2) + Date.now().toString(36) }, LS.get('user')); LS.set('user', U);
const SEEN = LS.get('seen') || {};
const nameOf = (p, i) => i === V.me ? 'あなた' : p.name;

/* ---- 進行役(ひとり用、または部屋の親) ---- */
let H = null; // {G, seats:[{tok,conn,cpu}], net, lv, code}
const T = { deal: 2100, bid: 1000, think: 900, turn: 60000, next: 25000 };
function hostStart(players, seats, net, lv, code) { H = { G: Game.create(players), seats, net, lv, code, ok: new Set(), tm: 0 }; push({ t: 'deal' }); plan(T.deal) }
function push(ev) { H.dl = 0; H.seats.forEach((s, i) => sendTo(i, ev)); keep() }
function sendTo(i, ev) {
  const s = H.seats[i]; if (s.cpu) return; const m = { t: 's', v: Game.view(H.G, i), ev, left: H.dl ? H.dl - Date.now() : 0 };
  s.conn ? Net.send(s.conn, m) : s.me && recv(copy(m));
}
const keep = () => RM || LS.set(H.net ? 'host' : 'solo', H.G.phase === 'over' ? null : { G: H.G, lv: H.lv, code: H.code, at: Date.now(), seats: H.seats.map(s => ({ tok: s.tok, cpu: s.cpu, me: s.me })) });
const auto = i => H.G.P[i].cpu || H.G.P[i].away;
function later(f, ms) { clearTimeout(H.tm); const h = H; h.tm = setTimeout(() => H === h && f(), ms) }
function plan(dur) {
  const G = H.G; clearTimeout(H.tm);
  if (G.phase === 'bid') {
    const s = G.turn, go = () => { doAct(s, Game.think(Game.view(G, s), H.lv === 0)) };
    if (auto(s)) later(go, dur + T.think + Math.random() * 700);
    else if (H.net) { H.dl = Date.now() + dur + T.turn; H.seats.forEach((_, i) => sendTo(i, { t: 'time' })); later(go, dur + T.turn) }
  } else if (G.phase === 'show' && H.net) later(nextRound, dur + T.next);
}
const showDur = G => 3200 + G.last.total * 230 + 1500;
function doAct(s, a) {
  const G = H.G; if (!Game.act(G, s, a)) return false; H.ok.clear();
  push({ t: a.t === 'bid' ? 'bid' : 'show' }); plan(a.t === 'bid' ? T.bid : showDur(G)); return true;
}
function nextRound() { Game.deal(H.G); H.ok.clear(); push({ t: 'deal' }); plan(T.deal) }
function doOk(i) { if (H.G.phase !== 'show') return; H.ok.add(i); if (H.seats.every((s, j) => auto(j) || H.ok.has(j))) nextRound() }
function skip() { // 自分が負けたあと、最後まで一気に
  clearTimeout(H.tm); const G = H.G; while (G.phase !== 'over') G.phase === 'show' ? Game.deal(G) : Game.act(G, G.turn, Game.think(Game.view(G, G.turn), H.lv === 0)); push({ t: 'end' });
}
const mine = m => { if (H) m.t === 'act' ? doAct(V.me, m.a) : doOk(V.me); else up?.(m) };

/* ---- 画面 ---- */
let V = null, Q = [], busy = false, RUN = 0, wake = null, sel = null, dead = 0, lay = '';
const wait = ms => { const r = RUN; return new Promise(ok => { let t; const f = () => { clearTimeout(t); wake = null; if (r === RUN) ok() }; t = setTimeout(f, document.hidden ? 0 : ms); wake = f }) };
const N = x => Number.isFinite(+x) ? +x | 0 : 0;
function clean(v) { // 通信で来た値は数字と文字にそろえてから使う
  const b = b => b && { s: N(b.s), c: N(b.c), f: N(b.f) };
  return { me: N(v.me), round: N(v.round), turn: N(v.turn), phase: String(v.phase), bid: b(v.bid), log: v.log.map(b), rank: v.rank.map(N), from: N(v.from),
    last: v.last && { t: v.last.t === 'fit' ? 'fit' : 'lie', by: N(v.last.by), bid: b(v.last.bid), total: N(v.last.total), win: !!v.last.win, lost: v.last.lost.map(N), out: v.last.out.map(N) },
    P: v.P.map(p => ({ name: String(p.name).slice(0, 10), ch: CH[p.ch] ? p.ch : 'tanuki', cpu: !!p.cpu, away: !!p.away, life: N(p.life), dice: p.dice.map(N) })) };
}
function recv(m) {
  try { m.v = clean(m.v) } catch { return } if (m.left > 0) m.dl = Date.now() + m.left;
  if (m.ev.t === 'time' && !Q.length && !busy) { V = m.v; dead = m.dl; return bar() }
  Q.push(m); if (!busy) pump();
}
async function pump() {
  busy = true; const r = RUN;
  while (Q.length && r === RUN) {
    if (Q.length > 4) Q.splice(0, Q.length - 1); // たまりすぎたら最新まで飛ばす
    const m = Q.shift(), old = V; if (m.ev.t !== 'time') dead = 0; if (m.dl) dead = m.dl;
    if (!old || !$('game')) { V = m.v; frame() }
    await (EV[m.ev.t] || EV.sync)(m.v, old);
  }
  if (r === RUN) { busy = false; panel() }
}
const EV = {
  sync(v) { V = v; frame(); if (V.phase === 'over') end() },
  time(v) { V = v },
  end(v) { V = v; end() },
  async deal(v) {
    V = v; sel = null; frame(); say(`${V.round}回戦! サイコロをふるよ`);
    const cu = document.querySelectorAll('.cu>svg,#mec2 svg'); $('mer').classList.add('hid'); cu.forEach(e => e.classList.add('shk')); Snd.play('shake'); await wait(1050);
    cu.forEach(e => { e.classList.remove('shk'); e.animate([{ transform: 'translateY(-16px)' }, { transform: 'scale(1.1,.86)', offset: .6 }, { transform: 'none' }], 300) }); Snd.play('cup'); await wait(350);
    if (V.P[V.me].dice.length) { // 自分のおわんがひっくり返り、サイコロが卓の上へころがり出る
      const c = $('mec2').firstElementChild, r = $('tbl').getBoundingClientRect(), to = [...document.querySelectorAll('#mer .die')], d = V.P[V.me].dice.slice(), h = Math.min(r.height, 330); to.forEach(e => e.replaceChildren()); Snd.play('lift');
      c.animate([{ transform: 'none' }, { transform: 'translate(-8px,-34px) rotate(-50deg)', offset: .5 }, { transform: 'translate(-60px,-20px) rotate(-120deg)', opacity: 0 }], { duration: 420, fill: 'both', easing: 'ease-in' }); await wait(170);
      await Dice3D.throw({ dice: d.map((v, i) => ({ v, to: to[i] })), style: 'leaf', size: 56, area: { x: r.left, y: r.bottom - h, w: r.width, h: h - 40 }, onland: i => { $('mer')?.classList.remove('hid'); to.forEach((e, j) => { if (j === i) e.innerHTML = Dice3D.img(d[j], 'leaf') }) } });
    } $('mer').classList.remove('hid'); await wait(200);
    if (V.P[V.me].life > 0) await coach('dice', 'これが きみのサイコロ', `ほかの人には見えないよ。${die(1)} の葉っぱは、<b>どの目にも化ける</b>ラッキーな目!`);
  },
  async bid(v) {
    const at = V.bid?.c; V = v; const b = V.bid; sel = null; ops(); mark(); bubs(); Snd.play('say', b.s); if (at !== b.c) setTimeout(() => Snd.play('stone'), 300);
    say(`${esc(nameOf(V.P[b.s], b.s))}「${die(b.f)}が ${b.c}個以上 ある!」`); await wait(850);
  },
  async show(v) {
    const L = v.last, was = V, b = L.bid; V = { ...v, P: v.P.map((p, i) => ({ ...p, life: was.P[i] ? was.P[i].life : p.life, dice: p.dice })), phase: 'cut', turn: L.by };
    frame(true); const who = i => esc(nameOf(V.P[i], i)); bubs([L.by, L.t === 'lie' ? 'うそだ!' : 'ぴったり!', L.t === 'lie' ? 'r' : 'g']); Snd.play(L.t); face(b.s, 'x');
    say(`${who(L.by)}「${L.t === 'lie' ? 'うそだ!' : 'ちょうどぴったり!'}」<small>${who(b.s)}は ${die(b.f)}が ${b.c}個以上あると言った。数えてみよう!</small>`); await wait(1500);
    // おわんを開けて、1つずつ数える
    V.phase = 'open'; Snd.play('lift'); cups(true); await wait(700); let k = 0, lf = 0;
    for (const e of document.querySelectorAll('.cu .die,#mer .die')) if (+e.dataset.d === b.f || +e.dataset.d === 1) { e.classList.remove('dim'); e.classList.add('yes', 'hit'); k++; if (+e.dataset.d === 1) lf++; walk(k); Snd.play('count', k); say(`${die(b.f)}は… ${k}個!`); await wait(230) }
    if (!k) say(`${die(b.f)}は… 0個!`); await wait(700);
    const me = V.me, good = L.lost.includes(me) ? 'bad' : L.by === me || b.s === me || L.lost.length > 1 ? 'good' : L.win ? 'good' : 'bad';
    const by = who(L.by), sp = who(b.s), sum = `${die(b.f)}は全部で${L.total}個${lf ? `(葉っぱ${lf}個もふくむ)` : ''}。`;
    const why = L.t === 'lie' ? L.win ? `${b.c}個より少ないので、${sp}はうそをついていた! うそがバレた${sp}の負け。` : `${b.c}個以上あったので、${sp}は本当のことを言っていた! 疑った${by}の負け。` : L.win ? `ちょうど${b.c}個だったので、${by}の大当たり!` : `ちょうど${b.c}個ではなかったので、${by}の負け。`;
    const h = L.t === 'lie' ? L.win ? 'うそだった!' : '本当だった!' : L.win ? 'ぴったり大当たり!' : 'ぴったりじゃない!';
    say(`<span class="d big">${h}</span><small>${sum}${why}${L.lost.length > 1 ? `${by}以外、全員のちょうちんが消える!` : 'ちょうちんが1つ消える。'}</small>`); Snd.play(good);
    L.lost.forEach(i => face(i, L.out.includes(i) ? 'o' : 'x')); (L.lost.includes(L.by) ? [] : [L.by]).concat(L.t === 'lie' && !L.win ? b.s : []).forEach(i => face(i, 'g')); await wait(900);
    V = v; Snd.play('puff'); L.lost.forEach(i => { const e = document.querySelectorAll(`[data-l="${i}"] .lamp`)[v.P[i].life]; if (e) { e.outerHTML = lamp(false).replace('off', 'off puff') } });
    if (L.out.length) { await wait(600); Snd.play('out'); L.out.forEach(i => bub(i, '退場…', 'r')) } await wait(900);
    if (V.phase === 'over') { await wait(900); await press('けっかを見る'); end() }
  }
};
const press = t => { $('ctl').innerHTML = `<button class="b p" id="pr">${t}</button>`; const r = RUN; return new Promise(ok => { const f = () => r === RUN && ok(); $('pr').onclick = f; if (up) setTimeout(f, 8000) }) };
async function coach(k, h, t) { if (!H || H.net || SEEN[k]) return; say(`<span class="d" style="font-size:22px;color:var(--y)">${h}</span><small>${t}</small>`); await press('わかった!'); SEEN[k] = 1; LS.set('seen', SEEN); $('ctl').innerHTML = '' }
const say = h => { if ($('msg')) { $('msg').innerHTML = h; $('ctl').innerHTML = '' } };
const order = () => V.P.map((_, i) => (V.me + 1 + i) % V.P.length).slice(0, -1);
const lamps = i => Array.from({ length: Game.LIFE }, (_, j) => lamp(j < V.P[i].life)).join('');
const el = i => i === V.me ? $('mec') : $('o' + i);
const face = (i, m) => { const e = i === V.me ? $('mec') : $('o' + i)?.querySelector('.ch'); if (e) e.innerHTML = chara(V.P[i].ch, m) };
function frame(keepBub) {
  app.innerHTML = `<div id="game"><div id="top"><b>${V.round}回戦</b><button class="q" id="snd" aria-label="音を${Snd.on ? '消す' : '出す'}">${Snd.on ? '♪' : '×'}</button><button class="q" id="rule" aria-label="あそびかた">?</button></div><div id="ops"></div><div id="tbl"><div id="cups"></div><div id="bd"></div><div id="mb"></div><div id="me"><div><div id="mec"></div><div id="mel" role="img" aria-label="自分のちょうちん"></div></div><div id="mer"></div></div></div><div id="pan"><div id="msg" aria-live="polite"></div><div id="ctl" style="display:grid;gap:9px"></div></div></div>`;
  ops(); cups(); board(); bubs(); bar();
}
const nap = i => V.P[i].life > 0 ? 'n' : 'o';
function ops() {
  const on = i => V.phase === 'bid' && V.turn === i ? 'on' : '';
  if (!$('ops').children.length) $('ops').innerHTML = order().map(i => `<div class="op" id="o${i}"><div class="ch">${chara(V.P[i].ch, nap(i))}</div></div>`).join('');
  order().forEach(i => $('o' + i).className = 'op ' + on(i)); $('mec').className = on(V.me); if (!$('mec').innerHTML) $('mec').innerHTML = chara(V.P[V.me].ch, nap(V.me));
}
function cups(open) {
  const ds = i => V.P[i].dice.map(d => `<span class="die ${open ? 'dim' : ''}" data-d="${d}" role="img" aria-label="${d === 1 ? '葉っぱ' : d}">${Dice3D.img(d, 'leaf')}</span>`).join('');
  $('cups').innerHTML = order().map(i => `<div class="cp"><div class="cu">${V.P[i].dice.length ? open || V.phase === 'show' ? `<div class="dg">${ds(i)}</div>${open ? `<div class="lift">${cup}</div>` : ''}` : cup : ''}</div><div class="nm">${esc(V.P[i].name)}${V.P[i].away ? '(通信切れ)' : ''}</div><div class="lps" data-l="${i}" role="img" aria-label="ちょうちん${V.P[i].life}個">${lamps(i)}</div></div>`).join('');
  $('mer').innerHTML = `${ds(V.me)}<div id="mec2">${cup}</div>`; $('mel').dataset.l = V.me; $('mel').innerHTML = lamps(V.me);
}
// ---- 石の道 ----
let W = 7; const RH = 52, xy = c => { const i = c - 1, r = i / W | 0, k = i % W; return [28 + (r % 2 ? W - 1 - k : k) * 52, 34 + r * RH] };
function board() {
  const m = Game.maxOf(V.from), avg = V.from * 5 / 3; W = m === 10 ? 5 : m === 15 ? 5 : 7; const R = Math.ceil(m / W), sh = ['#f6efe2', '#f3d9a4', '#eba765', '#d97a5a'];
  let d = ''; for (let c = 1; c <= m; c++) { const [x, y] = xy(c); d += (c > 1 ? 'L' : 'M') + x + ' ' + y }
  $('bd').innerHTML = `<svg viewBox="0 0 ${W * 52 + 4} ${R * RH + 12}"><path d="${d}" fill="none" stroke="#a8692c" stroke-opacity=".5" stroke-width="16" stroke-linejoin="round"/>${Array.from({ length: m }, (_, i) => { const c = i + 1, [x, y] = xy(c), t = c < V.from ? '#c9a87e' : sh[c <= avg ? 0 : c <= avg * 1.35 ? 1 : c <= avg * 1.8 ? 2 : 3]; return `<g class="stn" data-c="${c}" transform="translate(${x} ${y})"><rect x="-26" y="-26" width="52" height="52" fill="#0000"/><ellipse cy="5" rx="22" ry="17" fill="#7a4a20"/><ellipse class="t" rx="22" ry="17" fill="${t}"/><text y="6" ${c < V.from ? 'opacity=".45"' : ''}>${c}</text></g>` }).join('')}<g class="pc" id="lf" style="display:none">${leaf(0, -6, 1.7, 15)}<text id="lft" y="0" text-anchor="middle" style="font:800 15px sans-serif;fill:#fff;stroke:#33630f;stroke-width:3.5;paint-order:stroke"></text></g><g class="pc" id="bp" style="display:none"></g></svg>`; mark();
}
function mark() { const e = $('bp'), b = V.bid; if (!b) return e.style.display = 'none'; const [x, y] = xy(b.c); e.style.display = ''; e.innerHTML = `<ellipse cy="6" rx="17" ry="7" fill="#0004"/><g transform="translate(-17 -31) scale(1.06)">${dieG(b.f)}</g><rect x="4" y="-2" width="24" height="17" rx="8.500" fill="#d92f35"/><text x="16" y="11" text-anchor="middle" style="font:800 13px sans-serif;fill:#fff">${b.c}</text>`; e.style.transform = `translate(${x}px,${y}px)` }
function walk(k) { const e = $('lf'), [x, y] = xy(k); e.style.display = ''; e.style.transitionDuration = '.18s'; e.style.transform = `translate(${x}px,${y}px)`; $('lft').textContent = k }
// ---- ふきだし ----
function bub(i, h, c = '') { const p = i === V.me ? $('mb') : $('o' + i); if (!p) return; p.querySelector('.bub')?.remove(); const e = document.createElement('div'); e.className = 'bub ' + c; e.innerHTML = h; p.append(e); if (i === V.me) return; const o = e.getBoundingClientRect(), g = $('game').getBoundingClientRect(), dx = Math.max(0, g.left + 4 - o.left) - Math.max(0, o.right - g.right + 4); if (dx) e.style.marginLeft = dx * 2 + 'px' }
function bubs(x) {
  document.querySelectorAll('.bub').forEach(e => e.remove()); const L = {}; V.log.forEach(b => L[b.s] = b);
  for (const i in L) if (+i !== V.me || L[i] === V.log.at(-1)) bub(+i, `${die(L[i].f)}<span>${L[i].c}個<small>以上!</small></span>`, L[i] === V.log.at(-1) ? '' : 'old'); if (x) bub(...x);
}
function bar() { document.querySelector('.tm')?.remove(); const s = dead - Date.now(); if (s > 0 && $('pan')) $('pan').insertAdjacentHTML('beforeend', `<i class="tm" style="--t:${s}ms;animation-duration:${s}ms"></i>`) }
// ---- 操作 ----
function panel() {
  if (!V || !$('game')) return; bar(); const me = V.P[V.me], out = me.life <= 0;
  document.querySelectorAll('.stn').forEach(e => { e.classList.remove('ok', 'sel') });
  const sk = out && H && !H.net ? '<button class="b" id="skip">結果まで飛ばす</button>' : '';
  if (V.phase === 'show') { $('ctl').innerHTML = `<div class="row">${sk}<button class="b p" id="ok">つぎの回へ</button></div>`; return }
  if (V.phase !== 'bid') return;
  if (V.turn !== V.me) { const p = V.P[V.turn], b = V.bid; say(`${esc(p.name)}が考え中…${b ? `<small>いまの数: ${die(b.f)}が ${b.c}個以上</small>` : ''}`); if (sk) $('ctl').innerHTML = sk; return }
  Snd.play('turn'); turn();
}
async function turn() {
  if (V.phase !== 'bid' || V.turn !== V.me) return; const r = V.round, n = V.P.filter(p => p.dice.length).length;
  if (!busy && H && !H.net) {
    busy = true;
    if (!SEEN.say) await coach('say', '全員ので何個ある?', `全員のサイコロ${n * 5}個を合わせて、好きな目が<b>何個以上あるか</b>予想して言おう。言った数より多くても本当になるよ。うそでもOK! 1つの目は、ふつう${Math.round(n * 5 / 3)}個くらい。`);
    if (V.bid && !SEEN.lie) await coach('lie', 'あやしいと思ったら…', '「うそだ!」で全員のおわんを開けて勝負。言った数より少なければ相手の、言った数以上あれば自分のちょうちんが1つ消えるよ。');
    busy = false; if (Q.length) return pump(); if (V.round !== r) return;
  }
  if (!sel) { const F = [2, 3, 4, 5, 6].filter(f => Game.least(V, f)); const h = f => Game.count(V.P[V.me].dice, f) - (Game.least(V, f) - V.from) * .8; if (F.length) { const f = F.sort((a, b) => h(b) - h(a))[0]; sel = { f, c: Game.least(V, f) } } }
  ctl();
}
function ctl() {
  const b = V.bid, mx = Game.maxOf(V.from), dice = V.P[V.me].dice;
  say(b ? `${b.s === V.me ? 'あなた' : esc(V.P[b.s].name)}「${die(b.f)}が ${b.c}個以上 ある!」` : `あなたから! 何の目が、少なくとも何個ある?<small>${V.from}個以上から言えるよ</small>`);
  const s = sel; $('ctl').innerHTML = (s ? `<div class="fs">${[2, 3, 4, 5, 6].map(f => `<button data-f="${f}" class="${f === s.f ? 's' : ''}" aria-pressed="${f === s.f}" ${Game.least(V, f) ? '' : 'disabled'}>${die(f)}</button>`).join('')}</div><div class="cn"><button class="b pm" id="mi" aria-label="へらす" ${s.c <= Game.least(V, s.f) ? 'disabled' : ''}>−</button><button class="b pm" id="pl" aria-label="ふやす" ${s.c >= mx ? 'disabled' : ''}>＋</button><button class="b p" id="go"><span class="say">${die(s.f)}が ${s.c}個以上!</span><small>自分のところに${Game.count(dice, s.f)}個</small></button></div>` : '') + (b ? `<div class="row"><button class="b r" id="lie">うそだ!<small>${b.c}個より少ない</small></button><button class="b g" id="fit">ぴったり!<small>ちょうど${b.c}個!</small></button></div>` : '');
  document.querySelectorAll('.stn').forEach(e => { const c = +e.dataset.c, ok = !!s && c >= Game.least(V, s.f); e.classList.toggle('ok', ok); e.classList.toggle('sel', ok && c === s.c) });
}
const act = a => { if (busy) return; $('ctl').innerHTML = ''; document.querySelectorAll('.stn').forEach(e => e.classList.remove('ok', 'sel')); mine({ t: 'act', a, r: V.round }) };
function end() {
  RM?.over();
  const R = V.rank, w = R[0] === V.me; Snd.play(w ? 'win' : 'lose'); Q = [];
  const solo = H && !H.net; if (H) { clearTimeout(H.tm); LS.set(H.net ? 'host' : 'solo', null) }
  app.innerHTML = `<div class="page"><div><h2 style="text-align:center;font-size:36px;color:var(--y);margin-top:12px">${w ? 'あなたの勝ち!' : `${esc(V.P[R[0]].name)}の勝ち!`}</h2><div style="height:150px;display:flex;justify-content:center">${chara(V.P[R[0]].ch, 'g')}</div>${R.map((i, k) => `<div class="seat ${k ? '' : 'w'}"><b class="d" style="font-size:24px">${k + 1}</b>${chara(V.P[i].ch, k ? 'n' : 'g')}<span>${esc(nameOf(V.P[i], i))}</span></div>`).join('')}<div class="row">${solo ? '<button class="b" id="home">表紙へ</button><button class="b p" id="start">もう一回</button>' : RM ? H ? '<button class="b" id="leave">ほかのゲーム</button><button class="b p" id="more">もう一回</button>' : '<button class="b" id="leave">部屋にもどる</button>' : H ? '<button class="b" id="leave">部屋をとじる</button><button class="b p" id="lob">みんなで もう一回</button>' : '<button class="b" id="leave">部屋を出る</button>'}</div>${!H ? `<p style="text-align:center;margin:0">${RM ? '次は部屋を作った人がえらぶよ' : '部屋の親が「もう一回」を押すのを待っているよ'}</p>` : ''}</div></div>`;
}

/* ---- オンラインの部屋 ---- */
let L = null, up = null, note = ''; // L={code, seats:[{tok,name,ch,cpu,conn,me}]}(親だけ)
const reset = () => { RUN++; Q = []; busy = false; V = null; dead = 0; wake = null; if (H) clearTimeout(H.tm); H = null };
const cleanName = s => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 8) || 'ななし';
const freeCh = (want, S) => CH[want] && !S.some(s => s.ch === want) ? want : KS.find(k => !S.some(s => s.ch === k));
const page = h => app.innerHTML = `<div class="page"><div>${h}</div></div>`;
const seatH = (s, i, me) => `<div class="seat">${chara(s.ch)}<span>${esc(s.name)}${i === me ? '(あなた)' : s.cpu ? '(コンピューター)' : ''}</span>${L && i !== me ? `<button class="b" data-kick="${i}">はずす</button>` : ''}</div>`;
function lobby(code, S, me) {
  const url = location.origin + location.pathname + '?room=' + code;
  page(`<h2>あいことば</h2><div class="d code">${esc(code)}</div>${L ? `<button class="b" id="cp" data-u="${esc(url)}">さそうリンクをコピー</button>` : ''}${S.map((s, i) => seatH(s, i, me)).join('')}${L ? `${S.length < 5 ? '<button class="b" id="addc">コンピューターを足す</button>' : ''}<button class="b p" id="gos" ${S.length < 2 ? 'disabled' : ''}>${S.length < 2 ? '2人から始められるよ' : `${S.length}人ではじめる`}</button>` : '<p style="text-align:center;font-weight:800">親が始めるのを待っているよ…</p>'}<div class="row"><button class="b" id="rule">あそびかた</button><button class="b" id="leave">${L ? '部屋をとじる' : '部屋を出る'}</button></div>${L ? '<p style="margin:0;font-size:15px">あなたが親。遊んでいる間は、この画面を閉じないでね。</p>' : ''}`);
}
const pub = () => L.seats.map(s => ({ name: s.name, ch: s.ch, cpu: !!s.cpu }));
function lobAll() { const P = pub(); L.seats.forEach((s, i) => s.conn && Net.send(s.conn, { t: 'lobby', code: L.code, seats: P, you: i })); if (!H) lobby(L.code, P, 0) }
function makeRoom(old) {
  reset(); note = ''; page('<h2>部屋を作っているよ…</h2><button class="b" id="leave">やめる</button>');
  L = { code: old?.code, seats: [{ tok: U.tok, name: cleanName(U.name), ch: U.ch, me: 1 }] };
  Net.host(old?.code, {
    open(code) {
      L.code = code;
      if (old) { L.seats = old.G.P.map((p, i) => ({ name: p.name, ch: p.ch, tok: old.seats[i].tok, cpu: old.seats[i].cpu, me: old.seats[i].me })); old.G.P.forEach((p, i) => p.away = !L.seats[i].cpu && !L.seats[i].me); H = { G: old.G, seats: L.seats, net: 1, lv: old.lv, code, ok: new Set() }; old = null; push({ t: 'sync' }); plan(500) } else lobAll();
    },
    msg: hostMsg, gone: hostGone,
    fail(w) { note = w; leave() }
  });
}
function hostMsg(c, m) {
  if (!L) return;
  const i = L.seats.findIndex(s => s.conn === c);
  if (m.t === 'hi') {
    const tok = String(m.tok).slice(0, 40), k = L.seats.findIndex(s => s.tok === tok && !s.me && !s.cpu);
    if (k >= 0) { L.seats[k].conn = c; if (H) { H.G.P[k].away = false; sendTo(k, { t: 'sync' }); if (H.G.phase === 'bid') { H.dl = 0; plan(300) } } else if (RM) roomReady(); else lobAll(); return }
    if (H) return Net.send(c, { t: 'no', why: 'もうゲームが始まっているよ' }); if (L.seats.length >= 5) return Net.send(c, { t: 'no', why: '部屋がいっぱいだよ' });
    L.seats.push({ tok, conn: c, name: cleanName(m.name), ch: freeCh(m.ch, L.seats) }); Snd.play('turn'); return lobAll();
  }
  if (i < 0) return; if (m.t === 'bye') return hostGone(c);
  if (H && m.t === 'act' && N(m.r) === H.G.round) doAct(i, m.a); else if (H && m.t === 'ok') doOk(i);
}
function hostGone(c) {
  const i = L ? L.seats.findIndex(s => s.conn === c) : -1; if (i < 0) return; L.seats[i].conn = null;
  if (!H) { if (RM) return; L.seats.splice(i, 1); return lobAll() }
  H.G.P[i].away = true; H.seats.forEach((_, j) => sendTo(j, { t: 'time' })); if (H.G.phase === 'bid' && H.G.turn === i) plan(1500); else if (H.G.phase === 'show') { if (H.ok.size) doOk(i) }
}
function startNet() { const P = L.seats.map(s => ({ name: s.name, ch: s.ch, cpu: !!s.cpu })); reset(); hostStart(P, L.seats, 1, U.lv, L.code) }
// ---- ゲーム広場の部屋から始まったとき ----
let ready = 0;
function roomGame() {
  page('<h2>みんなの準備を待っているよ…</h2>');
  if (!RM.host) return RM.start({ up() { up = RM.up; up({ t: 'hi', ch: U.ch }) }, msg(m) { if (m.t === 's') recv(m) }, down() { } });
  L = { code: '', seats: [] }; RM.ppl.forEach(p => L.seats.push({ tok: 'r' + p.id, name: cleanName(p.name), ch: freeCh(p.id === RM.me ? U.ch : '', L.seats), conn: null, me: p.id === RM.me ? 1 : undefined }));
  for (let i = 0; i < RM.cpus; i++) { const c = freeCh('', L.seats); L.seats.push({ cpu: 1, ch: c, name: CH[c].n }) }
  ready = setTimeout(roomReady, 9000, 1);
  RM.start({ msg(c, m) { if (m.t === 'hi') { m.tok = 'r' + c.id; const s = L.seats.find(s => s.tok === m.tok); if (s && !H && CH[m.ch] && !L.seats.some(x => x.ch === m.ch)) s.ch = m.ch } hostMsg(c, m) }, down: hostGone }); roomReady();
}
function roomReady(late) { // 全員の画面が開いたら始める。来ない人の席は、来るまでコンピューターが代わる
  if (H || !late && !L.seats.every(s => s.me || s.cpu || s.conn)) return; clearTimeout(ready); startNet();
  if (H.G.P.filter((p, i) => p.away = !(L.seats[i].me || L.seats[i].cpu || L.seats[i].conn)).length) { H.seats.forEach((_, i) => sendTo(i, { t: 'time' })); plan(T.deal) }
}
function joinRoom(code) {
  code = String(code).toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length !== 4) { note = 'あいことばは4文字だよ'; return online() }
  reset(); L = null; note = ''; page('<h2>部屋をさがしているよ…</h2><button class="b" id="leave">やめる</button>');
  Net.join(code, {
    up(f) { up = f; f({ t: 'hi', tok: U.tok, name: cleanName(U.name), ch: U.ch }); $('off')?.remove() },
    msg(m) {
      if (m.t === 's') { recv(m) } else if (m.t === 'no') { note = String(m.why).slice(0, 40); leave() }
      else if (m.t === 'lobby' && Array.isArray(m.seats)) { reset(); lobby(String(m.code).slice(0, 4), m.seats.slice(0, 5).map(s => ({ name: String(s.name).slice(0, 10), ch: CH[s.ch] ? s.ch : 'tanuki', cpu: !!s.cpu })), N(m.you)) }
    },
    down() { document.body.insertAdjacentHTML('beforeend', '<div id="off" style="position:fixed;inset:0 0 auto;background:#d92f35;color:#fff;font-weight:800;text-align:center;padding:12px;z-index:9">つなぎ直しているよ…</div>') },
    fail(w) { note = w; leave() }
  });
}
function leave() { if (RM) return RM.exit(); $('off')?.remove(); up?.({ t: 'bye' }); up = null; if (L) { L.seats.forEach(s => s.conn && Net.send(s.conn, { t: 'no', why: '親が部屋をとじたよ' })); LS.set('host', null) } L = null; reset(); setTimeout(Net.close, 200); if (location.search) history.replaceState(null, '', location.pathname); online() }
function online() {
  const code = new URLSearchParams(location.search).get('room') || '', o = LS.get('host'), back = o && Date.now() - o.at < 18e5 && !code;
  page(`<h2>ともだちと遊ぶ</h2>${note ? `<p style="margin:0;background:#d92f35;border-radius:12px;padding:10px 14px;font-weight:800">${esc(note)}</p>` : ''}${back ? '<button class="b p" id="back">さっきの部屋にもどる</button>' : ''}<div><div class="lb">なまえ(8文字まで)</div><input id="nm" maxlength="8" autocomplete="off" value="${esc(U.name)}"></div><div><div class="lb">キャラクター</div>${picks()}</div>${code ? `<button class="b p" id="jn" data-code="${esc(code)}">部屋「${esc(code.slice(0, 4))}」に入る</button>` : '<button class="b p" id="mk">部屋を作る</button><div><div class="lb">あいことばで入る</div><div class="row"><input id="cd" maxlength="4" autocapitalize="characters" autocomplete="off" placeholder="4文字"><button class="b g" id="jn">入る</button></div></div>'}<button class="b" id="home">表紙へ</button>`);
}
const picks = () => `<div class="pick">${KS.map(k => `<button data-ch="${k}" class="${U.ch === k ? 's' : ''}" aria-pressed="${U.ch === k}" aria-label="${CH[k].n}">${chara(k)}</button>`).join('')}</div>`;

/* ---- 表紙 ---- */
function home() {
  reset(); const at = LS.get('solo'), g = (k, x, y, s, m) => `<g transform="translate(${x} ${y}) scale(${s})">${CH[k].d(m)}</g>`;
  app.innerHTML = `<div class="home"><div class="art"><h1>ばけくらべ<small>うそつきサイコロ勝負</small></h1><svg viewBox="0 0 400 360" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><circle cx="200" cy="190" r="118" fill="#ffe9b0"/><path d="M-400 250Q-250 170-120 235T60 225 190 250 330 215 520 240 800 200V360H-400Z" fill="#a83a3c"/><path d="M-400 285Q-100 235 100 275T500 262 800 280V360H-400Z" fill="#7a2747"/>${g('neko', -8, 172, 1.05, 'g')}${g('anaguma', 305, 172, 1.05, 'n')}${g('kitsune', 70, 158, 1.2, 'n')}${g('kawauso', 212, 160, 1.2, 'x')}${g('tanuki', 122, 168, 1.55, 'g')}<path d="M-400 302H800V360H-400Z" fill="#dba35f"/><path d="M-400 302H800V309H-400Z" fill="#f0c283"/>${[[96, 5], [142, 1], [226, 3], [272, 6]].map(([x, d], i) => `<g transform="translate(${x} ${314 + i % 2 * 5}) rotate(${i % 2 ? 9 : -8} 16 16) scale(1.05)">${dieG(d)}</g>`).join('')}</svg></div><div class="go">
  <div><div class="lb">キャラクター</div>${picks()}</div><div class="row"><div><div class="lb">人数</div><div class="pick">${[2, 3, 4, 5].map(n => `<button data-n="${n}" class="${U.n === n ? 's' : ''}" aria-pressed="${U.n === n}">${n}</button>`).join('')}</div></div><div><div class="lb">相手の強さ</div><div class="pick">${['ふつう', 'つよい'].map((t, i) => `<button data-lv="${i}" class="${U.lv === i ? 's' : ''}" aria-pressed="${U.lv === i}">${t}</button>`).join('')}</div></div></div>
  ${at ? '<button class="b g" id="cont">つづきから</button>' : ''}<div class="row"><button class="b" id="rule">あそびかた</button><button class="b r" id="start">はじめる</button></div>${CANNET ? '<button class="b p" id="net">ともだちとオンラインで遊ぶ</button>' : ''}</div></div>`;
}
$('ru').innerHTML = [[cup, '<b>自分のサイコロをこっそり見る</b><br>1人5個。ほかの人のは見えない。'], [die(1), '<b>葉っぱは何にでも化ける</b><br>1の目のかわり。どの目を数えるときも1個に入る。'], [chara('tanuki', 'g'), '<b>順番に「5の目が7個以上ある!」と言う</b><br>全員のサイコロを合わせた数。うそでもOK。前の人より、個数を増やすか、同じ個数で目を大きくする。'], [chara('kitsune', 'x'), '<b>あやしかったら「うそだ!」</b><br>全員で見せ合って数える。言った数より少なければ言った人の負け、同じか多ければ疑った人の負け。'], [leaf ? `<svg viewBox="-20 -20 40 40">${leaf(0, 2, 1.4)}</svg>` : '', '<b>「ぴったり!」は大ばくち</b><br>言った数とちょうど同じなら、自分以外の全員の負け。はずれたら自分の負け。'], [lamp(true), '<b>負けるとちょうちんが1つ消える</b><br>3つ消えたら退場。最後まで残った人の勝ち! 次の回は、負けた人から始める。']].map(([a, t]) => `<div>${a}<span>${t}</span></div>`).join('');

const saveU = () => LS.set('user', U), names = () => { if ($('nm')) { U.name = $('nm').value.trim().slice(0, 8); saveU() } };
const DO = {
  rule() { $('quit').hidden = !$('game'); $('rules').showModal() }, rx() { $('rules').close() }, quit() { $('rules').close(); H && !H.net ? home() : leave() }, home() { note = ''; Net.close(); home() },
  snd() { Snd.toggle(); $('snd').textContent = Snd.on ? '♪' : '×' }, net() { note = ''; online() },
  start() { reset(); const cs = [U.ch, ...KS.filter(k => k !== U.ch).sort(() => Math.random() - .5)].slice(0, U.n); hostStart(cs.map((c, i) => ({ name: i ? CH[c].n : 'あなた', ch: c, cpu: !!i })), cs.map((_, i) => i ? { cpu: 1 } : { me: 1 }), 0, U.lv) },
  cont() { const s = LS.get('solo'); reset(); H = { G: s.G, seats: s.seats, net: 0, lv: s.lv, ok: new Set() }; push({ t: 'sync' }); plan(500) },
  go() { act({ t: 'bid', c: sel.c, f: sel.f }) }, lie() { act({ t: 'lie' }) }, fit() { act({ t: 'fit' }) }, mi() { sel.c--; ctl() }, pl() { sel.c++; ctl() },
  ok() { if (busy) return; say(H && !H.net ? '' : 'みんなを待っているよ…'); mine({ t: 'ok' }) }, skip,
  more() { RM.again() }, mk() { names(); makeRoom() }, back() { makeRoom(LS.get('host')) }, jn(b) { names(); joinRoom(b.dataset.code || $('cd').value) }, leave, lob() { reset(); L.seats = L.seats.filter(s => s.me || s.cpu || s.conn); lobAll() }, gos: startNet,
  addc() { const c = freeCh('', L.seats); L.seats.push({ cpu: 1, ch: c, name: CH[c].n }); lobAll() },
  cp(b) { navigator.clipboard.writeText(b.dataset.u).then(() => b.textContent = 'コピーしたよ!', () => b.textContent = b.dataset.u) }
};
document.addEventListener('click', e => {
  Snd.unlock(); const b = e.target.closest('button,.stn.ok'); if (!b) return e.target.closest('dialog') ? 0 : wake?.(); const d = b.dataset; if (b.disabled) return; if (b.id !== 'pr' || 1) Snd.play('tap');
  if (d.c) { sel.c = +d.c; return ctl() } if (d.f) { sel.f = +d.f; sel.c = Math.max(Game.least(V, sel.f), sel.c); return ctl() }
  if (d.ch) { names(); U.ch = d.ch; saveU(); return $('nm') ? online() : home() } if (d.n) { U.n = +d.n; saveU(); return home() } if (d.lv) { U.lv = +d.lv; saveU(); return home() }
  if (d.kick) { const s = L.seats.splice(+d.kick, 1)[0]; if (s.conn) Net.send(s.conn, { t: 'no', why: '部屋から出されたよ' }); return lobAll() }
  DO[b.id]?.(b);
});
if (RM) $('quit').textContent = 'やめて部屋にもどる';
$('rules').addEventListener('cancel', () => { });
RM ? roomGame() : CANNET && new URLSearchParams(location.search).get('room') ? online() : LS.get('solo') && window.claude?.hot?.data?.on ? DO.cont() : home();
window.claude?.hot?.snapshot?.(() => ({ on: !!$('game') }));
}
