// 画面と進行。進行役(ひとり用なら自分、ネット対戦なら部屋を作った人)が結果を計算して全員に配る。
{
const $ = s => document.querySelector(s), app = $('#app'), dlg = $('#dlg');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const store = { get(k) { try { return JSON.parse(localStorage.getItem('dodon-' + k)) } catch { return null } }, set(k, v) { try { v == null ? localStorage.removeItem('dodon-' + k) : localStorage.setItem('dodon-' + k, JSON.stringify(v)) } catch { } } };
const { CATS, ROUNDS, PRIZE, BONUS, BONUS_AT } = Rule, STEP = 10, CELLS = 25;
const LOOK = [{ name: 'くま', c: '#c4532b', fur: '#a9703f' }, { name: 'きつね', c: '#0f7f8f', fur: '#f2922e' }, { name: 'うさぎ', c: '#b83280', fur: '#fff' }, { name: 'かえる', c: '#4f7d1f', fur: '#79c142' }];

// ---- 絵 ----
function head(k) {
  const f = LOOK[k].fur, s = 'stroke="#33133f" stroke-width="2" stroke-linejoin="round"';
  const ears = [`<circle cx="9" cy="10" r="6" fill="${f}" ${s}/><circle cx="31" cy="10" r="6" fill="${f}" ${s}/>`, `<path d="M5 18L7 1 19 10zM35 18L33 1 21 10z" fill="${f}" ${s}/>`, `<ellipse cx="13" cy="6" rx="4.5" ry="10" fill="${f}" ${s}/><ellipse cx="27" cy="6" rx="4.5" ry="10" fill="${f}" ${s}/><path d="M13 1v8M27 1v8" stroke="#ff9fb8" stroke-width="3"/>`, `<circle cx="11" cy="10" r="7" fill="${f}" ${s}/><circle cx="29" cy="10" r="7" fill="${f}" ${s}/><circle cx="11" cy="9" r="3.5" fill="#fff"/><circle cx="29" cy="9" r="3.5" fill="#fff"/>`][k];
  const face = [`<ellipse cx="13" cy="21" rx="6" ry="5" fill="#5a3520"/><ellipse cx="27" cy="21" rx="6" ry="5" fill="#5a3520"/><ellipse cx="20" cy="27" rx="7" ry="5" fill="#f3dcb8"/>`, `<path d="M5 24q9 0 15 9 6-9 15-9-3 12-15 12T5 24z" fill="#fff"/>`, `<circle cx="10" cy="27" r="3" fill="#ffb3c6"/><circle cx="30" cy="27" r="3" fill="#ffb3c6"/>`, `<circle cx="9" cy="26" r="2.6" fill="#ff9d7a"/><circle cx="31" cy="26" r="2.6" fill="#ff9d7a"/>`][k];
  const eyes = k === 3 ? '<circle cx="11" cy="9.5" r="2" fill="#33133f"/><circle cx="29" cy="9.5" r="2" fill="#33133f"/><path d="M11 26q9 7 18 0" fill="none" stroke="#33133f" stroke-width="2" stroke-linecap="round"/>' : `<circle cx="13" cy="21" r="2.3" fill="${k ? '#33133f' : '#fff'}"/><circle cx="27" cy="21" r="2.3" fill="${k ? '#33133f' : '#fff'}"/><ellipse cx="20" cy="25.500" rx="2.4" ry="1.7" fill="#33133f"/><path d="M16.500 29q3.500 2.500 7 0" fill="none" stroke="#33133f" stroke-width="1.600" stroke-linecap="round"/>`;
  return `${ears}<ellipse cx="20" cy="22" rx="16" ry="14" fill="${f}" ${s}/>${face}${eyes}`;
}
const face = k => `<svg viewBox="0 -5 40 43" aria-hidden="true">${head(k)}</svg>`;
const token = (k, i) => `<g class="tk" id="tk${i}"><ellipse cy="0" rx="9" ry="3" fill="#33133f" opacity=".3"/><g class="hp"><g transform="translate(-11,-30) scale(.56)"><path d="M8 56l4-24h16l4 24z" fill="${LOOK[k].c}" stroke="#33133f" stroke-width="2.500"/><path d="M20 33v22" stroke="#fff" stroke-width="3"/>${head(k)}</g></g></g>`;
const PIP = { 1: [[26, 26]], 2: [[15, 15], [37, 37]], 3: [[14, 14], [26, 26], [38, 38]], 4: [[15, 15], [37, 15], [15, 37], [37, 37]], 5: [[14, 14], [38, 14], [26, 26], [14, 38], [38, 38]], 6: [[15, 13], [37, 13], [15, 26], [37, 26], [15, 39], [37, 39]] };
const pip = (n, st = '') => `<svg viewBox="0 0 52 52" style="${st}" aria-hidden="true"><rect x="1.500" y="1.500" width="49" height="49" rx="10" fill="#fff" stroke="#33133f" stroke-width="3"/>${PIP[n].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${n === 1 ? 8 : 4.800}" fill="${n === 1 ? '#e33d2e' : '#33133f'}"/>`).join('')}</svg>`;
Dice3D.style('gold', { body: [255, 214, 74], ink: '#33133f', pip: '#33133f' });

// 石段: ジグザグの道に26マス(0〜250点)
const PATH = (() => {
  const p = [[34, 238], [368, 214], [372, 190], [66, 166], [60, 146], [330, 126], [326, 108], [200, 88]], L = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1])), T = L.reduce((a, b) => a + b);
  return [...Array(CELLS + 1).keys()].map(k => { let d = T * k / CELLS, i = 0; while (i < L.length - 1 && d > L[i]) d -= L[i++]; const t = Math.min(1, d / L[i]); return [p[i][0] + (p[i + 1][0] - p[i][0]) * t, p[i][1] + (p[i + 1][1] - p[i][1]) * t] });
})();
function board() {
  const lamp = (x, y) => `<path d="M${x} ${y}v-31h7" fill="none" stroke="#33133f" stroke-width="2.2" stroke-linecap="round"/><g class="lp" style="transform-origin:${x + 6}px ${y - 31}px;animation-delay:${-x % 7 * .4}s"><circle cx="${x + 6}" cy="${y - 20}" r="19" fill="url(#glow)"/><path d="M${x + 6} ${y - 31}v4M${x + 6} ${y - 13}v5" stroke="#33133f" stroke-width="2"/><ellipse cx="${x + 6}" cy="${y - 20}" rx="6.5" ry="7.500" fill="#ff5a3c" stroke="#33133f" stroke-width="1.500"/><path d="M${x + .5} ${y - 22.5}h11M${x + .5} ${y - 17.5}h11" stroke="#ffb38a" stroke-width="1.2"/><path d="M${x + 2.5} ${y - 27}h7M${x + 2.5} ${y - 13}h7" stroke="#33133f" stroke-width="2.4" stroke-linecap="round"/></g>`;
  const tree = (x, y, r) => `<path d="M${x} ${y + r}v${r * .9}" stroke="#33133f" stroke-width="${r * .35}"/><path d="M${x - r} ${y + r * .8}q-${r * .7}-${r * .8} ${r * .25}-${r * 1.1} 0-${r * 1.1} ${r * .9}-${r * .9} ${r * 1}-${r * .2} ${r * .8} ${r * .9} ${r * .9} ${r * .4} ${r * .1} ${r * 1.1}z" fill="#0b5a55" stroke="#083f46" stroke-width="1.6"/><path d="M${x - r * .5} ${y - r * .1}q${r * .3}-${r * .5} ${r * .8}-${r * .4}" fill="none" stroke="#23827a" stroke-width="2" stroke-linecap="round"/>`;
  const star = Array.from({ length: 90 }, (_, i) => [(i * 197) % 1100 - 350, -(i * 83 % 400) + 80, i % 9 ? .9 : 1.8]).map(([x, y, r], i) => `<circle class="${i % 5 ? '' : 'tw'}" style="animation-delay:${-i % 7 * .5}s" cx="${x}" cy="${y}" r="${r}"/>`).join('');
  const stall = (x, y, c) => `<g transform="translate(${x} ${y})"><circle cy="-10" r="26" fill="url(#glow)"/><path d="M-13-16h26v18h-26z" fill="#ffe3a8" stroke="#33133f" stroke-width="1.6"/><path d="M-13-5h26v7h-26z" fill="#7b2d4f" stroke="#33133f" stroke-width="1.6"/><path d="M-17-16l5-9h24l5 9z" fill="#fff" stroke="#33133f" stroke-width="1.6" stroke-linejoin="round"/><path d="M-12-16l3-9h6v9zM0-16v-9h6l2 9z" fill="${c}"/><path d="M-17-16q4 5 8.500 0 4 5 8.500 0 4 5 8.500 0 4 5 8.500 0" fill="${c}" stroke="#33133f" stroke-width="1.400"/></g>`;
  return `<svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
  <defs><radialGradient id="glow"><stop stop-color="#ffcf6b" stop-opacity=".75"/><stop offset=".4" stop-color="#ff9a4a" stop-opacity=".28"/><stop offset="1" stop-color="#ff7a3a" stop-opacity="0"/></radialGradient><radialGradient id="moon"><stop offset=".55" stop-color="#fff3c9" stop-opacity=".35"/><stop offset="1" stop-color="#fff3c9" stop-opacity="0"/></radialGradient><linearGradient id="hl" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#1b8a7f"/><stop offset="1" stop-color="#0e6463"/></linearGradient></defs>
  <g fill="#fff6d8">${star}</g><circle cx="318" cy="-2" r="46" fill="url(#moon)"/><circle cx="318" cy="-2" r="23" fill="#fff3c9"/><circle cx="311" cy="-8" r="4" fill="#f1dca0"/><circle cx="325" cy="4" r="5.500" fill="#f1dca0"/>
  <g class="cl" fill="#a43d77" opacity=".55"><path d="M-40 60q12-16 32-8 14-16 36-2 22-6 28 10zM420 40q14-14 34-6 18-14 36 0 16-2 20 10z"/></g>
  <path d="M-900 300V150Q-380 90-250 140-150 90-60 128 20 80 110 128 260 70 330 118 420 84 520 130 700 80 1300 150V300z" fill="#5b2a6b"/>
  <path d="M-900 300V170Q-300 120-60 175 60 120 130 92q70-24 140 0 80 30 190 78 240-50 840 0V300z" fill="url(#hl)"/><path d="M-900 300V215Q-200 190 0 222 200 250 400 200 700 180 1300 220V300z" fill="#1b9285"/>
  ${tree(20, 176, 13)}${tree(376, 158, 12)}${tree(-60, 190, 20)}${tree(450, 180, 22)}${tree(-190, 180, 26)}${tree(600, 185, 28)}
  <g stroke="#33133f" stroke-width="2"><path d="M176 84V56h48v28z" fill="#fff3dc"/><path d="M192 84V66h16v18z" fill="#ffd98a"/><path d="M200 66v18M192 74h16" stroke-width="1.4"/><path d="M160 60Q200 48 240 60L222 40H178z" fill="#e33d2e"/></g>
  <path d="M${PATH.map(p => p.map(n => n.toFixed(1)).join(' ')).join('L')}" fill="none" stroke="#33133f" stroke-width="15" stroke-linejoin="round" stroke-linecap="round"/><path d="M${PATH.map(p => p.map(n => n.toFixed(1)).join(' ')).join('L')}" fill="none" stroke="#c98d5c" stroke-width="11" stroke-linejoin="round" stroke-linecap="round"/>
  ${PATH.map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="${i % 5 ? 9 : 12.500}" ry="${i % 5 ? 5.500 : 7.500}" fill="${i % 5 ? '#ffe9c4' : '#ffd13b'}" stroke="#33133f" stroke-width="1.500"/>${i % 5 || !i ? '' : `<text x="${x}" y="${y + 3.500}" text-anchor="middle" font-size="9.500" font-weight="800" fill="#33133f">${i * STEP}</text>`}`).join('')}
  ${lamp(104, 226)}${lamp(268, 217)}${lamp(200, 172)}${lamp(120, 135)}${lamp(250, 126)}${stall(30, 206, '#e33d2e')}${stall(392, 190, '#0f7f8f')}${stall(-90, 232, '#ffb52e')}${stall(490, 226, '#b83280')}<g id="tks"></g></svg>`;
}
function place(i, cell) {
  const e = $('#tk' + i); if (!e) return; const [x, y] = PATH[Math.min(CELLS, cell)];
  e.style.transform = `translate(${x + (i - (G.seats.length - 1) / 2) * 9}px,${y + 1}px)`; if (+e.dataset.c < cell && !matchMedia('(prefers-reduced-motion:reduce)').matches) e.querySelector('.hp').animate([{ transform: 'scale(1.16,.8)' }, { transform: 'translateY(-15px) scale(.9,1.14) rotate(4deg)', offset: .45 }, { transform: 'scale(1.14,.84)', offset: .88 }, { transform: 'none' }], { duration: 185 }); e.dataset.c = cell;
}

