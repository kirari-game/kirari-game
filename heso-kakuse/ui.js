// 画面。Gameの起きたこと(イベント)を順番に動きと音にする。きみは、ひとり用なら席0、友だちの部屋なら席ME。
{
  const HUB = (() => { try { return window.parent !== window && window.parent.Hiroba || null } catch { return null } })(), RM = HUB && HUB.enter(window); let ME = 0, T = null; // T=友だちの部屋の卓
  const $ = i => document.getElementById(i), WHO = ['pon', 'kon', 'kero', 'mimi'], nm = p => !T ? Art.LOOK[WHO[p]].name : p === ME ? 'きみ' : T.seats[p].cpu ? Art.LOOK[WHO[p]].name : T.seats[p].name, rel = p => (p - ME + 4) % 4, { COL, JA, INK } = Art;
  const load = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }, store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { } };
  let s = null, view = null, sel = [], /* えらんだカード。出す順 */ busy = true, gen = 0, skill = load('heso-lv') || .55, fast = !!load('heso-fast'), seen = load('heso-seen') || {}, fresh = [], rec = load('heso-rec') || { n: 0, w: 0 };
  const sleep = ms => new Promise(r => setTimeout(r, fast ? ms * .5 : ms));

  // ---- 盤 ----
  const C = 200, R = 122, at = (cell, r = R) => { const a = (90 + (cell - ME * 4) * 22.5) * Math.PI / 180; return [C + r * Math.cos(a), C + r * Math.sin(a)] };
  const SPOT = [[200, 364], [36, 200], [200, 40], [364, 200]], TAG = [[272, 380], [36, 262], [272, 26], [364, 262]];
  const tr = (x, y, k = 1) => `translate(${x} ${y})${k === 1 ? '' : ` scale(${k})`}`;
  function drawBoard() {
    let g = `<circle cx="200" cy="203" r="163" fill="#c98f0c"/><circle cx="200" cy="198" r="163" fill="#5da05a" stroke="${INK}" stroke-width="2.500"/><circle cx="200" cy="198" r="92" fill="#4c8c4c"/>`;
    g += [[95, 92], [305, 92], [95, 306], [305, 306]].map(([x, y], i) => `<g transform="${tr(x + (i % 2 ? 14 : -14), y + (i > 1 ? 14 : -14))}"><path d="M0-13 11 6H-11z" fill="#2f6b3f" stroke="${INK}" stroke-width="1.500"/></g>`).join('');
    g += `<circle cx="200" cy="200" r="${R}" fill="none" stroke="#e8d3a0" stroke-width="17"/><g id="cells"></g>`;
    g += `<g id="deckb" role="button" tabindex="0" aria-label="山札から1枚引く"><rect class="h" x="125" y="154" width="70" height="96" rx="11" fill="#fff" opacity="0"/><g transform="translate(136 163)"><g>${Art.back}</g></g><g transform="translate(130 158)">${Art.back}</g><text id="pile" x="160" y="262" class="ct2"></text></g><g id="top"></g>`;
    g += `<g id="ghost"></g>` + [0, 1, 2, 3].map(p => `<g id="w${p}"></g>`).join('') + `<g id="cloud"></g><g id="fx" pointer-events="none"></g>`;
    $('board').innerHTML = g; $('cloud').innerHTML = `<g>${Art.cloud}</g>`;
    $('deckb').onclick = draw; $('deckb').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); draw() } };
  }
  function cells() {
    $('cells').innerHTML = Array.from({ length: Game.CELLS }, (_, i) => {
      const [x, y] = at(i), p = Game.owner(i);
      if (p >= 0) return `<g transform="${tr(x, y)}"><circle r="17" fill="${p === ME ? '#e0452b' : INK}" stroke="#fff" stroke-width="3"/>${Art.boltIcon('#f6b81a')}</g>`;
      return `<g transform="${tr(x, y)}"><circle r="11.500" fill="#fff6da" stroke="${INK}" stroke-width="1.800"/><path d="M-3-5 4 0-3 5" fill="none" stroke="#b8925a" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" transform="rotate(${180 + (i - ME * 4) * 22.5 + (view.dir < 0 ? 180 : 0)})"/></g>`;
    }).join('');
  }
  function who(p, mood = view.mood[p]) {
    const [x, y] = SPOT[rel(p)], [tx, ty] = TAG[rel(p)], n = view.n[p], now = view.turn === p;
    $('w' + p).innerHTML = `<g transform="${tr(x, y)}"><ellipse cy="33" rx="28" ry="6" fill="${INK}" opacity=".25"/><g class="${now ? 'now' : ''}"><g id="a${p}"><g transform="translate(-34 -42) scale(.85)">${Art.animal(WHO[p], mood)}</g></g></g>${view.shield[p] ? `<g transform="${tr(-31, -18, 1.1)}">${Art.teru}</g>` : ''}</g>
    <g transform="${tr(tx, ty)}"><rect x="-36" y="-16" width="72" height="34" rx="9" fill="${now ? '#fff' : '#fff6da'}" stroke="${INK}" stroke-width="${now ? 3 : 1.6}"/><text class="nm" x="-30" y="6" ${nm(p).length > 2 ? 'textLength="37" lengthAdjust="spacingAndGlyphs"' : ''}>${nm(p)}</text><rect x="11" y="-11" width="20" height="24" rx="4" fill="${n === 1 ? '#e0452b' : INK}"/><text class="ct2" x="21" y="6">${n}</text></g>`;
  }
  function cloudAt(c, ms = 200) { const [x, y] = at(c, R); $('cloud').setAttribute('style', `transform:translate(${x}px,${y - 14}px);transition-duration:${ms}ms`) }
  function topCard(pop) {
    $('top').innerHTML = `<rect x="201" y="153" width="72" height="98" rx="12" fill="${COL[view.color]}" stroke="#fff" stroke-width="3"/><g transform="translate(207 159)">${Art.card(view.top)}</g><g transform="${tr(237, 260)}"><rect x="-25" y="-9" width="50" height="19" rx="9.500" fill="${COL[view.color]}" stroke="#fff" stroke-width="2"/><text class="ct2" y="6">${JA[view.color]}</text></g>`;
    if (pop) { $('top').classList.remove('pop'); $('top').getBoundingClientRect(); $('top').classList.add('pop') }
  }
  function all() { cells(); [0, 1, 2, 3].forEach(p => who(p)); cloudAt(view.cloud); topCard(); $('pile').textContent = 'やま' + view.pile; ghost(); hand() }
  const sync = () => { view = { n: s.hands.map(h => h.length), hand: [...s.hands[ME]], cloud: s.cloud, dir: s.dir, shield: [...s.shield], top: s.top, color: s.color, turn: s.turn, pile: s.pile.length, mood: ['', '', '', ''] }; };

  function ghost() {
    const c = sel[0], n = sel.length; let g = '';
    if (c && Game.isNum(c)) {
      const all = +c.k * n; for (let i = Math.max(1, all - 15); i <= all; i++) { const [x, y] = at((((s.cloud + s.dir * i) % 16) + 16) % 16); g += `<circle cx="${x}" cy="${y}" r="${i === all ? 25 : 14}" fill="none" stroke="#fff" stroke-width="4" ${i === all ? 'stroke-dasharray="7 5"' : ''}/>` }
      const [x, y] = at(Game.landing(s, c, n)); g += `<g opacity=".6" transform="${tr(x, y - 6, .8)}">${Art.cloud}</g>`;
    } else if (c && c.k === 'dice') for (let i = 1; i <= 6; i++) { const [x, y] = at((((s.cloud + s.dir * i) % 16) + 16) % 16); g += `<circle cx="${x}" cy="${y}" r="19" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="5 4"/>` }
    $('ghost').innerHTML = g;
  }

  // ---- 手札 ----
  const order = c => c.c ? Game.COLORS.indexOf(c.c) * 10 + (Game.isNum(c) ? +c.k : { dice: 7, turn: 8, teru: 9 }[c.k]) : 99;
  const label = c => c.k === 'niji' ? 'にじ' : JA[c.c] + 'の' + (Game.isNum(c) ? c.k : Art.NAME[c.k]);
  function hand() {
    const h = [...view.hand].sort((a, b) => order(a) - order(b)), mine = !busy && s.turn === ME, ok = mine ? Game.playable(s).map(c => c.id) : [], more = mine && sel.length ? Game.mates(s, sel[0]).map(c => c.id) : [];
    const W = Math.min($('hand').clientWidth || 360, 560), rows = h.length <= 7 ? 1 : h.length <= 18 ? 2 : 3, per = Math.ceil(h.length / rows), cw = rows > 1 ? 54 : 64, gap = per > 1 ? Math.min(6, (W - cw - 4) / (per - 1) - cw) : 0;
    $('hand').className = mine ? '' : 'wait'; $('hand').replaceChildren(...Array.from({ length: rows }, (_, r) => {
      const d = document.createElement('div'); d.className = 'hr';
      h.slice(r * per, r * per + per).forEach((c, i) => {
        const b = document.createElement('button'), o = ok.includes(c.id) || more.includes(c.id), k = sel.findIndex(x => x.id === c.id); b.dataset.id = c.id; b.className = 'c' + (o ? ' ok' : '') + (k >= 0 ? ' sel' : more.includes(c.id) ? ' add' : '') + (fresh.includes(c.id) ? ' new' : ''); b.style.width = cw + 'px'; if (i) b.style.marginLeft = gap + 'px';
        b.innerHTML = `<svg viewBox="0 0 60 86" aria-hidden="true">${Art.card(c)}</svg>${k >= 0 && sel.length > 1 ? `<i>${k + 1}</i>` : ''}`; b.setAttribute('aria-label', label(c) + (mine && !o ? ' 今は出せない' : k < 0 && more.includes(c.id) ? ' いっしょに出せる' : '')); if (k >= 0) b.setAttribute('aria-pressed', 'true'); b.onclick = () => tap(c, ok.includes(c.id)); d.append(b);
      }); return d;
    })); fresh = [];
  }
  const say = t => { $('msg').textContent = t };
  function acts(list = []) {
    $('acts').replaceChildren(...list.map(([t, f, cls]) => { const b = document.createElement('button'); if (cls && COL[cls]) { b.className = 'pick'; b.style.background = COL[cls]; b.innerHTML = `<svg viewBox="-12 -12 24 24" aria-hidden="true">${Art.icon(cls)}</svg>${t}` } else { b.className = 'btn ' + (cls || ''); b.textContent = t } b.onclick = f; return b }));
  }

  // ---- 自分の番 ----
  const TIP = { dice: 'サイコロの目だけ雲が進む。当たった人は3枚！', turn: '順番と雲の向きがぎゃくになる', teru: '次のかみなりを1回ふせいでくれる', niji: 'いつでも出せる。次の色をえらんでね' };
  function mine() {
    busy = false; sel = []; const ok = Game.playable(s);
    if (s.drew !== null) { const c = s.hands[ME].find(x => x.id === s.drew); return tap(c, true) }
    hand(); ghost(); $('deckb').classList.toggle('hot', !ok.length);
    say(ok.length ? `きみの番。${JA[s.color]}の色か「${Game.isNum(s.top) ? s.top.k : Art.NAME[s.top.k]}」が出せるよ` : '出せるカードがない！ 山札から1枚引こう'); acts([['1枚引く', draw, ok.length ? '' : 'go']]);
  }
  function tap(c, ok) {
    if (busy || s.turn !== ME) return; Snd.unlock(); const mates = Game.mates(s, c), join = sel.length && Game.isNum(c) && sel[0].k === c.k, in_ = sel.some(x => x.id === c.id);
    if (in_ && !mates.length && c.k !== 'niji') return play();
    if (in_ && mates.length) { const left = sel.filter(x => x.id !== c.id), can = Game.playable(s), f = left.find(x => can.some(y => y.id === x.id)); if (!f) sel = []; else sel = [f, ...left.filter(x => x !== f)]; if (!sel.length) return mine() }
    else if (join) sel = [...sel, c];
    else if (!ok) { say(`${label(c)}は今は出せないよ。色か数字を合わせてね`); return }
    else sel = [c];
    Snd.play('tap'); chosen();
  }
  // えらんだカードを出すとどうなるか
  function chosen() {
    const c = sel[0], n = sel.length; hand(); ghost(); $('deckb').classList.remove('hot');
    const drew = s.drew !== null, no = drew ? [['出さない', () => go({ t: 'pass' })]] : [['引く', draw]], rest = Game.mates(s, c).filter(x => !sel.some(y => y.id === x.id));
    if (Game.isNum(c)) {
      const p = Game.owner(Game.landing(s, c, n)), last = s.hands[ME].length === n;
      say((drew && n === 1 ? '出せるカードを引いた！ ' : '') + `雲が${n > 1 ? `${c.k}×${n}で` : ''}${+c.k * n}マス進む。` + (p < 0 ? 'だれにも落ちない' : s.shield[p] ? `${nm(p)}に落ちるけど、てるてる坊主が守る` : p === ME ? 'きみに落ちる！' + (last ? 'あがれないよ' : 'カード+2枚') : `${nm(p)}に落ちる！ カード+2枚`) + (n > 1 ? `。次の色は${JA[sel[n - 1].c]}` : rest.length ? `。ほかの${c.k}もいっしょに出せるよ` : ''));
    } else say((drew ? '引いたカード: ' : '') + TIP[c.k]);
    acts(c.k === 'niji' ? Game.COLORS.map(k => [JA[k], () => play(k), k]).concat(drew ? no : []) : [[n > 1 ? `${n}枚出す` : '出す', () => play(), 'go'], ...(rest.length ? [[`${c.k}をぜんぶ`, () => { sel = [...sel, ...rest]; Snd.play('tap'); chosen() }]] : []), ...no]);
  }
  const play = color => go({ t: 'play', ids: sel.map(c => c.id), color });
  function draw() { if (busy || !s || s.turn !== ME || s.drew !== null) return; Snd.unlock(); go({ t: 'draw' }) }
  async function go(a) { if (busy) return; busy = true; sel = []; acts(); ghost(); $('deckb').classList.remove('hot'); if (T) { hand(); return T.send(a) } const g = gen; await show(Game.act(s, a), g); if (g === gen) loop(g) }

  // ---- 進行 ----
  async function loop(g) {
    while (g === gen && s.winner < 0) {
      view.turn = s.turn; [0, 1, 2, 3].forEach(p => who(p)); save();
      if (s.turn === ME) { Snd.play('mine'); return mine() }
      const p = s.turn; hand(); acts(); say(s.drew !== null ? `${nm(p)}が考え中…` : `${nm(p)}の番`); await sleep(s.drew !== null ? 450 : 750); if (g !== gen) return;
      await show(Game.act(s, Game.think(s, Math.random, skill)), g);
    }
    if (g === gen) finish();
  }
  async function show(ev, g) {
    for (const e of ev) {
      if (g !== gen) return;
      if (e.t === 'play') {
        const cs = e.cards || [e.card], many = cs.length > 1;
        for (const [i, c] of cs.entries()) {
          const from = e.p === ME && document.querySelector(`#hand [data-id="${c.id}"]`)?.getBoundingClientRect() || spot(e.p); if (e.p === ME) view.hand = view.hand.filter(x => x.id !== c.id); view.n[e.p]--; hand();
          await flyCard(Art.card(c), from, svgBox(207, 159, 60, 86), e.p === ME ? 360 : 352, many ? 270 : 380); if (g !== gen) return; view.top = c; view.color = c.c || e.color; Snd.play('card'); topCard(true); who(e.p); hand();
          if (many) { bubble(e.p, `${i + 1}枚！`); await sleep(110) }
        }
        const c = e.card; say(many ? `${nm(e.p)}が「${c.k}」を${cs.length}枚まとめて出した！ 色は${JA[e.color]}` : `${nm(e.p)}が ${label(c)} を出した` + (c.k === 'niji' ? `。色は${JA[e.color]}に` : '')); if (c.k === 'niji') Snd.play('niji'); await sleep(many ? 850 : 650);
      }
      if (e.t === 'draw') { await gain(e.p, e.cards); say(`${nm(e.p)}が1枚引いた`); await sleep(500) }
      if (e.t === 'move') { const ms = Math.max(70, Math.min(230, 2400 / e.path.length)); for (let i = 0; i < e.path.length; i++) { cloudAt(view.cloud = e.path[i], ms * .87); { const [x, y] = at(view.cloud); rain(x, y); if (!calm) $('cloud').firstElementChild.animate([{ transform: 'scale(1.12,.84)' }, { transform: 'translateY(-15px) scale(.92,1.12)', offset: .5 }, { transform: 'scale(1.14,.84)', offset: .88 }, { transform: 'none' }], { duration: fast ? ms / 2 : ms }) } Snd.play('step', i % 12); await sleep(ms) } await sleep(150) }
      if (e.t === 'dice') await roll(e.n);
      if (e.t === 'zap') await zap(e, g);
      if (e.t === 'block') { view.shield[e.p] = false; Snd.play('block'); who(e.p, 'joy'); bubble(e.p, 'セーフ！'); say(`てるてる坊主が${nm(e.p)}を守った！`); await sleep(1100); who(e.p) }
      if (e.t === 'reverse') { view.dir = e.dir; Snd.play('turn'); cells(); say('つむじ風！ 順番と雲の向きがぎゃくになった'); await sleep(900) }
      if (e.t === 'shield') { view.shield[e.p] = true; Snd.play('teru'); who(e.p, 'joy'); say(`${nm(e.p)}の家に、てるてる坊主がついた`); await sleep(900); who(e.p) }
      if (e.t === 'last') { if (T) { say(`${nm(e.p)}がのこり1枚！`); await sleep(300) } else await last(e.p, g) }
      if (e.t === 'hid') { hidden(e.p); await sleep(900) }
      if (e.t === 'forgot') { say(`${nm(e.p)}がヘソをかくし忘れてる！`); await sleep(250) }
      if (e.t === 'caught') { say(e.by == null ? `${nm(e.p)}はヘソをかくし忘れた！` : `${nm(e.by)}が見つけた！`); await sleep(900); await zap(e, g) }
      $('pile').textContent = 'やま' + s.pile.length;
    }
  }
  async function gain(p, cards) { for (const c of cards) { const h = $('hand').getBoundingClientRect(); await flyCard(Art.back, svgBox(130, 158, 60, 86), p === ME ? { left: h.left + h.width / 2 - 30, top: h.top, width: 60, height: 86 } : spot(p), p === ME ? 0 : 340, 300); view.n[p]++; if (p === ME) { view.hand.push(c); fresh.push(c.id) } Snd.play('draw'); who(p); if (p === ME) hand(); await sleep(60) } }
  async function zap(e, g) {
    const [x, y] = at(view.cloud), [tx, ty] = SPOT[rel(e.p)], mx = (x + tx) / 2, my = (y + ty) / 2;
    $('fx').innerHTML = `<g class="fade"><circle cx="200" cy="198" r="163" fill="#fff" opacity=".45"/><path d="M${x} ${y}L${mx + 13} ${my - 9}L${mx - 11} ${my + 7}L${tx} ${ty}" fill="none" stroke="${INK}" stroke-width="13" stroke-linejoin="round"/><path d="M${x} ${y}L${mx + 13} ${my - 9}L${mx - 11} ${my + 7}L${tx} ${ty}" fill="none" stroke="#ffe14d" stroke-width="7" stroke-linejoin="round"/></g>`;
    Snd.play('zap'); who(e.p, 'zap'); $('a' + e.p).classList.add('shake'); if (!calm) { $('board').animate([{ transform: 'none' }, { transform: 'translate(-8px,5px)' }, { transform: 'translate(8px,-6px)' }, { transform: 'translate(-5px,-3px)' }, { transform: 'none' }], 340); $('a' + e.p).animate([{ transform: 'none' }, { transform: 'translateY(-34px) scale(.92,1.12)', offset: .3 }, { transform: 'scale(1.2,.78)', offset: .62 }, { transform: 'none' }], 620); const d = document.createElement('i'); d.className = 'flash'; document.body.append(d); d.animate([{ opacity: .9 }, { opacity: 0, offset: .25 }, { opacity: .6, offset: .35 }, { opacity: 0 }], 480).onfinish = () => d.remove() } say(`ドッカーン！ ${nm(e.p)}に落ちた。カード+${e.cards.length}枚`); await sleep(750); if (g !== gen) return;
    $('fx').innerHTML = ''; view.mood[e.p] = 'zap'; await gain(e.p, e.cards); await sleep(450); view.mood[e.p] = ''; who(e.p);
  }
  async function roll(n) {
    say('サイコロをふるよ…'); const r = $('board').getBoundingClientRect();
    await Dice3D.throw({ dice: [{ v: n }], size: 84, hold: 700, speed: fast ? 1.8 : 1, area: { x: r.left + r.width * .1, y: r.top + r.height * .12, w: r.width * .8, h: r.height * .74 } });
    Snd.play('block'); say(`${n}が出た！ 雲が${n}マス進む`); await sleep(380);
  }
  // カードが手もとから場へ、山札から手もとへ飛ぶ
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, spot = p => { const r = $('board').getBoundingClientRect(), k = r.width / 400, [x, y] = SPOT[rel(p)]; return { left: r.left + (x - 20) * k, top: r.top + (y - 28) * k, width: 40 * k, height: 57 * k } };
  const svgBox = (x, y, w, h) => { const r = $('board').getBoundingClientRect(), k = r.width / 400; return { left: r.left + x * k, top: r.top + y * k, width: w * k, height: h * k } };
  function flyCard(html, a, b, spin = 200, ms = 380) {
    if (calm || !a || !b) return Promise.resolve(); const d = document.createElement('div'); d.className = 'flyc'; d.style.cssText = `left:${b.left}px;top:${b.top}px;width:${b.width}px;height:${b.height}px`; d.innerHTML = `<svg viewBox="0 0 60 86" aria-hidden="true">${html}</svg>`; document.body.append(d);
    const dx = a.left + a.width / 2 - b.left - b.width / 2, dy = a.top + a.height / 2 - b.top - b.height / 2, k = a.width / b.width;
    return new Promise(ok => { const t = fast ? ms * .6 : ms, end = () => { d.remove(); ok() }; d.animate([{ transform: `translate(${dx}px,${dy}px) scale(${k})` }, { transform: `translate(${dx * .42}px,${dy * .42 - 46}px) scale(${Math.max(1, k) * 1.18}) rotate(${spin * .6}deg)`, offset: .5 }, { transform: `translate(0,0) rotate(${spin}deg)` }], { duration: t, easing: 'cubic-bezier(.35,.1,.45,1)' }); setTimeout(end, t) });
  }
  function rain(x, y) { if (calm) return; for (let i = 0; i < 5; i++) { const e = document.createElementNS('http://www.w3.org/2000/svg', 'path'); e.setAttribute('d', 'M0-7C4-1 5 1 5 3a5 5 0 0 1-10 0c0-2 1-4 5-10z'); e.setAttribute('fill', '#7fc4f0'); e.setAttribute('stroke', INK); e.setAttribute('stroke-width', 1.3); $('ghost').append(e); const dx = (i - 2) * 11; e.animate([{ transform: `translate(${x + dx}px,${y}px) scale(.6)` }, { transform: `translate(${x + dx * 1.2}px,${y + 26}px) scale(.8)`, opacity: .9, offset: .8 }, { transform: `translate(${x + dx * 1.2}px,${y + 28}px) scale(1.2,.2)`, opacity: 0 }], { duration: 420, delay: i % 3 * 60, fill: 'both', easing: 'ease-in' }).onfinish = () => e.remove() } }
  function bubble(p, t) { const [x, y] = SPOT[rel(p)], by = rel(p) === 2 ? y + 62 : y - 58, bx = Math.min(330, Math.max(70, x)), w = t.length * 15 + 22; $('fx').innerHTML = `<g class="fade" style="animation-duration:${fast ? .7 : 1.300}s"><rect x="${bx - w / 2}" y="${by - 17}" width="${w}" height="34" rx="15" fill="#fff" stroke="${INK}" stroke-width="2.500"/><text class="bub" x="${bx}" y="${by + 6}">${t}</text></g>` }

  // 残り1枚: きみはボタンで隠す。相手はたまに忘れるので指摘できる。
  function press(html, ms, sound) {
    return new Promise(res => {
      const el = $('call'), b = $('callb'), end = v => { clearTimeout(t); el.hidden = true; b.onclick = null; res(v) }; b.innerHTML = html + `<div id="bar"><i style="--d:${ms}ms;animation:shrink ${ms}ms linear forwards"></i></div>`; el.hidden = false; b.focus({ preventScroll: true }); Snd.play(sound);
      const born = Date.now(), t = setTimeout(() => end(false), ms); b.onclick = () => { if (Date.now() - born > 180) end(true) };
    });
  }
  const pic = p => `<svg viewBox="0 -8 80 100" aria-hidden="true">${Art.animal(WHO[p])}</svg>`;
  async function last(p, g) {
    if (p === ME) {
      say('のこり1枚！ 急いでヘソをかくして！'); const ok = await press(`${pic(p)}<span class="big">ヘソかくせ！</span><span>おして！</span>`, 4500, 'alarm'); if (g !== gen) return;
      if (ok) { Game.hide(s, p); hidden(p); await sleep(900); return }
    } else {
      const forget = Math.random() < (skill > .9 ? .2 : .35);
      if (!forget) { Game.hide(s, p); hidden(p); await sleep(1000); return }
      say(`${nm(p)}がヘソをかくし忘れてる！`); const got = await press(`${pic(p)}<span class="big">ヘソ見えてる！</span><span>おすと ${nm(p)} +2枚</span>`, 3200, 'alarm'); if (g !== gen) return;
      if (!got) { Game.hide(s, p); hidden(p); say(`${nm(p)}は気づいてヘソをかくした`); await sleep(1000); return }
    }
    const [e] = Game.caught(s, p); if (e) { await zap(e, g) }
  }
  function hidden(p) { view.mood[p] = 'hide'; who(p); Snd.play('hide'); bubble(p, 'ヘソかくした！'); say(`${nm(p)}はのこり1枚！`); setTimeout(() => { if (view.mood[p] === 'hide' && view.n[p] !== 1) { view.mood[p] = ''; who(p) } }, 1500) }

  function finish() {
    const w = s.winner; busy = true; if (!T) store('heso-save', null); rec.n++; if (w === ME) rec.w++; store('heso-rec', rec); view.mood = view.mood.map((_, p) => p === w ? 'joy' : ''); view.turn = w; [0, 1, 2, 3].forEach(p => who(p)); Snd.play(w === ME ? 'win' : 'lose');
    const r = [0, 1, 2, 3].sort((a, b) => s.hands[a].length - s.hands[b].length);
    $('end').innerHTML = `<h2>${w === ME ? 'きみの勝ち！' : nm(w) + 'の勝ち'}</h2><ol id="rank">${r.map(p => `<li><svg viewBox="0 -8 80 100" aria-hidden="true">${Art.animal(WHO[p], p === w ? 'joy' : '')}</svg><span style="text-align:left">${nm(p)}</span><span>${p === w ? 'あがり' : 'のこり' + s.hands[p].length + '枚'}</span></li>`).join('')}</ol><p>これまで ${rec.n}回中 ${rec.w}回 勝ち</p>${T && !RM.host ? '<p>次は部屋を作った人がえらぶよ</p>' : ''}<div class="row">${T && !RM.host ? '' : '<button class="btn go" id="again">もう1回</button>'}<button class="btn" id="home">${!T ? 'タイトルへ' : RM.host ? 'ほかのゲーム' : '部屋にもどる'}</button></div>`;
    if ($('again')) $('again').onclick = () => { if (T) return RM.again(); $('end').close(); begin() }; $('home').onclick = () => { if (T) return RM.exit(); $('end').close(); title() };
    const g = gen; setTimeout(() => { if (g === gen) $('end').showModal() }, 1100);
  }

  // ---- 友だちの部屋 ----
  const blank = () => ({ id: -1, c: null, k: 'niji' });
  const RULE = {
    create: () => ({ ...Game.start(), call: null }), over: s => s.winner >= 0,
    waiting: s => s.winner >= 0 ? [] : !s.call ? [s.turn] : s.call.k === 'hide' ? [s.call.p] : s.call.w,
    limit: s => s.call ? 6000 : 45000,
    // 残り1枚になったら、先に本人の「ヘソかくせ！」。人が忘れたらそのまま+2枚、コンピューターが忘れたら早い者勝ちで見つける
    apply(s, p, a, x) {
      const c = s.call;
      if (!c) { if (!['play', 'draw', 'pass'].includes(a.t)) return null; const ev = Game.act(s, a); if (!ev.length) return null; const l = ev.find(e => e.t === 'last'); if (l && s.hands[l.p].length === 1) s.call = { k: 'hide', p: l.p }; return ev }
      const hide = () => { Game.hide(s, c.p); s.call = null; return [{ t: 'hid', p: c.p }] }, got = by => { s.call = null; return Game.caught(s, c.p).map(e => ({ ...e, by })) };
      if (c.k === 'hide') { if (a.t === 'hide') return hide(); if (a.t !== 'miss') return null; if (!x.auto) return got(null); if (!x.live.length) return hide(); s.call = { k: 'catch', p: c.p, w: x.live.filter(h => h !== c.p) }; return s.call.w.length ? [{ t: 'forgot', p: c.p }] : hide() }
      if (a.t === 'catch') return got(p); if (a.t !== 'pass') return null; c.w = c.w.filter(h => h !== p); return c.w.length ? [] : hide();
    },
    cpu: (s, p, late) => !s.call ? Game.think(s, Math.random, .8) : s.call.k === 'catch' ? { t: 'pass' } : { t: late || Math.random() < .3 ? 'miss' : 'hide' },
    mask(s, p) { s.pile = s.pile.map(blank); s.trash = []; s.hands = s.hands.map((h, q) => q === p ? h : h.map(blank)); if (s.turn !== p && s.drew !== null) s.drew = -1; return s },
    maskEv(e, p) { if (e.cards && e.p !== p) e.cards = e.cards.map(blank); return e }
  };
  async function online() {
    T = HUB.table(RM, RULE); ME = T.me; $('title').hidden = true; $('game').hidden = false; const g = ++gen; let k = 0;
    for (; ;) {
      const m = await T.next(), my = ++k, first = !view, look = () => { sync(); s.hands.forEach((h, p) => { if (h.length === 1 && s.safe[p]) view.mood[p] = 'hide' }) }; s = m.S; busy = true; sel = []; $('call').hidden = true; acts();
      if (m.jump || first) { look(); drawBoard(); all(); if (first) { Snd.play('deal'); say(`${nm(s.turn)}からスタート。先の人は手札が1枚多いよ`); await sleep(1300) } } else { ghost(); await show(m.ev, g); look(); all() }
      if (s.winner >= 0) return finish(); if (!T.idle()) continue;
      const c = s.call, answer = (a, b) => ok => my === k && T.send({ t: ok ? a : b });
      if (c && c.k === 'hide') { if (c.p === ME) { say('のこり1枚！ 急いでヘソをかくして！'); press(`${pic(ME)}<span class="big">ヘソかくせ！</span><span>おして！</span>`, 4500, 'alarm').then(answer('hide', 'miss')) } else say(`${nm(c.p)}はヘソをかくすかな…`) }
      else if (c) { if (c.w.includes(ME)) press(`${pic(c.p)}<span class="big">ヘソ見えてる！</span><span>早くおすと ${nm(c.p)} +2枚</span>`, 3200, 'alarm').then(answer('catch', 'pass')) }
      else if (s.turn === ME) { Snd.play('mine'); mine() } else say(`${nm(s.turn)}の番`);
    }
  }

  // ---- 開始・保存 ----
  const save = () => store('heso-save', s);
  function begin(from) {
    const g = ++gen; s = from || Game.start(); s.hands.forEach((h, p) => { if (h.length === 1) s.safe[p] = true }); sel = []; busy = true; $('title').hidden = true; $('game').hidden = false; $('call').hidden = true;
    sync(); s.hands.forEach((h, p) => { if (h.length === 1) view.mood[p] = 'hide' }); drawBoard(); all(); acts(); Snd.play('deal'); say(from ? 'つづきから！' : `${nm(s.turn)}からスタート。先の人は手札が1枚多いよ`); scrollTo(0, 0); setTimeout(() => { if (g === gen) loop(g) }, 1300);
  }
  function title() {
    gen++; $('game').hidden = true; $('title').hidden = false; $('rec').textContent = rec.n ? `これまで ${rec.n}回中 ${rec.w}回 勝ち` : ''; $('cont').hidden = !load('heso-save'); for (const b of [$('lv0'), $('lv1')]) { const o = +b.dataset.lv === skill; b.classList.toggle('on', o); b.setAttribute('aria-pressed', o) }
  }
  $('poster').innerHTML = `<ellipse cx="200" cy="232" rx="196" ry="24" fill="#5da05a" stroke="${INK}" stroke-width="2.500"/><path d="M212 98 176 142h22l-14 40 44-54h-22l16-30z" fill="#fff" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><g transform="translate(200 66) scale(2.500)">${Art.cloud}</g>` + [['kon', 18, 'hide'], ['kero', 296, 'hide'], ['mimi', 86, 'hide'], ['pon', 226, '']].map(([k, x, m]) => `<g transform="translate(${x} ${x > 80 && x < 290 ? 146 : 134}) scale(1.050)">${Art.animal(k, m)}</g>`).join('');
  const sv = c => `<svg viewBox="0 0 60 86" aria-hidden="true">${Art.card(c)}</svg>`, rule = (p, b, t) => `<div class="rule">${p}<div><b>${b}</b><span>${t}</span></div></div>`;
  $('help').innerHTML = `<h2>あそびかた</h2>` +
    rule(`<svg viewBox="0 0 124 86" aria-hidden="true">${Art.card({ c: 'ame', k: '4' })}<g transform="translate(64 0)">${Art.card({ c: 'hi', k: '4' })}</g></svg>`, '色か数字を合わせて出す', '手札を先になくした人の勝ち。出せないときや出したくないときは、山札から1枚引く。') +
    rule(`<svg viewBox="0 0 124 100" aria-hidden="true">${['hi', 'kaze', 'yuki'].map((c, i) => `<g transform="translate(${i * 32} ${i * 7})">${Art.card({ c, k: '3' })}</g>`).join('')}</svg>`, '同じ数字は、まとめて出せる', '色がちがっても何枚でもOK。はじめの1枚は、場に出せるカードにする。最後に出した色が次の色。雲は合計ぶん進む(3を3枚なら9マス)。') +
    rule(`<svg viewBox="-39 -34 78 54" aria-hidden="true">${Art.cloud}</svg>`, '出した数字だけ雲が進む', '4を出したら4マス、4を2枚なら8マス。カードをえらぶと、どこに止まるか先に見えるよ。') +
    rule(`<svg viewBox="0 -8 80 100" aria-hidden="true">${Art.animal('kon', 'zap')}</svg>`, 'いなずまマスに止まるとドカン', 'その家の人はカードが2枚ふえる。最後の1枚で自分に落ちると、あがれない。') +
    rule(`<svg viewBox="0 -8 80 100" aria-hidden="true">${Art.animal('pon', 'hide')}</svg>`, 'のこり1枚で「ヘソかくせ！」', '赤いボタンをおし忘れるとカードが2枚ふえる。相手が忘れたら、きみが見つけてふやせる。') +
    `<h2 style="font-size:20px;margin-top:18px">とくべつなカード</h2><div class="kinds">` + rule(sv({ c: 'hi', k: 'dice' }), 'サイコロ雲', 'サイコロの目だけ雲が進む。当たった人は3枚ふえる。') + rule(sv({ c: 'kaze', k: 'turn' }), 'つむじ風', '順番と雲の向きがぎゃくになる。') + rule(sv({ c: 'ame', k: 'teru' }), 'てるてる坊主', '自分の家につける。次のかみなりを1回ふせぐ。') + rule(sv({ c: null, k: 'niji' }), 'にじ', 'いつでも出せて、次の色をえらべる。') + `</div><div class="row" style="margin-top:16px"><button class="btn go" id="close">わかった</button></div>`;
  $('close').onclick = () => $('help').close(); $('how0').onclick = $('how1').onclick = () => { $('help').showModal(); $('help').scrollTop = 0 };
  for (const b of [$('lv0'), $('lv1')]) b.onclick = () => { skill = +b.dataset.lv; store('heso-lv', skill); Snd.unlock(); Snd.play('tap'); title() };
  $('go').onclick = () => { Snd.unlock(); begin() }; $('cont').onclick = () => { Snd.unlock(); const x = load('heso-save'); if (x) begin(x) };
  const lab = () => { $('snd').textContent = Snd.on ? '音あり' : '音なし'; $('snd').setAttribute('aria-pressed', Snd.on); $('spd').textContent = fast ? 'はやい' : 'ふつう'; $('spd').setAttribute('aria-label', '進む速さ: ' + $('spd').textContent) };
  $('snd').onclick = () => { Snd.toggle(); lab() }; $('spd').onclick = () => { fast = !fast; store('heso-fast', fast); lab() }; lab(); if (RM) online(); else title();
  addEventListener('resize', () => { if (view && !$('game').hidden) hand() });
  // ページが新しい版に入れかわっても続きから
  const hot = window.claude?.hot; hot?.snapshot?.(() => ({ s: !$('game').hidden && s && s.winner < 0 ? load('heso-save') || s : null })); const boot = d => { if (d?.s) begin(d.s) }; hot?.ready ? hot.ready(boot) : boot(hot?.data);
}
