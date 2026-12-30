// 画面。ルールは game.js、絵は art.js、音は sound.js。
{
  const HUB = (() => { try { return window.parent !== window && window.parent.Hiroba || null } catch { return null } })(), RM = HUB && HUB.enter(window); let ME = 0, T = null, evs = []; // T=友だちの部屋の卓、ME=自分の席
  const $ = id => document.getElementById(id), { S, gem, meeple, face, svg, at, K, st } = Art, HOT = window.claude?.hot;
  const WHO = [{ n: 'あなた', c: '#e2402c' }, { n: 'ビビル', c: '#3f8fe0', m: 'chicken' }, { n: 'ガメツ', c: '#9a4fc4', m: 'greedy' }, { n: 'ヌケル', c: '#3f9b4b', m: 'sneaky' }, { n: 'フツー', c: '#d98a1c', m: 'normal' }, { n: 'マアマ', c: '#8a6a5a', m: 'normal' }];
  const MN = { slime: 'スライム', bat: 'コウモリ', ghost: 'おばけ', mimic: 'ニセ宝箱', dragon: 'ドラゴン' };
  let g, ppl, plans, run = 0, fast = 1, stage = '', size = 4, seen = {}, tag = [];
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const wait = (ms, r = run) => new Promise((ok, no) => setTimeout(() => r === run ? ok() : no('stop'), ms * fast));

  // ---- 盤面 ----
  const px = i => { const r = i >> 2, c = i % 4; return [62 + 92 * (r % 2 ? 3 - c : c), 172 + 104 * r] };
  const seat = (i, k) => { if (k < 0) return [150 + i * 40, 58]; const [x, y] = px(k), n = g.n, d = Math.min(19, 76 / n); return [x + (i - (n - 1) / 2) * d, y + 58] };
  function wave(y, col) { let d = `M-900 ${y}`, s = y; for (let x = -900; x < 1400; x += 50) { s = (s * 73 + 41) % 97; d += `L${x + 25} ${y + s / 6 - 8}L${x + 50} ${y}` } return `<path d="${d}V2000H-900z" fill="${col}"/>` }
  function board() {
    let q = 7; const r = () => (q = (q * 16807) % 2147483647) / 2147483647, rows = [['#7d4327', '#955532'], ['#5c5560', '#736b78'], ['#27595f', '#35727a'], ['#5b2433', '#743145'], ['#a5341f', '#cf5122']];
    let h = `<rect x="-900" y="-400" width="2300" height="520" fill="#8ad4e3"/><path d="M-900 96Q-500 10-150 84Q60 20 240 80Q420 6 700 74Q1000 20 1400 96z" fill="#5fb6c4"/>`;
    h += wave(92, '#5c9e3d') + rows.map(([a], i) => wave(i ? 118 + i * 156 : 112, a)).join('');
    rows.forEach(([, b], i) => { for (let k = 0; k < 60; k++) h += `<rect x="${(-700 + r() * 1800) | 0}" y="${(134 + i * 156 + r() * 130) | 0}" width="${10 + r() * 22 | 0}" height="${8 + r() * 8 | 0}" rx="3" fill="${b}"/>` });
    const P = [...Array(28).keys()].map(px), line = `M62 70V172` + P.map(p => `L${p}`).join('');
    h += `<path d="${line}" fill="none" stroke="${K}" stroke-width="98" stroke-linejoin="round" stroke-linecap="round" opacity=".45"/><path d="${line}" fill="none" stroke="#35201c" stroke-width="88" stroke-linejoin="round" stroke-linecap="round"/><rect x="8" y="-20" width="108" height="112" fill="#8ad4e3"/><path d="M12 96C10 44 34 30 62 30s52 14 50 66z" fill="#8b7f78" ${st}/><path d="M26 118V88c0-26 14-38 36-38s36 12 36 38v30z" fill="#35201c"/><path d="M14 78l14-6 6-16 18-6M92 54l10 14" fill="none" ${st} opacity=".5"/>`;
    h += `<path d="${line}" fill="none" stroke="#d9a35f" stroke-width="5" stroke-dasharray="3 13" stroke-linecap="round" opacity=".6"/>`;
    h += P.map(([x, y]) => `<rect x="${x - 37}" y="${y - 37}" width="74" height="74" rx="11" fill="#4b3029" stroke="#8a6350" stroke-width="2.5" stroke-dasharray="7 6"/>`).join('');
    h += `<path d="M122 92l30-54 30 54z" transform="translate(206 -2)" fill="#f0c048" ${st}/><path d="M144 90l9-32 10 32z" transform="translate(205 0)" fill="${K}"/>`;
    // 壁のたいまつ・しずく・草。たいまつは道の段と段のあいだに置く
    for (let r = 0; r < 7; r++) for (const x of [108, 292]) h += `<g transform="translate(${x} ${222 + r * 104})"><circle r="52" fill="url(#tg)" class="tl"/><path d="M-4 4h8l-2 17h-4z" fill="#8a5a34" stroke="${K}" stroke-width="2.5" stroke-linejoin="round"/><g class="fl" style="animation-delay:${-(r * .37 + x * .01)}s"><path d="M0-17C5-9 9-5 8 1 7 7-7 7-8 1-9-4-3-7 0-17z" fill="#ff8a2e" stroke="${K}" stroke-width="2.2" stroke-linejoin="round"/><path d="M0-7C3-3 4 0 3 3 2 5-2 5-3 3-4 0-2-3 0-7z" fill="#ffe27a"/></g></g>`;
    for (let i = 0; i < 9; i++) h += `<path class="dr" style="animation-delay:${-i * .83}s" d="M0-6C3-1 4 1 4 3a4 4 0 0 1-8 0c0-2 1-4 4-9z" transform="translate(${(i * 131) % 400} ${150 + (i * 217) % 700})" fill="#7fd0e6"/>`;
    h = `<defs><radialGradient id="tg"><stop stop-color="#ffcf6b" stop-opacity=".62"/><stop offset=".45" stop-color="#ff8a3a" stop-opacity=".22"/><stop offset="1" stop-color="#ff7a2a" stop-opacity="0"/></radialGradient></defs>` + h;
    $('bg').innerHTML = h;
  }
  let W = 400, H = 330;
  function fit() { const b = $('view').getBoundingClientRect(); if (!b.width) return; W = Math.max(400, 330 * b.width / b.height); H = W * b.height / b.width; $('world').setAttribute('viewBox', `${200 - W / 2} 0 ${W} ${H}`); look() }
  let focus = -1; const look = (k = focus) => { focus = k; const y = k < 0 ? -34 : Math.max(-34, px(k)[1] - H * .66); $('cam').style.transform = `translateY(${-y}px)` };
  const viewer = new ResizeObserver(fit);

  const gk = v => v < 6 ? 'a' : v < 12 ? 'b' : 'c';
  function tile(c, i, cls = '') {
    const [x, y] = px(i); let f, body;
    if (c.t === 'gem') { f = '#fff3d9'; body = at(gem(gk(c.v)), -33, -34, .56) + `<text x="17" y="-7" text-anchor="middle" font-size="27" font-family="RocknRoll One,sans-serif" fill="${K}">${c.v}</text>` + [...Array(Math.min(6, c.left)).keys()].map(k => at(gem(gk(c.v)), -32 + k * 11, 3, .19)).join('') }
    else if (c.t === 'crown') { f = c.taken ? '#a89580' : '#ffe58a'; body = c.taken ? '' : at(S.crown, -27, -33, .9) }
    else { f = c.bust ? '#e2402c' : { slime: '#bdeedd', bat: '#dfc8f2', ghost: '#8f9fd6', mimic: '#f0d3a4', dragon: '#ffc9a3' }[c.k]; body = `<g class="mo">${at(S[c.k], -29, -34, .96)}</g>` }
    return `<g transform="translate(${x} ${y})">${cls.includes('new') ? `<g class="back"><rect x="-38" y="-33" width="76" height="76" rx="11" fill="${K}"/><rect x="-38" y="-38" width="76" height="76" rx="11" fill="#8b7f78" stroke="${K}" stroke-width="3"/><path d="M-22-20l14 6 4 14M10-24l-6 12 18 10M-20 18l16-8 8 16" fill="none" stroke="#6a5f59" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><text y="12" text-anchor="middle" font-size="38" font-family="RocknRoll One,sans-serif" fill="#fff3d9" stroke="${K}" stroke-width="6" paint-order="stroke">？</text></g>` : ''}<g class="tile ${cls}"><rect x="-38" y="-33" width="76" height="76" rx="11" fill="${K}"/><rect x="-38" y="-38" width="76" height="76" rx="11" fill="${f}" stroke="${K}" stroke-width="3"/>${body}</g></g>`;
  }
  const tiles = cls => $('tiles').innerHTML = g.path.map((c, i) => tile(c, i, i === g.path.length - 1 ? cls : '')).join('');
  const pc = i => $('pcs').children[i];
  function put(i, k, c = '') { const [x, y] = seat(i, k), e = pc(i); e.setAttribute('class', 'pc ' + c); e.style.transform = `translate(${x - 14}px,${y - 34}px)` }
  function pieces(k) { $('pcs').innerHTML = ppl.map((p, i) => `<g class="pc"><g><g transform="scale(.76)">${meeple(p.c, p.w)}</g></g></g>`).join(''); ppl.forEach((_, i) => put(i, g.inside[i] ? k : -1)) }
  async function goHome(i, from) { for (let k = from; k >= 0; k -= 1) { put(i, k, 'run'); await wait(75) } put(i, -1, 'run') }
  function throwGems(c, i) {
    const [x, y] = px(i); if (still) return;
    const L = ppl.flatMap((_, j) => g.inside[j] ? Array(Math.min(4, c.each)).fill(j) : []); $('fx').innerHTML = L.map(() => `<g>${at(gem(gk(c.v)), 0, 0, .27)}</g>`).join('') + `<g class="tw" style="transform-origin:${x}px ${y}px"><path d="M${x} ${y - 62}l5 19 19 5-19 5-5 19-5-19-19-5 19-5z" fill="#fff" opacity=".9"/></g>`;
    L.forEach((j, n) => { const [a, b] = seat(j, i), dx = (n - (L.length - 1) / 2) * 13; $('fx').children[n].animate([{ transform: `translate(${x - 9}px,${y - 14}px) scale(.3)` }, { transform: `translate(${x - 9 + dx}px,${y - 66 - n % 3 * 9}px) scale(1.25) rotate(${dx}deg)`, offset: .42, easing: 'ease-in-out' }, { transform: `translate(${a - 7}px,${b - 16}px) scale(.7)`, opacity: 1, offset: .94 }, { transform: `translate(${a - 7}px,${b - 14}px) scale(.2)`, opacity: 0 }], { duration: 760, delay: n * 38, fill: 'both', easing: 'ease-out' }) });
  }
  // 全滅: 天井から岩が落ちてくる
  function rocks() { if (still) return; const v = $('view'), H2 = v.clientHeight; for (let i = 0; i < 16; i++) { const e = document.createElement('i'), s = 16 + Math.random() * 34; e.className = 'rk2'; e.style.cssText = `left:${Math.random() * 100}%;width:${s}px;height:${s * .8}px;border-radius:${30 + Math.random() * 30}% ${40 + Math.random() * 25}% ${28 + Math.random() * 30}% 44%`; v.append(e); e.animate([{ transform: `translateY(-60px) rotate(0)` }, { transform: `translateY(${H2 - s}px) rotate(${200 + Math.random() * 200}deg)`, offset: .62, easing: 'ease-out' }, { transform: `translateY(${H2 - s - 26}px) rotate(${420}deg)`, offset: .78, easing: 'ease-in' }, { transform: `translateY(${H2 + 40}px) rotate(500deg)` }], { duration: 900 + Math.random() * 500, delay: Math.random() * 420, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'both' }).onfinish = () => e.remove() } }

  // ---- 表示 ----
  const pct = () => Math.round(Game.risk(g) * 100);
  function bars(up = []) {
    $('rd').textContent = `探検 ${Math.max(1, g.round)} / ${Game.ROUNDS}`;
    const on = new Set(g.path.filter(c => c.t === 'mon').map(c => c.k)), p = g.live ? pct() : 0; Snd.heat(p / 100);
    $('dg').innerHTML = Game.MON.map(k => `<span class="m ${on.has(k) ? 'on' : ''}" role="img" aria-label="${MN[k]}${on.has(k) ? ' 1回出た' : ''}">${svg(k)}</span>`).join('') + `<span id="rk" class="${p >= 15 ? 'hot' : ''}">次で全滅<b>${p}%</b></span>`;
    $('ppl').className = g.n > 4 ? 'many' : 'few';
    $('ppl').innerHTML = ppl.map((p, i) => `<div style="--c:${p.c}" class="${g.inside[i] || !g.live ? '' : 'out'} ${up.includes(i) ? 'up' : ''}"><span class="f">${face(p.c, p.w)}</span><span class="nm">${p.n}</span><span class="ct"><span>${svg('bag')}${g.bag[i] || 0}</span><span>${svg('chest')}${g.chest[i]}</span></span>${tag[i] ? `<i class="${tag[i][1]}">${tag[i][0]}</i>` : ''}</div>`).join('');
  }
  const say = (b, s = '') => $('msg').innerHTML = `<b>${b}</b>${s && `<span>${s}</span>`}`;
  function acts(list) {
    $('act').innerHTML = list.map(([t, s, c]) => `<button class="${c}">${t}${s && `<small>${s}</small>`}</button>`).join('');
    [...$('act').children].forEach((b, i) => b.onclick = () => { Snd.unlock(); Snd.play('tap'); list[i][3]() });
  }
  const once = (k, a, b) => seen[k] ? b : (seen[k] = 1, a);

  // ---- 進行 ----
  function newGame(n) {
    run++; fast = 1; seen = {}; tag = []; size = n; g = Game.create(n);
    const cpu = [1, 2, 3, 4, 5].sort(() => Math.random() - .5).slice(0, n - 1).sort(); ppl = [0, ...cpu].map(w => ({ ...WHO[w], w }));
    $('start').hidden = $('end').hidden = true; explore();
  }
  const flow = f => (...a) => f(...a).catch(e => { if (e !== 'stop') console.error(e) });
  const explore = flow(async () => {
    if (T) g = (await pull('round')).g; else { Game.startRound(g); plans = ppl.map(p => p.m && Game.makePlan(p.m)) } fast = 1; tag = []; stage = '';
    tiles(''); pieces(-1); fit(); look(-1); bars(); acts([]); Snd.play('start');
    say(`${g.round === Game.ROUNDS ? '最後' : `${g.round}回目`}の探検だ！`, g.round === 1 ? 'みんなで洞くつに入るよ' : g.round === Game.ROUNDS ? 'これで勝負が決まるよ' : `王冠は、いま${g.crownStock}個かくれているよ`);
    await wait(1500); await step();
  });
  async function step() {
    const fl = T && await pull('flip'), k = g.path.length, before = g.bag.slice(); tag = []; acts([]); look(k); bars();
    ppl.forEach((_, i) => g.inside[i] && put(i, k, 'hop')); Snd.play('step'); await wait(430);
    const m = Game.count(g), c = T ? fl.c : Game.flip(g); if (T) g = fl.g; Snd.play('flip'); tiles('new' + (c.bust ? ' bad' : '')); await wait(420);
    if (c.bust) return bust(c, before);
    if (c.t === 'gem') {
      Snd.play('gem', c.v); throwGems(c, k); bars(ppl.map((_, i) => i).filter(i => g.inside[i] && c.each));
      const l = c.left ? `あまり${c.left}個は道に残るよ` : 'ぴったり分けられた！';
      say(`宝石が${c.v}個！`, m === 1 ? 'ひとりじめ！' : c.each ? `${m}人で${c.each}個ずつ。${l}` : `${m}人では分けられない。${c.v}個とも道に残るよ`);
    } else if (c.t === 'crown') { Snd.play('crown'); bars(); say('王冠を見つけた！', once('cr', '1人だけで帰ったときに、10点でもらえるよ', '1人だけで帰れば10点')) }
    else { Snd.play('mon'); bars(); say(`${MN[c.k]}が出た！`, once('mo', `1回目はセーフ。もう1回${MN[c.k]}が出たら全滅だよ`, `次に${MN[c.k]}が出たら全滅`)) }
    return after();
  }
  async function after() {
    if (g.inside[ME]) { choose(); return T && reveal() }
    watch(); if (T) tag = ppl.map((_, i) => g.inside[i] ? ['？', 'q'] : 0); bars(); if (!T) await wait(1500); await reveal(false);
  }
  function choose() {
    stage = 'choose'; tag = ppl.map((_, i) => i !== ME && g.inside[i] ? ['？', 'q'] : 0); bars();
    const b = g.bag[ME], l = Game.leftover(g), cr = Game.crownsOut(g) * Game.CROWN;
    acts([['帰る', !b && !(l + cr) ? 'まだ何も持ってない' : `袋の${b}個` + (l + cr ? ` ＋最大${l + cr}` : ' を守る'), 'home', () => pick(false)], ['進む', `次で全滅 ${pct()}%`, 'go', () => pick(true)]]);
  }
  const pick = flow(async go => { if (stage !== 'choose') return; stage = ''; acts([]); if (T) { say(go ? '進む！' : '帰る！', 'みんながえらぶのを待っているよ'); return T.send({ t: 'pick', go }) } await reveal(go) });
  function watch() { acts(fast < 1 ? [] : [['早送り', '', 'yy', () => { fast = .3; acts([]) }]]) }
  async function reveal(mine) {
    const rv = T && await pull('reveal'); if (T) { stage = ''; acts([]) }
    const k = g.path.length - 1, go = T ? rv.go : ppl.map((p, i) => g.inside[i] && (p.m ? Game.decide(g, i, plans[i]) : mine)), was = g.inside.slice();
    say('いっせいに…'); Snd.play('drum'); await wait(560);
    tag = go.map((x, i) => was[i] ? (x ? ['進む', ''] : ['帰る', 'h']) : 0); bars();
    const r = T ? rv.r : Game.resolve(g, go), o = r.out; if (T) g = rv.g;
    if (!o.length) { say(Game.count(g) > 1 ? '全員、進む！' : 'まだ進む！'); await wait(750); return step() }
    Snd.play('leave');
    const me = o.includes(ME), who = o.length > 2 ? `${o.length}人` : o.map(i => ppl[i].n).join('と');
    const parts = [r.share ? `残っていた${r.share}個` : '', r.crowns ? `王冠${r.crowns}個` : ''].filter(Boolean).join('と');
    say(`${who}が帰った！`, me ? `宝箱に +${r.got[ME]}${parts ? `。帰り道で${parts}も拾った` : '。もう落とさないよ'}` : parts ? `帰り道で${o.length > 1 ? '1人' : ''}${parts}を拾ったよ` : '');
    tiles(''); await Promise.all(o.map(async (i, j) => { await wait(j * 90); await goHome(i, k) }));
    Snd.play('cash'); bars(o); await wait(me ? 1500 : 1100);
    if (g.live) return step();
    await wait(300); finish('全員、無事に帰ってきた！', '');
  }
  async function bust(c, before) {
    tag = []; Snd.play('bust'); const d = document.createElement('div'); d.id = 'boss'; d.innerHTML = svg(c.k) + '<span class="big">全滅！</span>'; $('view').append(d); rocks(); if (!still) $('view').classList.add('shake');
    bars(); say(`${MN[c.k]}が2回目！`, before[ME] ? `あなたは袋の${before[ME]}個を全部落とした…` : c.who[ME] ? '袋はからっぽだったから、損はなし' : 'あなたは先に帰ってセーフ！'); acts([]);
    const r = run; await new Promise(ok => setTimeout(ok, 1500)); d.remove(); $('view').classList.remove('shake'); if (r !== run) throw 'stop';
    ppl.forEach((_, i) => put(i, -1)); look(-1);
    finish(`${MN[c.k]}で全滅！`, `${before[ME] ? `袋の${before[ME]}個を落とした。` : ''}${MN[c.k]}のタイルが1枚へって、次から少し出にくくなるよ`);
  }
  function finish(a, b) {
    stage = 'end'; tag = []; fast = 1; bars(); look(-1); const t = Math.max(...g.chest), L = ppl.filter((_, i) => g.chest[i] === t).map(p => p.n);
    say(a, b || (t ? `いまの1位は${L.join('と')}、${t}点` : 'まだ全員0点だよ')); acts([g.over ? ['結果を見る', '', 'yy', result] : [`${g.round + 1}回目の探検へ`, '', 'yy', () => { if (stage !== 'end') return; if (!T) return explore(); acts([]); say('みんなを待っているよ…'); T.send({ t: 'ready' }) }]]); if (T && !g.over) return explore();
  }
  function result() {
    stage = 'over'; Snd.heat(0); const v = Game.winners(g), r = Game.ranking(g), top = Math.max(1, g.chest[r[0]]);
    $('et').textContent = v.includes(ME) ? v.length > 1 ? '同点で優勝！' : 'あなたの優勝！' : `${v.map(i => ppl[i].n).join('と')}の優勝`;
    $('pod').innerHTML = r.map(i => `<div style="--c:${ppl[i].c}">${face(ppl[i].c, ppl[i].w)}<p style="height:${14 + 46 * g.chest[i] / top}%">${g.chest[i]}</p></div>`).join('');
    const d = g.chest[r[0]] - g.chest[ME];
    $('es').textContent = v.includes(ME) ? `宝箱に${g.chest[ME]}点。${g.crowns[ME] ? `王冠は${g.crowns[ME]}個取ったよ。` : ''}` : `あなたは${r.indexOf(ME) + 1}位、${g.chest[ME]}点。${d ? `1位まであと${d}点だったよ。` : '同点だけど、王冠の数で負けたよ。'}`;
    $('end').hidden = false; Snd.play(v.includes(ME) ? 'win' : 'lose');
    if (T) { $('menu').textContent = RM.host ? 'ほかのゲーム' : '部屋にもどる'; if (!RM.host) { $('again').hidden = true; $('es').textContent += '次は部屋を作った人がえらぶよ。' } }
  }

  // ---- 友だちの部屋 ----
  // みんなの選択は親だけが預かって、全員そろったら結果(できごと)を配る。できごとには、その時点の状態 g を付ける
  const RULE = (() => {
    const cp = g => JSON.parse(JSON.stringify(g)), hide = g => ({ ...cp(g), deck: g.deck.map(() => 0) });
    const flip = S => { const c = Game.flip(S.g); S.pick = {}; if (c.bust) S.ph = S.g.over ? 'over' : 'next'; else S.ph = 'pick'; return { t: 'flip', c: cp(c), g: hide(S.g) } };
    const round = S => { Game.startRound(S.g); S.plans = S.mind.map(m => Game.makePlan(m)); const e = { t: 'round', g: hide(S.g) }; return [e, flip(S)] };
    return {
      create: seats => ({ g: Game.create(seats.length), mind: seats.map((s, i) => s.cpu ? WHO[i].m : 'normal'), hum: seats.map(s => !s.cpu), pick: {}, ph: 'start' }), open: round, over: S => S.ph === 'over',
      waiting: S => S.ph === 'over' ? [] : S.mind.map((_, i) => i).filter(i => !(i in S.pick) && (S.ph === 'pick' ? S.g.inside[i] : S.hum[i])), limit: S => S.ph === 'pick' ? 30000 : 12000,
      apply(S, p, a) {
        if (a.t !== (S.ph === 'pick' ? 'pick' : 'ready')) return null; S.pick[p] = S.ph === 'pick' ? !!a.go : true;
        if (this.waiting(S).length) return [{ t: 'picked', p }]; if (S.ph === 'next') return round(S);
        const go = S.mind.map((_, i) => S.g.inside[i] && S.pick[i]), r = Game.resolve(S.g, go), e = { t: 'reveal', go, r, g: hide(S.g) }; if (S.g.live) return [e, flip(S)]; S.pick = {}; S.ph = S.g.over ? 'over' : 'next'; return [e];
      },
      cpu: (S, p) => S.ph === 'pick' ? { t: 'pick', go: Game.decide(S.g, p, S.plans[p]) } : { t: 'ready' },
      mask(S, p) { S.g.deck = S.g.deck.map(() => 0); S.plans = []; for (const i in S.pick) if (+i !== p) S.pick[i] = true; return S }
    };
  })();
  async function pull(t) { // 次のできごとを待つ。みんなの「えらんだ」はここで印だけ付ける
    const r = run;
    for (; ;) {
      while (!evs.length) { const m = await T.next(); if (r !== run) return new Promise(() => { }); if (m.jump) { catchUp(m.S); return new Promise(() => { }) } evs.push(...m.ev) }
      const e = evs.shift(); if (e.t === t) return e; if (e.t === 'picked' && g.live) { tag[e.p] = ['OK', 'q']; bars() }
    }
  }
  const catchUp = flow(async S => { // つなぎ直したとき: 今の状態から続ける
    run++; evs = []; g = S.g; fast = 1; tag = []; stage = ''; $('end').hidden = true; document.getElementById('boss')?.remove(); $('view').classList.remove('shake'); const k = g.path.length - 1; tiles(''); pieces(g.live ? k : -1); fit(); look(g.live ? k : -1); bars(); acts([]);
    if (S.ph === 'over') return result(); if (S.ph === 'next') return finish('続きから', ''); say('続きから', g.inside[ME] ? '進む？ 帰る？' : ''); if (S.pick[ME] == null) return after(); await reveal();
  });
  function online() {
    T = HUB.table(RM, RULE); ME = T.me; ppl = T.seats.map((s, w) => ({ ...WHO[w], w, n: w === ME ? 'あなた' : s.cpu ? WHO[w].n : s.name })); g = Game.create(ppl.length); $('start').hidden = true; pieces(-1); bars(); fit(); say('みんなの準備を待っているよ…'); explore();
  }

  // ---- 表紙・ボタン ----
  document.querySelectorAll('.rules').forEach(u => u.innerHTML = [['b', '出た宝石は、洞くつにいるみんなで山分け'], ['slime', '同じモンスターが2回出たら全滅。袋の宝石を全部落とす'], ['chest', '帰れば宝石は宝箱へ。帰り道の残り物も拾える'], ['crown', '王冠は、1人だけで帰った人が10点でもらえる']].map(([k, t]) => `<li>${svg(k)}<span>${t}</span></li>`).join(''));
  $('poster').insertAdjacentHTML('beforeend', `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><path d="M-300 150Q-100 40 60 130Q200 30 340 120Q500 40 700 150V400H-300z" fill="#5fb6c4"/><path d="M-300 210Q-60 150 30 160C60 60 130 50 200 50s140 10 170 110Q460 150 700 210V400H-300z" fill="#7d4327"/><path d="M30 160C60 60 130 50 200 50s140 10 170 110" fill="none" stroke="#5c9e3d" stroke-width="16" stroke-linecap="round"/><path d="M64 300C54 170 90 84 200 84s146 86 136 216z" fill="#35201c"/><path d="M90 300C84 190 116 108 200 108s116 82 110 192z" fill="#24130f"/>${at(S.dragon, 125, 94, 2.5)}${[[92, 226, .8, 'c'], [128, 236, .9, 'b'], [172, 232, .95, 'a'], [222, 236, .9, 'c'], [262, 228, .8, 'b'], [108, 254, .8, 'a'], [150, 258, .8, 'c'], [204, 258, .8, 'b'], [246, 254, .8, 'a']].map(([x, y, k, c]) => at(gem(c), x, y, k)).join('')}<path d="M-300 284Q200 262 700 284V400H-300z" fill="#5c9e3d"/>${[[18, 0], [66, 3], [288, 1], [338, 2]].map(([x, w]) => at(meeple(WHO[w].c, w), x, 212, 1.6)).join('')}</svg>`);
  const spk = () => { $('snd').innerHTML = `<svg viewBox="0 0 24 24"><path d="M3 9h4l6-5v16l-6-5H3z" fill="${K}"/>${Snd.on ? `<path d="M16 8q3 4 0 8M19 5q5 7 0 14" fill="none" stroke="${K}" stroke-width="2.4" stroke-linecap="round"/>` : `<path d="M16 9l6 6M22 9l-6 6" stroke="${K}" stroke-width="2.4" stroke-linecap="round"/>`}</svg>`; $('snd').setAttribute('aria-label', Snd.on ? '音を消す' : '音を出す') };
  const num = () => $('num').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.n === size));
  $('num').onclick = e => { const n = +e.target.dataset.n; if (n) { size = n; num(); Snd.unlock(); Snd.play('tap') } };
  $('play').onclick = () => { Snd.unlock(); newGame(size) };
  $('again').onclick = () => { if (T) return RM.again(); Snd.unlock(); newGame(size) };
  $('menu').onclick = () => { if (T) return RM.exit(); $('end').hidden = true; $('start').hidden = false; num() };
  $('snd').onclick = () => { Snd.toggle(); spk() };
  $('hlp').onclick = () => $('help').hidden = false; $('hx').onclick = () => $('help').hidden = true;
  $('help').onclick = e => { if (e.target === $('help')) $('help').hidden = true };

  // ページが更新されても、選んでいる途中のゲームを続けられるようにする
  let kept = null;
  const boot = d => {
    board(); spk(); viewer.observe($('view')); if (RM) return online();
    if (d?.g?.n) { ({ g, ppl, plans, size, seen } = d); $('start').hidden = true; tiles(''); pieces(g.path.length - 1); fit(); look(g.path.length - 1); if (d.stage === 'choose') { say('続きから', '進む？ 帰る？'); choose() } else finish('続きから', '') }
    else { g = Game.create(4); ppl = WHO.slice(0, 4).map((p, w) => ({ ...p, w })); pieces(-1); bars(); fit() }
    num();
  };
  HOT?.snapshot(() => { if (stage === 'choose' || stage === 'end') kept = JSON.parse(JSON.stringify({ g, ppl, plans, size, seen, stage })); else if (stage === 'over') kept = null; return kept || {} });
  RM ? boot() : HOT?.ready ? HOT.ready(boot) : boot(HOT?.data);
}