// ---- 花火 ----
let sparks = [], raf = 0, flash = 0, fhue = 0, sky = null;
// kind 0=菊(芯入り) 1=しだれ 2=輪 3=二色
function burst(x, y, hue, n, sp, kind = Math.floor(Math.random() * 4)) {
  flash = Math.min(1, .25 + n / 160); fhue = hue; const tilt = Math.random() * 3.14, add = (a, v, h, l, w, g = .025, t = 0) => sparks.push({ x, y, px: x, py: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, h, l, w, g, t });
  for (let i = 0; i < n; i++) {
    const a = i / n * 6.283 + Math.random() * .12, v = sp * (.88 + Math.random() * .24);
    if (kind === 1) add(a, v * (.45 + Math.random() * .6), 44, 1.35, 2, .045, 1); else if (kind === 2) { const c = Math.cos(a) * v, s = Math.sin(a) * v * .38; add(Math.atan2(s, c) + tilt, Math.hypot(c, s) * 1.15, hue, 1, 2.8); if (i % 3 === 0) add(a, v * .3, 50, .8, 2) }
    else { add(a, v, hue, 1, 2.8, .025, i % 4 === 0); if (i % 2) add(a, v * .62, kind === 3 ? (hue + 150) % 360 : hue + 24, .92, 2.4); if (i % 4 === 0) add(a, v * .28, 50, .75, 2.2) }
  }
  kick();
}
function kick() { if (!raf) raf = requestAnimationFrame(draw) }
function draw() {
  raf = 0; const c = $('#fw'); if (!c) { sparks = []; return }
  const w = c.clientWidth, h = c.clientHeight, r = Math.min(2, devicePixelRatio || 1); if (c.width !== Math.round(w * r)) c.width = Math.round(w * r); if (c.height !== Math.round(h * r)) c.height = Math.round(h * r);
  const g = c.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.17)'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; // 前のコマを少しずつ消して、光の尾を残す
  if (flash > .03) { g.fillStyle = `hsla(${fhue},90%,60%,${flash * .1})`; g.fillRect(0, 0, w, h); flash *= .86 }
  for (const s of sparks) {
    s.px = s.x; s.py = s.y;
    if (s.up) { s.y += s.vy; s.x += Math.sin(s.l * 26) * .7; s.l -= .028; g.strokeStyle = '#ffd98a'; g.lineWidth = 3; g.beginPath(); g.moveTo(s.px, s.py + 7); g.lineTo(s.x, s.y); g.stroke(); if (Math.random() < .5) sparks.push({ x: s.x, y: s.y + 6, vx: Math.random() - .5, vy: .6, h: 42, l: .35, w: 1.4, g: .02 }); continue }
    s.x += s.vx; s.y += s.vy; s.vx *= .962; s.vy = s.vy * .962 + s.g; s.l -= .0135;
    const a = Math.max(0, Math.min(1, s.l * 1.7)) * (s.t && s.l < .55 ? Math.random() : 1); g.strokeStyle = `hsla(${s.h},100%,${58 + s.l * 26}%,${a})`; g.lineWidth = s.w; g.beginPath(); g.moveTo(s.px, s.py); g.lineTo(s.x, s.y); g.stroke();
    if (s.l > .8) { g.fillStyle = `rgba(255,255,255,${(s.l - .8) * 3})`; g.beginPath(); g.arc(s.x, s.y, s.w * .8, 0, 7); g.fill() }
  }
  g.globalCompositeOperation = 'source-over'; sparks = sparks.filter(s => s.l > 0); if (sparks.length) { sky = 0; kick() } else if ((sky = (sky || 0) + 1) < 40) kick(); else g.clearRect(0, 0, w, h);
}
const HUE = [12, 190, 325, 95];
async function launch(i, pts) { // 点が高いほど大きい
  const c = $('#fw'), w = c.clientWidth, h = c.clientHeight, x = w * (.2 + .6 * (i + .5) / G.seats.length), y = h * .27, p = Math.min(1, pts / 50);
  if (!pts) { Snd.play('fizz'); await sl(350); return }
  Snd.play('rise'); sparks.push({ x, y: h * .8, vy: (y - h * .8) / 33, up: 1, l: 1 }); kick(); await sl(560);
  Snd.play('boom', p); const big = Math.min(w, h * 1.6) / 380;
  burst(x, y, HUE[i], 26 + p * 60, (1.300 + p * 3.200) * big);
  if (pts >= 20) burst(x, y, HUE[i] + 45, 24, 1.2 * big);
  if (pts >= 50) { Snd.play('yacht'); for (let k = 0; k < 7; k++) { await sl(130); burst(w * (.1 + Math.random() * .8), h * (.1 + Math.random() * .35), Math.random() * 360, 44, 2.6 * big) } }
}

// ---- 進行の土台 ----
let gen = 0, G = null, cur = null, host = true, send = null, conns = [], chain = Promise.resolve(), clock = 0;
const STOP = Symbol('stop');
const sl = ms => new Promise((r, j) => { const g = gen; setTimeout(() => g === gen ? r() : j(STOP), ms) });
const safe = p => p.catch(e => { if (e !== STOP) { console.error(e); throw e } });
const queue = f => { const g = gen; chain = chain.then(() => g === gen ? f() : 0).catch(e => { if (e !== STOP) console.error(e) }) };
const cast = m => conns.forEach(c => c && c.open && c.send(m));
let level = store.get('level') ?? 1, foes = store.get('foes') ?? 2, myName = store.get('name') || '';
const seat = (k, kind, name) => ({ k, kind, name: name || LOOK[k].name, sheet: Array(12).fill(null), prize: 0 });
const pub = () => ({ round: G.round, net: G.net, seats: G.seats.map(({ k, kind, name, sheet, prize }) => ({ k, kind, name, sheet, prize })), done: G.seats.map((_, i) => !!(G.picks && G.picks[i])) });

function startSolo() { host = true; conns = []; G = { me: 0, round: 1, level, net: false, seats: [seat(0, 'me', 'あなた'), ...Array.from({ length: foes }, (_, i) => seat(i + 1, 'cpu'))] }; screenGame(); hostRound() }
function resume(s) { host = true; conns = []; G = s.G; level = G.level; screenGame(); hostRound(s.cur) }

function hostRound(saved) {
  G.picks = G.seats.map(s => s.kind === 'cpu' ? Rule.cpuTurn(s.sheet, G.net ? 1 : G.level) : null);
  cast({ t: 'round', G: pub() }); beginTurn(saved);
  if (G.net) { const r = G.round, g = gen; setTimeout(() => { if (g === gen && G.round === r) G.seats.forEach((s, i) => { if (!G.picks[i] && s.kind === 'net') submit(i, Rule.cpuTurn(s.sheet, 1)) }) }, 100000); G.seats.forEach((s, i) => s.away && awayPick(i)) }
}
function awayPick(i) { const r = G.round, g = gen; setTimeout(() => { if (g === gen && G.round === r && G.seats[i].away && !G.picks[i]) submit(i, Rule.cpuTurn(G.seats[i].sheet, 1)) }, 12000) }
function submit(i, p) {
  if (!G || !G.picks || G.picks[i] || G.over) return;
  if (!p || !Array.isArray(p.dice) || p.dice.length !== 5 || !p.dice.every(d => Number.isInteger(d) && d > 0 && d < 7) || !Number.isInteger(p.cat) || p.cat < 0 || p.cat > 11 || G.seats[i].sheet[p.cat] != null) return;
  G.picks[i] = { dice: [...p.dice], cat: p.cat }; const done = G.picks.map(Boolean); cast({ t: 'done', done }); G.done = done; people();
  if (done.every(Boolean)) { const rev = Rule.resolve(G.seats, G.picks); G.picks = null; rev.G = pub(); G.last = rev; cast({ t: 'reveal', rev }); if (!G.net) store.set('save', null); queue(async () => { await reveal(rev); if (G.round >= ROUNDS) return finish(); await sl(350); G.round++; hostRound() }) }
}

// ---- 対戦画面 ----
const spk = () => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/>${Snd.on ? '<path d="M16.500 9q2 3 0 6M19.500 6.500q4 5.500 0 11"/>' : '<path d="M17 9.500l5 5M22 9.500l-5 5"/>'}</svg>`;
function bindSnd(b) { b.innerHTML = spk(); b.onclick = () => { Snd.toggle(); b.innerHTML = spk(); b.setAttribute('aria-pressed', Snd.on) } }
function screenGame() {
  app.innerHTML = `<div id="game"><div id="top"><b class="d" id="rd"></b><span id="tm"></span><button class="q" id="snd" aria-label="音"></button><button class="q" id="help" aria-label="ルール">?</button></div>
  <div id="ppl"></div><div id="sc">${board()}<canvas id="fw"></canvas></div>
  <div id="pan"><div id="msg" aria-live="polite"></div><div id="dice">${[0, 1, 2, 3, 4].map(i => `<button class="die" data-i="${i}"></button>`).join('')}</div>
  <div id="cards">${CATS.map((c, i) => `<button class="cd" data-c="${i}"></button>`).join('')}</div><div id="bn"></div><div id="act"><button class="b h" id="hint">おすすめ</button><button class="b" id="roll"></button><button class="b r" id="ok"></button></div></div></div>`;
  $('#tks').innerHTML = G.seats.map((s, i) => token(s.k, i)).join(''); G.seats.forEach((s, i) => place(i, Math.floor(Math.max(0, Rule.total(s)) / STEP)));
  bindSnd($('#snd')); $('#help').onclick = () => rules(true);
  document.querySelectorAll('.die').forEach(b => b.onclick = () => keep(+b.dataset.i)); document.querySelectorAll('.cd').forEach(b => b.onclick = () => choose(+b.dataset.c));
  $('#roll').onclick = roll; $('#ok').onclick = decide; $('#hint').onclick = hint;
  turnDice(); people();
}
function people() {
  const p = $('#ppl'); if (!p) return;
  p.innerHTML = G.seats.map((s, i) => `<button style="--c:${LOOK[s.k].c}" data-i="${i}" class="${G.done && G.done[i] ? 'ok' : ''}" aria-label="${esc(s.name)}の表を見る">${face(s.k)}<span>${esc(s.name)}<b class="d">${G.shown ? G.shown[i] : Rule.total(s)}</b></span></button>`).join('');
  p.querySelectorAll('button').forEach(b => b.onclick = () => sheet(+b.dataset.i));
}
function beginTurn(saved) {
  G.done = G.picks ? G.picks.map((p, i) => G.seats[i].kind === 'cpu') : G.done || []; G.shown = null; cur = saved || { dice: [1, 2, 3, 4, 5], keep: Array(5).fill(false), left: 3 }; cur.sel = null; cur.open = true; cur.busy = false; G.at = Date.now();
  $('#rd').textContent = `${G.round} / ${ROUNDS}回目`; if (saved) turnDice(); save(); people(); paint();
  clearInterval(clock); $('#tm').textContent = '';
  if (G.net) clock = setInterval(() => { const s = 80 - Math.floor((Date.now() - G.at) / 1000); if (!cur || !cur.open) return $('#tm') && ($('#tm').textContent = ''); if (s <= 20 && $('#tm')) { $('#tm').textContent = `あと${Math.max(0, s)}秒`; if (s === 20) Snd.play('warn') } if (s <= 0) { if (cur.left === 3) cur.dice = cur.dice.map(Rule.die); cur.sel ??= Rule.bestCat(G.seats[G.me].sheet, cur.dice); cur.left = 0; cur.busy = false; Dice3D.stop(); turnDice(); decide() } }, 500);
}
function save() { if (!G.net) store.set('save', { G: { ...G, picks: null, done: null, shown: null }, cur: { dice: cur.dice, keep: cur.keep, left: cur.left } }) }
// 置き場のサイコロをかき直す。hide=いまころがっていて、置き場にはない番号
function turnDice(hide = []) { document.querySelectorAll('.die').forEach((b, i) => { const v = cur ? cur.dice[i] : i + 1, k = !!cur && cur.left < 3 && cur.keep[i]; b.replaceChildren(...(hide[i] ? [] : [Dice3D.still(v, k ? 'gold' : 'white')])); b.setAttribute('aria-label', `サイコロ ${v}`) }) }
async function doRoll() {
  if (!cur.open || cur.busy || !cur.left || cur.left < 3 && cur.keep.every(Boolean)) return;
  Snd.unlock(); cur.busy = true; cur.sel = null; const first = cur.left === 3, move = cur.keep.map(k => first || !k); cur.left--; cur.dice = cur.dice.map((d, i) => move[i] ? Rule.die() : d); save();
  paint(); turnDice(move); const c = cur, el = [...document.querySelectorAll('.die')], sc = $('#sc').getBoundingClientRect(), pan = $('#dice').getBoundingClientRect(), h = Math.min(300, pan.bottom - sc.top);
  const set = c.dice.map((v, i) => ({ v, to: el[i], i })).filter(d => move[d.i]);
  await Dice3D.throw({ dice: set, area: { x: Math.max(sc.left, innerWidth / 2 - 280), y: pan.bottom - h, w: Math.min(innerWidth, 560), h: h - 34 }, size: 62, onland: j => { const d = set[j]; if (c === cur && d.to.isConnected) d.to.replaceChildren(Dice3D.still(d.v)) } });
  if (c !== cur || !c.open) return; c.busy = false; turnDice();
  if (new Set(c.dice).size === 1) Snd.play('prize'); paint();
}
const roll = () => safe(doRoll());
function keep(i) { if (!cur.open || cur.busy || cur.left === 3 || !cur.left) return; cur.keep[i] = !cur.keep[i]; Snd.play(cur.keep[i] ? 'keep' : 'free'); save(); turnDice(); paint() }
function choose(c) { if (!cur.open || cur.busy || G.seats[G.me].sheet[c] != null) return; cur.sel = cur.sel === c ? null : c; Snd.play('tap'); paint() }
function hint() {
  if (!cur.open || cur.busy || cur.left === 3) return; Snd.unlock(); const s = G.seats[G.me].sheet;
  if (cur.left) { cur.keep = Rule.bestKeep(Rule.plan(s), cur.dice, cur.left); if (cur.keep.every(Boolean)) cur.sel = Rule.bestCat(s, cur.dice) } else cur.sel = Rule.bestCat(s, cur.dice);
  Snd.play('keep'); save(); turnDice(); paint();
}
function decide() {
  if (!cur.open || cur.busy || cur.left === 3 || cur.sel == null) return; cur.open = false; Snd.play('lock');
  const p = { dice: cur.dice, cat: cur.sel }; G.done[G.me] = true; people(); paint(); host ? submit(G.me, p) : send({ t: 'pick', round: G.round, p });
}
function paint() {
  const s = G.seats[G.me].sheet, rolled = cur.left < 3, vis = rolled && !cur.busy, n = cur.keep.filter(Boolean).length;
  $('#dice').classList.toggle('off', !rolled); document.querySelectorAll('.die').forEach((b, i) => { b.classList.toggle('k', rolled && cur.keep[i]); b.setAttribute('aria-pressed', cur.keep[i]) });
  document.querySelectorAll('.cd').forEach((b, c) => {
    const used = s[c] != null, v = used ? s[c] : vis && cur.open ? Rule.score(c, cur.dice) : null, sel = cur.sel === c;
    b.className = 'cd' + (used ? ' u' : sel ? ' s' : v ? (c > 6 ? ' g' : '') : ' z'); b.innerHTML = `${CATS[c].name}<b>${v ?? '・'}</b>`; b.disabled = used; b.setAttribute('aria-label', `${CATS[c].name} ${used ? '使用ずみ' : ''} ${v ?? ''}`);
  });
  const u = Rule.upper(s); $('#bn').innerHTML = `上の段の合計 ${u}/${BONUS_AT}<div><i style="width:${Math.min(100, u / BONUS_AT * 100)}%"></i></div>${u >= BONUS_AT ? `+${BONUS}点ゲット!` : `とどくと+${BONUS}点`}`;
  let m, all = n === 5;
  if (!cur.open) m = '花火をセットした!<small>みんなが決めたら、いっせいに打ち上げ。</small>';
  else if (!rolled) m = 'サイコロをふろう!<small>5つのサイコロで役を作るよ。3回までふれる。</small>';
  else if (cur.busy) m = 'コロコロ…';
  else if (cur.sel != null) m = `${CATS[cur.sel].name}で${Rule.score(cur.sel, cur.dice)}点<small>${CATS[cur.sel].how}。役は1回ずつしか使えない。</small>`;
  else if (!cur.left) m = '役を1つえらぼう<small>数字は今のサイコロでもらえる点。0点でもどれか1つ使う。</small>';
  else if (n) m = `${n}つのこして、${all ? '役をえらぼう' : `あと${5 - n}つをふり直す`}<small>もう一度タップすると、のこすのをやめる。</small>`;
  else m = 'のこしたいサイコロをタップ<small>いい役ができていたら、下の役をえらんで決定してもOK。</small>';
  $('#msg').innerHTML = `<div>${m}</div>`;
  $('#roll').innerHTML = rolled ? `ふり直す<small>あと${cur.left}回</small>` : 'サイコロをふる'; $('#roll').className = 'b' + (cur.sel == null ? ' p' : ''); $('#roll').disabled = !cur.open || cur.busy || !cur.left || rolled && all;
  $('#ok').hidden = !rolled; $('#hint').hidden = !rolled; $('#hint').disabled = !cur.open || cur.busy;
  $('#ok').disabled = !cur.open || cur.busy || cur.sel == null; $('#ok').innerHTML = cur.sel == null ? '役をえらぶ' : `これで決定<small>${Rule.score(cur.sel, cur.dice)}点</small>`;
}
function banner(h, y) { $('#ban')?.remove(); if (h) { const d = document.createElement('div'); d.id = 'ban'; if (y) d.className = 'y'; d.innerHTML = h; $('#sc').append(d) } }
async function climb(i, to) {
  const e = $('#tk' + i); to = Math.min(CELLS, Math.floor(to / STEP)); let c = +e.dataset.c, n = 0;
  while (c < to) { place(i, ++c); Snd.play('step', n++); await sl(150) }
}
async function reveal(rev) {
  cur.open = false; const old = G.seats.map(s => Rule.total(s)); G.seats = rev.G.seats.map((s, i) => ({ ...G.seats[i], ...s })); G.done = [];
  // 進行役はすでに新しい点になっているので、1つ前の点に戻して見せる
  const now = G.seats.map(Rule.total), gain = i => rev.picks[i].pts + (rev.top.includes(i) ? PRIZE : 0) + (rev.bonused.includes(i) ? BONUS : 0); G.shown = now.map((t, i) => t - gain(i)); people(); paint();
  const order = rev.picks.map((p, i) => i).sort((a, b) => rev.picks[a].pts - rev.picks[b].pts);
  $('#msg').innerHTML = '<div>いっせいに打ち上げ!<small>点が高いほど大きな花火になる。</small></div>'; await sl(300);
  for (const i of order) {
    const p = rev.picks[i], s = G.seats[i];
    banner(`${face(s.k)}<span>${esc(s.name)}<br>${CATS[p.cat].name}</span><span class="d">${p.pts ? `+${p.pts}` : '0点…'}</span>`); await launch(i, p.pts); G.shown[i] += p.pts; people(); await climb(i, G.shown[i]); await sl(420);
    if (rev.bonused.includes(i)) { banner(`${face(s.k)}<span>上の段が${BONUS_AT}点に到達</span><span class="d">+${BONUS}</span>`, 1); Snd.play('prize'); G.shown[i] += BONUS; people(); await climb(i, G.shown[i]); await sl(700) }
  }
  if (rev.top.length) { banner(`${rev.top.map(i => face(G.seats[i].k)).join('')}<span>一番大きい花火!</span><span class="d">+${PRIZE}</span>`, 1); Snd.play('prize'); for (const i of rev.top) { G.shown[i] += PRIZE; people(); await climb(i, G.shown[i]) } await sl(900) }
  banner(); G.shown = null; people();
}
function finish() {
  G.over = true; RM?.over(); clearInterval(clock); store.set('save', null); const t = G.seats.map(Rule.total), r = t.map(x => 1 + t.filter(y => y > x).length), win = r[G.me] === 1, tie = win && r.filter(x => x === 1).length > 1;
  Snd.play(win ? 'win' : 'lose'); if (win) for (let k = 0; k < 6; k++) setTimeout(() => $('#fw') && burst($('#fw').clientWidth * Math.random(), $('#fw').clientHeight * (.1 + Math.random() * .4), k * 60, 40, 2.6), k * 260);
  const best = Math.max(t[G.me], store.get('best') || 0), rec = best > (store.get('best') || 0); store.set('best', best);
  open(`<h2>${tie ? '同点で1位!' : win ? 'あなたの勝ち!' : `${r[G.me]}位でした`}</h2><p>${rec ? '自分の最高点を更新!' : `自分の最高点は${best}点`}</p><div class="rank">${G.seats.map((s, i) => i).sort((a, b) => t[b] - t[a]).map(i => { const s = G.seats[i]; return `<div class="${r[i] === 1 ? 'w' : ''}"><span class="d">${r[i]}</span>${face(s.k)}<span>${esc(s.name)}<small>一番大きい花火 ${s.prize / PRIZE}回${Rule.bonus(s.sheet) ? `・上の段+${BONUS}` : ''}</small></span><span class="d">${t[i]}</span></div>` }).join('')}</div><div class="row"><button class="b" id="x1">${!RM ? 'タイトルへ' : host ? 'ほかのゲーム' : '部屋にもどる'}</button>${host ? '<button class="b p" id="x2">もう一回</button>' : ''}</div>${host ? '' : `<p style="margin-top:12px">${RM ? '次は部屋を作った人がえらぶよ。' : '部屋を作った人が「もう一回」を押すと、次が始まるよ。'}</p>`}`, true);
  $('#x1').onclick = out; if (host) $('#x2').onclick = () => { if (RM) return RM.again(); dlg.close(); if (!G.net) { gen++; return startSolo() } again() };
}
function again() { G.seats.forEach(s => { s.sheet = Array(12).fill(null); s.prize = 0 }); G.round = 1; G.over = false; screenGame(); hostRound() }

// ---- 小窓 ----
function open(h, lock) { if (dlg.open) dlg.close(); dlg.innerHTML = h; dlg.oncancel = e => lock && e.preventDefault(); dlg.showModal(); dlg.scrollTop = 0 }
function sheet(i) {
  const s = G.seats[i]; if (G.shown) return; // 発表中は結果が先に見えないようにする
  open(`<h2>${esc(s.name)}の表</h2><div class="tb">${CATS.map((c, j) => `<div><span style="display:block"><b>${c.name}</b></span><span class="n d">${s.sheet[j] ?? 'まだ'}</span></div>`).join('')}<div><b>上の段のボーナス</b><span class="n d">${Rule.bonus(s.sheet)}</span></div><div><b>一番大きい花火</b><span class="n d">${s.prize}</span></div><div><b>合計</b><span class="n d">${Rule.total(s)}</span></div></div><button class="b p" style="width:100%" id="x1">とじる</button>`); $('#x1').onclick = () => dlg.close();
}
function rules(inGame) {
  open(`<h2>遊び方</h2><p>12回ふって、合計点が一番高い人の勝ち。毎回、全員が同時にふって役を1つ使います。役は1回ずつしか使えません。</p><div class="tb">${CATS.map((c, i) => i && i < 6 ? '' : `<div><span style="display:block"><b>${i ? c.name : '1だけ〜6だけ'}</b>${i ? c.how : 'その目だけを足した点(例は「3だけ」で9点)'}</span><span>${(i ? c.ex : [3, 3, 3, 5, 1]).map(d => pip(d)).join('')}</span></div>`).join('')}</div><p><b>上の段のボーナス:</b> 「1だけ〜6だけ」の合計が${BONUS_AT}点になると+${BONUS}点。</p><p><b>一番大きい花火:</b> その回で一番高い点を出した人は+${PRIZE}点。同点なら全員もらえます。</p><p>音が出ないときは、iPhoneのマナーモードを切ってみてね。</p><div class="row">${inGame ? `<button class="b" id="x2">${RM ? '部屋にもどる' : 'タイトルへ'}</button>` : ''}<button class="b p" id="x1">とじる</button></div>`);
  $('#x1').onclick = () => dlg.close(); if (inGame) $('#x2').onclick = out;
}

// ---- タイトル ----
function home() {
  gen++; chain = Promise.resolve(); clearInterval(clock); Net.close(); conns = []; send = null; if (dlg.open) dlg.close(); const sv = store.get('save');
  G = { seats: LOOK.map((_, k) => seat(k, 'cpu')) };
  app.innerHTML = `<div class="home"><div class="art"><h1>ドドンとダイス花火</h1>${board()}<canvas id="fw"></canvas></div><div class="go">
  <div class="three"><div><svg viewBox="0 0 116 92">${[[8, 24, 3], [62, 16, 3]].map(([x, y, n]) => pip(n).replace('<svg', `<svg x="${x}" y="${y}" width="46" height="46"`)).join('')}</svg><span><b>ふる</b> 3回まで。のこしたい目はタップでキープ</span></div><div><svg viewBox="0 0 116 92"><rect x="16" y="14" width="84" height="64" rx="12" fill="#fff" stroke="#33133f" stroke-width="5"/><text x="58" y="42" text-anchor="middle" font-size="23" font-weight="800" fill="#33133f">5連番</text><text x="58" y="69" text-anchor="middle" font-size="26" font-weight="800" fill="#e33d2e">30</text></svg><span><b>役をえらぶ</b> 同じ目や続きの数字で点になる</span></div><div><svg viewBox="0 0 116 92">${[...Array(12).keys()].map(i => { const a = i * .5236; return `<path d="M${58 + 14 * Math.cos(a)} ${46 + 14 * Math.sin(a)}L${58 + 36 * Math.cos(a)} ${46 + 36 * Math.sin(a)}" stroke="${i % 2 ? '#ffd13b' : '#fff'}" stroke-width="7" stroke-linecap="round"/>` }).join('')}</svg><span><b>いっせいに打ち上げ</b> 点のぶんだけ石段をのぼる</span></div></div>
  ${sv ? '<div class="row"><button class="b r" id="cont">つづきから</button></div>' : ''}
  <p><b>コンピューターの人数</b></p><div class="seg" id="sf">${[1, 2, 3].map(n => `<button data-v="${n}">${n}人</button>`).join('')}</div><p><b>強さ</b></p><div class="seg" id="sl">${['よわい', 'ふつう', 'つよい'].map((n, i) => `<button data-v="${i}">${n}</button>`).join('')}</div>
  <div class="row"><button class="b p" id="go">コンピューターと対戦</button></div><div class="row">${Net.ok() ? '<button class="b" id="net">友だちとネット対戦</button>' : ''}<button class="b" id="how">くわしい遊び方</button></div></div></div>`;
  $('#tks').innerHTML = G.seats.map((s, i) => token(s.k, i)).join(''); [3, 8, 13, 19].forEach((c, i) => place(i, c));
  const seg = (id, get, set) => { const f = () => $(id).querySelectorAll('button').forEach(b => { b.classList.toggle('on', +b.dataset.v === get()); b.setAttribute('aria-pressed', +b.dataset.v === get()) }); $(id).querySelectorAll('button').forEach(b => b.onclick = () => { set(+b.dataset.v); Snd.unlock(); Snd.play('tap'); f() }); f() };
  seg('#sf', () => foes, v => store.set('foes', foes = v)); seg('#sl', () => level, v => store.set('level', level = v));
  $('#go').onclick = () => { Snd.unlock(); gen++; startSolo() }; $('#how').onclick = () => rules(); if (sv) $('#cont').onclick = () => { Snd.unlock(); gen++; resume(sv) }; if (Net.ok()) $('#net').onclick = () => { Snd.unlock(); lobby() };
  safe((async () => { for (let k = 0; ; k++) { const c = $('#fw'); burst(c.clientWidth * (.12 + Math.random() * .76), c.clientHeight * (.1 + Math.random() * .3), k * 67, 40, 2.2); await sl(900) } })());
}

// ---- ネット対戦 ----
const RM = Net.room, out = () => { if (!RM) return home(); if (dlg.open) dlg.close(); RM.exit() };
const clean = s => String(s ?? '').trim().slice(0, 6) || 'ゲスト';
function lobby(note) {
  gen++; Net.close(); const q = /^\d{5}$/.test(new URLSearchParams(location.search).get('room') || '') ? new URLSearchParams(location.search).get('room') : '';
  open(`<h2>友だちとネット対戦</h2>${note ? `<p><b>${esc(note)}</b></p>` : ''}<p>なまえ(6文字まで)</p><input id="nm" maxlength="6" value="${esc(myName)}" autocomplete="off"><p style="margin-top:14px"><b>部屋を作る人</b></p><button class="b p" style="width:100%" id="mk">部屋を作る</button><p style="margin-top:16px"><b>部屋に入る人</b></p><div class="row"><input id="cdn" inputmode="numeric" maxlength="5" placeholder="5けたの番号" value="${q}" autocomplete="off"><button class="b" id="en">入る</button></div><button class="b" style="width:100%;margin-top:14px" id="x1">もどる</button>`, true);
  $('#x1').onclick = home; const nm = () => store.set('name', myName = clean($('#nm').value)); $('#mk').onclick = () => { nm(); safe(make()) }; $('#en').onclick = () => { nm(); const c = $('#cdn').value.replace(/[\uff10-\uff19]/g, x => String.fromCharCode(x.charCodeAt(0) - 65248)).trim(); /^\d{5}$/.test(c) ? safe(enter(c)) : lobby('番号は5けたの数字だよ') };
}
function begin(ppl, cpus) {
  conns = ppl.map(p => p.c || null); G = { me: 0, round: 1, net: true, seats: [...ppl.map((p, i) => ({ ...seat(i, i ? 'net' : 'me', p.name), away: i > 0 && !p.c?.open })), ...Array.from({ length: cpus }, (_, i) => seat(ppl.length + i, 'cpu'))] }; ppl.forEach((p, i) => i && p.c?.open && p.c.send({ t: 'start', me: i, G: pub() })); screenGame(); hostRound()
}
function hostMsg(ppl, list, c, d) {
  if (!d || typeof d !== 'object') return;
  if (d.t === 'hi') {
    const i = ppl.findIndex((p, j) => j && p.id === d.id);
    if (i > 0) { const o = ppl[i].c; ppl[i].c = c; if (o && o !== c) o.close(); if (G) { conns[i] = c; G.seats[i].away = false; c.send({ t: 'start', me: i, G: pub() }); if (G.picks) c.send({ t: 'round', G: pub() }); else if (G.last && (G.over || G.round >= ROUNDS)) c.send({ t: 'reveal', rev: G.last }) } else list(); return }
    if (G || ppl.length > 3) return c.send({ t: 'no', why: G ? 'もう始まっている部屋だよ' : 'この部屋は満員だよ' });
    ppl.push({ name: clean(d.name), id: String(d.id), c }); Snd.play('keep'); list();
  }
  if (d.t === 'pick' && G) { const i = conns.indexOf(c); if (i > 0 && d.round === G.round) submit(i, d.p) }
}
function hostLeave(ppl, list, c) { const i = ppl.findIndex(p => p.c === c); if (i < 1) return; if (!G) { ppl.splice(i, 1); list() } else { G.seats[i].away = true; if (G.picks && !G.picks[i]) awayPick(i) } }
// ゲーム広場の部屋から始まったとき。全員の画面が開いたら始める(来ない人の席は、来るまでコンピューターが代わる)
function roomGame() {
  app.innerHTML = '<div class="home"><div class="go" style="flex:1"><h2>みんなの準備を待っているよ…</h2></div></div>'; host = RM.host; G = null;
  if (!host) { send = RM.up; const g = gen; return RM.start({ up() { send({ t: 'hi' }) }, msg: d => guestMsg(g, d), down() { } }) }
  const ppl = RM.ppl.map(p => ({ name: clean(p.name), id: p.id, c: null })), go = late => { if (G || !late && !ppl.every((p, i) => !i || p.c)) return; clearTimeout(t); begin(ppl, RM.cpus) }, t = setTimeout(go, 9000, true);
  RM.start({ msg(c, d) { if (d.t === 'hi') d.id = c.id; hostMsg(ppl, go, c, d) }, down(c) { if (G) return hostLeave(ppl, go, c); const p = ppl.find(p => p.c === c); if (p) p.c = null } }); go();
}
async function make() {
  const g = gen; open('<h2>部屋を作っています…</h2><button class="b" id="x1">やめる</button>', true); $('#x1').onclick = home;
  let ppl = [{ name: myName }], cpus = 0, code; host = true; conns = []; G = null;
  const list = () => { const names = ppl.map(p => p.name); ppl.forEach((p, i) => i && p.c.open && p.c.send({ t: 'lobby', names })); if (G) return; const max = 4 - ppl.length; cpus = Math.min(cpus, max);
    open(`<h2>部屋の番号</h2><div class="code d">${code}</div><p>友だちに番号かリンクを送ってね。</p><button class="b" style="width:100%" id="cp">入るためのリンクをコピー</button><div class="rank">${ppl.map((p, i) => `<div><span class="d">${i + 1}</span>${face(i)}<span>${esc(p.name)}</span></div>`).join('')}</div><p>コンピューターを足す: ${cpus}人 <button class="b" id="cm">−</button> <button class="b" id="cu">+</button></p><div class="row"><button class="b" id="x1">やめる</button><button class="b p" id="st" ${ppl.length + cpus < 2 ? 'disabled' : ''}>はじめる</button></div>`, true);
    $('#x1').onclick = home; $('#cm').onclick = () => { cpus = Math.max(0, cpus - 1); list() }; $('#cu').onclick = () => { cpus = Math.min(max, cpus + 1); list() };
    $('#cp').onclick = () => { const u = `${location.origin}${location.pathname}?room=${code}`; navigator.clipboard.writeText(u).then(() => $('#cp').textContent = 'コピーしたよ!', () => $('#cp').textContent = u) };
    $('#st').onclick = () => { dlg.close(); begin(ppl, cpus) } };
  try {
    code = await Net.host({
      msg: (c, d) => hostMsg(ppl, list, c, d), leave: c => hostLeave(ppl, list, c)
    });
    if (g !== gen) return; list();
  } catch (e) { if (g === gen) lobby(e.message) }
}
function guestMsg(g, d, code) {
  if (g !== gen) return;
  if (d.t === 'no') lobby(d.why);
  if (d.t === 'lobby' && !G) { open(`<h2>部屋 ${code}</h2><p>部屋を作った人が始めるのを待っています。</p><div class="rank">${d.names.map((n, i) => `<div><span class="d">${i + 1}</span>${face(i)}<span>${esc(n)}</span></div>`).join('')}</div><button class="b" id="x1">やめる</button>`, true); $('#x1').onclick = home }
  if (d.t === 'start' && !G) { dlg.close(); G = { ...d.G, me: d.me }; screenGame() }
  if (d.t === 'round') queue(() => { const same = cur && G.round === d.G.round && !G.over && G.live; if (same) { G.done = d.G.done; people(); if (!cur.open && !d.G.done[G.me]) send({ t: 'pick', round: G.round, p: { dice: cur.dice, cat: cur.sel } }); return } if (G.over || dlg.open && d.G.round === 1) dlg.close(); const fresh = G.over; G = { ...d.G, me: G.me, live: true }; if (fresh) screenGame(); else G.seats.forEach((s, i) => place(i, Math.floor(Rule.total(s) / STEP))); const done = d.G.done; beginTurn(); if (done[G.me]) { cur.open = false; paint() } G.done = done; people() });
  if (d.t === 'done') queue(() => { G.done = d.done; people() });
  if (d.t === 'reveal') queue(async () => { if (G.over) return; G.live = false; await reveal(d.rev); if (G.round >= ROUNDS) finish() });
}
async function enter(code) {
  const g = gen; open('<h2>部屋に入っています…</h2><button class="b" id="x1">やめる</button>', true); $('#x1').onclick = home; host = false; G = null;
  const id = Math.random().toString(36).slice(2) + Date.now().toString(36);
  try {
    send = await Net.join(code, { t: 'hi', id, name: myName }, {
      msg: d => guestMsg(g, d, code),
      lost(dead) { if (g !== gen) return; if (dead) return lobby('部屋との通信が切れてしまいました'); if (G && $('#msg')) banner('<span>&nbsp;つなぎ直しています…</span>', 1) },
      back() { if (g === gen && G) banner() }
    });
  } catch (e) { if (g === gen) lobby(e.message) }
}

const start = () => { if (RM) return roomGame(); home(); if (Net.ok() && /[?&]room=\d{5}/.test(location.search)) lobby() };
start();
}
