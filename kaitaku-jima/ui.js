// ころころ開拓島: 画面と進行。人間は席0、ほかはコンピューター。
{
  const G = Game, { RES, COST, V, E, H, sum } = G, $ = s => document.querySelector(s), KEY = 'kaitaku-save1';
  const HUB = (() => { try { return window.parent !== window && window.parent.Hiroba || null } catch { return null } })(), RM = HUB && HUB.enter(window); let ME = 0, T = null, NAME = ['あなた', 'ペンギン', 'ひよこ', 'うさぎ']; // T=友だちの部屋の卓、ME=自分の席
  const KIND = { road: '道', hut: '小屋', castle: '城' }, five = [0, 1, 2, 3, 4];
  const CARD = {
    tamer: ['竜つかい', '竜を好きな土地へ動かし、近くの人から素材を1つもらう'], star: ['お宝発見', '持っているだけで1点(ほかの人には見えない)'],
    roads: ['道づくり隊', '道を2本、ただで建てる'], gift: ['宝箱', '好きな素材を2つもらう'], call: ['号令', '素材を1種類選び、全員の持っている分をぜんぶもらう']
  };
  let S = null, cfg = { cpu: 3, goal: 10, lv: 2 }, gen = 0, speed = 1, mode = null, sel = null, draft = null, resolve = null, busy = false, seen = {}, asked = {}, fresh = null;
  try { cfg = { ...cfg, ...JSON.parse(localStorage.getItem('kaitaku-cfg') || '{}') }; seen = JSON.parse(localStorage.getItem('kaitaku-seen') || '{}') } catch { }
  const put = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)) } catch { } };
  const sleep = ms => new Promise(r => setTimeout(r, ms / speed)), icons = c => c.map((n, i) => Array(n).fill(Art.res(i)).join('')).join('');
  const once = (k, t) => seen[k] === S.id || seen[k] === 'x' ? '' : t;

  // ---------- タイトル ----------
  function scene() {
    const w = Array.from({ length: 14 }, (_, i) => `<path class="wv" d="M${(i * 83) % 600 - 100} ${30 + i * 22}q10-9 20 0t20 0"/>`).join('');
    const t = [[-87, 0, 0, 6], [0, 0, 3, 8], [87, 0, 4, 5], [-43, 75, 2, 9], [43, 75, 1, 4], [-130, 75, 1, 10], [130, 75, 0, 3]].map(([x, y, t, n]) => `<g transform="translate(${x} ${y})">${Art.tile({ t, n })}</g>`).join('');
    return `<svg viewBox="-30 0 460 330" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${w}<g transform="translate(200 125)"><g fill="#f7e2a8">${[[-87, 0], [0, 0], [87, 0], [-43, 75], [43, 75], [-130, 75], [130, 75]].map(p => `<polygon points="${Art.hexPts(60)}" transform="translate(${p})"/>`).join('')}</g>${t}${Art.road(0, { x: 0, y: 1 }, { x: -.87, y: .5 })}${Art.road(0, { x: 0, y: 1 }, { x: .87, y: .5 })}<g transform="translate(-43 25)">${Art.hut(0)}</g><g transform="translate(43 25) scale(1.2)">${Art.castle(0)}</g><g transform="translate(-87 45)">${Art.hut(1)}</g><g transform="translate(87 45)">${Art.hut(2)}</g><g transform="translate(118 -38) scale(1.35)">${Art.dragon}</g></g></svg>`;
  }
  function title() {
    gen++; S = null; const saved = load(), o = (k, v, l) => `<button class="b ${cfg[k] === v ? 'on' : ''}" data-a="cfg" data-k="${k}" data-v="${v}" aria-pressed="${cfg[k] === v}">${l}</button>`;
    const y = $('.home') ? $('.home').scrollTop : 0;
    $('#app').innerHTML = `<div class="home"><h1>ころころ開拓島</h1>${scene()}<div class="go"><div class="how">
      <div><svg viewBox="0 0 124 104">${`<g transform="translate(0 20) scale(1)">${Art.die(3).replace('<svg', '<svg width="60" height="60"')}</g><g transform="translate(62 20)">${Art.die(5).replace('<svg', '<svg width="60" height="60"')}</g>`}</svg><span>サイコロ2個の<b>合計と同じ数字の土地</b>が、となりに小屋を持つ人へ素材をくれる。</span></div>
      <div><svg viewBox="-40 -40 80 64"><g transform="translate(-18 8)">${Art.hut(0)}</g><g transform="translate(18 4)">${Art.castle(0)}</g></svg><span>素材で<b>道・小屋・城</b>を建てる。小屋は1点、城は2点。</span></div>
      <div><svg viewBox="-22 -20 44 38"><path d="M0-17 5-6 17-5 8 3 11 15 0 9-11 15-8 3-17-5-5-6Z" fill="#ffd23e" stroke="#23201d" stroke-width="2"/></svg><span><b>${cfg.goal}点</b>をめざす。だれかが届いたら、その周の最後に一番の人が勝ち。</span></div></div>
      <div class="opt"><span>あいて</span>${o('cpu', 3, '3人')}${o('cpu', 2, '2人')}</div><div class="opt"><span>ゴール</span>${o('goal', 7, '7点 短め')}${o('goal', 10, '10点 じっくり')}</div><div class="opt"><span>つよさ</span>${o('lv', 1, 'やさしい')}${o('lv', 2, 'ふつう')}</div>
      ${saved ? '<button class="b p big d" data-a="resume">つづきから</button><button class="b big" style="margin-top:12px" data-a="start">新しく始める</button>' : '<button class="b p big d" data-a="start">船を出す!</button>'}</div></div>`; $('.home').scrollTop = y;
  }
  function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.vs && s.phase !== 'over' ? G.upgrade(s) : null } catch { return null } }
  function start(old) {
    if (T && !old) return RM.again(); gen++; asked = {}; mode = sel = draft = null; busy = false; if (old) S = old; else { S = G.create({ names: NAME.slice(0, cfg.cpu + 1), goal: cfg.goal }); S.lv = cfg.lv; S.id = Date.now() }
    const w = Array.from({ length: 26 }, (_, i) => `<path class="wv" d="M${(i * 137) % 900 - 460} ${-330 + i * 27}q9-8 18 0t18 0"/>`).join('');
    $('#app').innerHTML = `<div id="game"><div id="top"></div><div id="mid"><svg id="bd" viewBox="-270 -243 540 486">${w}${Art.board(S)}<g id="rd"></g><g id="tw"></g><g id="dg">${Art.dragon}</g><g id="sp"></g></svg><div id="last"></div><div id="mn"><button class="mn" data-a="rules" aria-label="遊び方と設定"><b>?</b></button><button class="mn" data-a="fast" aria-label="速さを変える"><b>${speed > 1 ? '3倍' : '1倍'}</b></button></div></div><div id="pan"><div id="msg" aria-live="polite"></div><div id="body"></div></div></div>`;
    render(); if (T) return; say(ME, old ? 'つづきから再開!' : '島に着いた!'); loop(gen);
  }

  // ---------- 表示 ----------
  const at = i => `translate(${(H[i].x * 50).toFixed(1)}px,${(H[i].y * 50 - (S.tiles[i].t === 5 ? 8 : 24)).toFixed(1)}px)`;
  function render() {
    const now = S.phase === 'over' ? -1 : G.cur(S);
    $('#top').innerHTML = S.order.map(p => { const q = S.P[p], pt = p === ME ? G.points(S, p) : G.shown(S, p), t = (S.road && S.road.p === p ? '長道' : '') + (S.army && S.army.p === p ? ' 竜王' : ''); return `<div class="pl ${p === now ? 'now' : ''}" id="p${p}" style="--c:${Art.COL[p]}" aria-label="${NAME[p]} ${pt}点 手札${sum(q.res)}枚">${Art.face(p)}${T ? `<em>${NAME[p]}</em>` : ''}<b>${pt}点</b><small>手札${sum(q.res)}</small>${t ? `<i>${t}</i>` : ''}</div>` }).join('') ;
    $('#rd').innerHTML = S.es.map((p, e) => p == null ? '' : `<g${fresh === 'e' + e ? ' class="new"' : ''}>${Art.road(p, V[E[e].a], V[E[e].b])}</g>`).join('');
    $('#tw').innerHTML = S.vs.map((x, v) => x ? { x, v } : null).filter(Boolean).sort((a, b) => V[a.v].y - V[b.v].y).map(({ x, v }) => `<g transform="translate(${V[v].x * 50} ${V[v].y * 50})"><g${fresh === 'v' + v ? ' class="new"' : ''}>${x.l === 2 ? Art.castle(x.p) : Art.hut(x.p)}</g></g>`).join('');
    $('#dg').style.transform = at(S.dragon); $('#last').innerHTML = S.dice ? S.dice.map(n => `<i>${Dice3D.img(n)}</i>`).join('') : ''; fresh = null;
  }
  function msg(face, big, small = '') { $('#msg').innerHTML = `${face == null ? '' : Art.face(face)}<div>${big}${small ? `<small>${small}</small>` : ''}</div>` }
  function hand(flash = []) { const P = S.P[ME]; return `<div class="hand">${five.map(i => `<div class="hc ${P.res[i] ? '' : 'z'} ${flash.includes(i) ? 'up' : ''}" id="r${i}">${Art.res(i)}<b>${P.res[i]}</b><small>${RES[i]}</small></div>`).join('')}<div class="hc coin" title="はずれコイン">${Art.coin}<b>${P.miss}</b><small>はずれ</small></div></div>` }
  const body = h => { $('#body').innerHTML = `<div style="display:grid;gap:9px">${h}</div>` };
  const mark = (h, n) => { $('#h' + h).classList.toggle('hit', n) };
  const lack = c => five.filter(i => S.P[ME].res[i] < c[i]).map(i => `${RES[i]}${c[i] - S.P[ME].res[i]}`).join('・');

  // 次に何をすればいいかの一言
  function tip() {
    const P = S.P[ME]; if (S.free) return `ただで建てられる道があと${S.free}本`;
    const cs = [['castle', '城', G.castleSpots(S, ME).length], ['hut', '小屋', G.hutSpots(S, ME).length]].filter(x => x[2] && G.count(S, ME, x[0]) < G.LIMIT[x[0]]);
    for (const [k, l] of cs) if (G.can(P, COST[k])) return `いま${l}が建てられる!`;
    if (P.miss >= G.MISS) return `はずれ${G.MISS}枚! 「交換」で素材1つに`;
    const g = Cpu.goals(S, ME)[0]; if (!g) return 'できることがなければ番をおわろう'; const l = lack(g.cost), nm = KIND[g.k] || 'カード';
    if (g.k === 'road' && !l) return '道をのばすと、小屋を建てられる角がふえる'; return l ? `おすすめは${nm}。あと ${l}` : `いま${nm}に使える素材がある`;
  }
  function info(v) { return V[v].h.map(h => S.tiles[h]).filter(t => t.t < 5).map(t => `${Art.res(t.t)}${t.n}`).join(' ') || '素材なし' }
  function spots() {
    const g = $('#sp'); if (!mode) { g.innerHTML = ''; return }
    const k = mode, list = k === 'dragon' ? G.dragonSpots(S, ME) : k === 'road' ? G.roadSpots(S, ME) : k === 'castle' ? G.castleSpots(S, ME) : G.hutSpots(S, ME, S.phase === 'setup'); mode = k; spots.list = list;
    let best = []; if (k === 'hut' && S.phase === 'setup') best = [...list].sort((a, b) => Cpu.site(S, ME, b) - Cpu.site(S, ME, a)).slice(0, 4);
    const c = i => k === 'dragon' ? H[i] : k === 'road' ? E[i] : V[i];
    g.innerHTML = list.map(i => { const p = c(i), s = sel === i, b = best.includes(i); return `<g class="sp ${s ? 'sel' : ''}" data-i="${i}" tabindex="0" role="button" aria-label="${k === 'dragon' ? '土地' : KIND[k] + 'の場所'}${i}" transform="translate(${p.x * 50} ${p.y * 50})">${k === 'dragon' ? `<polygon points="${Art.hexPts(43)}"/>` : `<circle class="r" r="${s ? 13 : b ? 12 : k === 'castle' ? 17 : 8}" ${k === 'castle' ? 'fill-opacity=".4"' : ''}/>${b && !s ? '<path d="M0-8 2.4-2.8 8-2.4 3.8 1.4 5 7 0 4-5 7-3.8 1.4-8-2.4-2.4-2.8Z" fill="#e63b2e"/>' : ''}`}${s && k !== 'dragon' ? `<g opacity=".95" transform="${k === 'road' ? '' : 'translate(0 -4)'}">${k === 'road' ? Art.road(ME, { x: V[E[i].a].x - p.x, y: V[E[i].a].y - p.y }, { x: V[E[i].b].x - p.x, y: V[E[i].b].y - p.y }) : k === 'hut' ? Art.hut(ME) : Art.castle(ME)}</g>` : ''}</g>` }).join('');
  }

  // ---------- 自分の番の画面 ----------
  function panel() {
    spots(); const P = S.P[ME], back = '<button class="b" data-a="back">やめる</button>';
    if (S.phase === 'setup') {
      const n = S.step >= S.n ? 2 : 1;
      if (mode === 'hut') sel == null ? msg(ME, `${n}けん目の小屋をどこに建てる?`, `数字の下の点が多い土地ほど、よく素材が出る。<b>赤い星はおすすめ</b>${n === 2 ? '。2けん目のまわりの素材はすぐもらえる' : ''}`) : msg(ME, `ここでもらえる素材<br>${info(sel)}`, '数字は、サイコロの合計がいくつのときに出るか');
      else msg(ME, sel == null ? 'つづけて道を1本のばそう' : 'この向きに道をのばす?', sel == null ? '道の先に、次の小屋を建てられる' : '');
      return body(hand() + (sel == null ? '' : `<button class="b p d" data-a="ok">${mode === 'hut' ? 'ここに建てる' : 'ここに道をのばす'}</button>`));
    }
    if (S.phase === 'roll') { msg(ME, 'あなたの番!', once('roll', 'サイコロの合計と同じ数字の土地から、素材が出るよ')); return body(hand() + '<button class="b p d" style="min-height:74px;font-size:24px" data-a="roll">サイコロをふる</button>') }
    if (S.phase === 'discard') {
      const need = Math.floor(sum(P.res) / 2), left = need - sum(draft); msg(ME, `手札が${sum(P.res)}枚もある! 竜に${need}枚とられる`, left ? `いらない素材をあと${left}枚えらぼう` : 'これでよければ決定');
      return body(`<div class="st">${five.filter(i => P.res[i]).map(i => `<div>${Art.res(i)}<span>${RES[i]}</span><div class="ctl"><span>${P.res[i]}枚から</span><button data-a="dn" data-i="${i}" ${draft[i] ? '' : 'disabled'} aria-label="${RES[i]}をへらす">−</button><b>${draft[i]}</b><button data-a="up" data-i="${i}" ${left && draft[i] < P.res[i] ? '' : 'disabled'} aria-label="${RES[i]}をふやす">+</button></div></div>`).join('')}</div><button class="b d ${left ? 'off' : 'p'}" data-a="discard">わたす</button>`);
    }
    if (S.phase === 'dragon') {
      if (sel != null && draft) { msg(ME, 'だれから素材を1つもらう?'); return body(hand() + `<div class="row">${draft.map(p => `<button class="b" data-a="from" data-i="${p}">${NAME[p]}<br><small>手札${sum(S.P[p].res)}枚</small></button>`).join('')}</div>`) }
      msg(ME, sel == null ? '竜をどこへ動かす?' : 'ここに竜を置く?', '竜のいる土地は素材が出ない。となりに小屋がある人から素材を1つもらえる。2点以下の人の土地には置けない'); return body(hand() + (sel == null ? '' : '<button class="b p d" data-a="ok">ここに置く</button>'));
    }
    if (S.offer) {
      const o = S.offer; if (o.p !== ME) { msg(o.p, `「${icons(o.give)}をあげるから<br>${icons(o.get)}をくれない?」`, `${NAME[o.p]}は いま${G.shown(S, o.p)}点`); return body(hand() + '<div class="row"><button class="b" data-a="no">ことわる</button><button class="b p" data-a="yes">いいよ!</button></div>') }
      const y = o.to.filter(p => o.ans[p]); msg(ME, y.length ? 'だれと交換する?' : 'だれも交換してくれなかった', y.length ? '' : '相手が欲しい素材でないと、うなずいてくれない'); return body(hand() + `<div class="row">${y.map(p => `<button class="b p" data-a="with" data-i="${p}">${NAME[p]}</button>`).join('')}<button class="b" data-a="nodeal">${y.length ? 'やめる' : 'もどる'}</button></div>`);
    }
    if (mode && mode !== 'dragon') {
      const why = { road: '道の先に、次の小屋を建てられる', hut: 'となりの角がどれも空いている、自分の道の先にだけ建てられる', castle: '小屋を城にすると、素材が2倍もらえて2点になる' }[mode];
      msg(ME, sel == null ? `${KIND[mode]}をどこに建てる?` : mode === 'road' ? 'ここに道をのばす?' : `ここでもらえる素材${mode === 'castle' ? '(2倍)' : ''}<br>${info(sel)}`, sel == null ? why : ''); return body(hand() + `<div class="row">${S.free ? '' : back}${sel == null ? '' : '<button class="b p d" data-a="ok">建てる!</button>'}</div>`);
    }
    if (draft && draft.k === 'trade') {
      const r = G.rate(S, ME), g = draft.give, t = draft.get, kinds = five.filter(i => g[i]), one = kinds.length === 1 ? kinds[0] : -1, bank = one >= 0 && g[one] === r[one] && sum(t) === 1;
      msg(ME, 'なにを交換する?', `倉庫なら同じ素材${Math.max(...r)}枚${five.filter(i => r[i] < Math.max(...r)).map(i => `(${RES[i]}は${r[i]}枚)`).join('')}で好きな1つ`);
      const col = (a, w, i) => `<div class="ctl"><button data-a="tdn" data-w="${w}" data-i="${i}" ${a[i] ? '' : 'disabled'} aria-label="へらす">−</button><b>${a[i]}</b><button data-a="tup" data-w="${w}" data-i="${i}" ${w === 'give' && a[i] >= P.res[i] || (w === 'give' ? t : g)[i] || a[i] > 5 ? 'disabled' : ''} aria-label="ふやす">+</button></div>`;
      return body(`<div class="two"><span></span><span>あげる</span><span>もらう</span>${five.map(i => `<span class="own">${Art.res(i)}持ち${P.res[i]}</span>${col(g, 'give', i)}${col(t, 'get', i)}`).join('')}</div>${P.miss >= G.MISS ? `<button class="b p" data-a="coins">はずれコイン${G.MISS}枚で好きな素材1つ</button>` : ''}<div class="row">${back}<button class="b ${bank ? 'p' : 'off'}" data-a="bank">倉庫と<br>交換</button><button class="b ${sum(g) && sum(t) && S.asks < 3 ? 'p' : 'off'}" data-a="ask">人に聞く<br><small>${S.asks < 3 ? `あと${3 - S.asks}回` : 'もう聞けない'}</small></button></div>`);
    }
    if (draft && draft.k === 'pick') { msg(ME, draft.q, draft.n > 1 ? `あと${draft.n - draft.got.length}つ` : ''); return body(hand() + `<div class="pick">${five.map(i => `<button class="b" data-a="pick" data-i="${i}">${Art.res(i)}${RES[i]}</button>`).join('')}</div>${back}`) }
    if (draft && draft.k === 'cards') {
      msg(ME, '発見カード', `使えるのは1ターンに1枚。買ったカードは次の番から。のこり${S.deck.length}枚`); const n = {}; P.cards.forEach(c => { const x = n[c.k] = n[c.k] || { all: 0, ok: 0 }; x.all++; if (!c.new) x.ok++ });
      return body(`<div class="row"><button class="b ${G.can(P, COST.card) && S.deck.length ? 'p' : 'off'}" data-a="buy"><span style="display:flex;justify-content:center;align-items:center;gap:4px;white-space:nowrap">買う ${icons(COST.card)}</span></button>${back}</div><div class="cards">${Object.keys(n).map(k => `<div class="cd">${Art.cardArt[k]}<div><b>${CARD[k][0]}${n[k].all > 1 ? ' ×' + n[k].all : ''}</b>${CARD[k][1]}</div>${k === 'star' ? '' : `<button class="b ${n[k].ok && !S.played ? 'p' : 'off'}" data-a="play" data-k="${k}">使う</button>`}</div>`).join('') || '<span class="lb">まだ持っていない。竜つかい・宝箱・1点のお宝などが出る</span>'}</div>`);
    }
    msg(ME, tip(), once('main', '素材があるだけ、何回でも建てられる'));
    const b = (k, l) => { const n = k === 'road' ? G.roadSpots(S, ME).length : k === 'hut' ? G.hutSpots(S, ME).length : G.castleSpots(S, ME).length, ok = G.can(P, COST[k]) && n && G.count(S, ME, k) < G.LIMIT[k]; return `<button class="b a ${ok ? 'p' : 'off'}" data-a="build" data-k="${k}">${Art.icon[k]}<span>${l}</span><span class="c">${icons(COST[k])}</span></button>` };
    body(hand() + `<div class="acts">${b('road', '道')}${b('hut', '小屋')}${b('castle', '城')}<button class="b a t" data-a="cards">カード<small>${P.cards.length}枚</small></button><button class="b a t" data-a="trade">交換<small>人・倉庫</small></button><button class="b a t on" data-a="end">番をおわる<small>次の人へ</small></button></div>`);
  }
  const ask = () => new Promise(r => {
    resolve = r; sel = null; draft = null; mode = S.phase === 'setup' ? (S.from == null ? 'hut' : 'road') : S.phase === 'dragon' ? 'dragon' : S.phase === 'main' && S.free ? 'road' : null;
    if (S.phase === 'discard') draft = [0, 0, 0, 0, 0]; if (S.phase === 'roll') Snd.play('turn'); panel();
  });
  function act(a) { if (!resolve) return; if (S.phase === 'roll') seen.roll = 'x'; if (a.t === 'end') { seen.main = 'x'; put('kaitaku-seen', seen) } const r = resolve; resolve = null; mode = null; spots(); body(hand()); r(a) }
  function no(t) { Snd.play('no'); if (t) { const s = $('#msg div'); s.innerHTML = t } }

  // ---------- 演出 ----------
  function banner(t, s = '') { const d = document.createElement('div'); d.className = 'ban d'; d.innerHTML = t + (s ? `<small>${s}</small>` : ''); $('#mid').append(d); setTimeout(() => d.remove(), 1500 / speed); return sleep(1500) }
  function say(p, t) { const c = $('#p' + p); if (!c) return; const r = c.getBoundingClientRect(), d = document.createElement('div'); d.className = 'bub'; d.textContent = t; $('#mid').append(d); const w = d.offsetWidth / 2 + 6; d.style.left = Math.min(innerWidth - w, Math.max(w, r.left + r.width / 2)) + 'px'; setTimeout(() => d.remove(), 1500) }
  function fly(html, from, to, delay) {
    const m = $('#mid').getBoundingClientRect(), a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), d = document.createElement('div'); d.className = 'fly'; d.innerHTML = html; d.style.left = a.left + a.width / 2 - 17 - m.left + 'px'; d.style.top = a.top + a.height / 2 - 17 - m.top + 'px'; $('#mid').append(d);
    setTimeout(() => { d.style.transform = `translate(${b.left + b.width / 2 - a.left - a.width / 2}px,${b.top + b.height / 2 - a.top - a.height / 2}px)`; d.style.opacity = .3 }, 30 + delay); setTimeout(() => d.remove(), 650 + delay);
  }
  async function show(ev) {
    for (const e of ev) {
      const who = e.p != null ? NAME[e.p] : ''; switch (e.e) {
        case 'build': fresh = (e.k === 'road' ? 'e' : 'v') + e.at; render(); Snd.play(e.k); if (e.p !== ME) { msg(e.p, `${who}が${KIND[e.k]}を建てた`); body(hand()) } await sleep(e.k === 'road' ? 450 : 650); break;
        case 'start': await banner('開拓スタート!', '2か12が出たら大当たり! 全員が好きな素材1つ分のコインをもらえる'); break;
        case 'turn': render(); if (e.p !== ME) { msg(e.p, `${who}の番`); body(hand()); await sleep(350) } break;
        case 'roll': {
          msg(e.p, `${e.p === ME ? 'あなた' : who}がサイコロをふった`); $('#last').innerHTML = '<i></i><i></i>'; const m = $('#mid').getBoundingClientRect(), T2 = $('#last').children;
          await Dice3D.throw({ dice: e.d.map((v, i) => ({ v, to: T2[i] })), area: { x: Math.max(m.left, innerWidth / 2 - 300), y: m.top + m.height * .16, w: Math.min(m.width, 600), h: m.height * .68 }, size: 70, speed, rest: 420, style: 'white', from: e.p === ME ? 'bottom' : 'top', onland: i => T2[i] && T2[i].replaceChildren(Dice3D.still(e.d[i])) }); if (!S) return;
          Snd.play('land'); msg(e.p, `合計は <span class="d" style="font-size:26px">${e.n}</span>`); await sleep(420); break;
        }
        case 'gain': {
          if (!e.got.length && !e.miss) break; const mine = e.got.filter(g => g.p === ME), hs = [...new Set(e.got.map(g => g.h))]; hs.forEach(h => mark(h, true)); let k = 0;
          for (const g of e.got) for (let j = 0; j < g.n; j++) { const dl = k++ * 90 / speed; fly(Art.res(g.t), $('#h' + g.h + ' .tk') || $('#h' + g.h), $('#p' + g.p), dl); setTimeout(() => Snd.play('gain', g.t), dl + 350) }
          if (e.miss && e.miss.includes(ME)) { msg(ME, `${e.got.length ? 'あなたは' : '全員'}はずれ…`, `はずれコイン+1。${G.MISS}枚で好きな素材と交換できる`); if (!e.got.length) Snd.play('miss') } else if (mine.length) msg(ME, `${mine.map(g => Array(g.n).fill(Art.res(g.t)).join('')).join('')}をもらった!`);
          await sleep(k ? 750 + k * 60 : 700); render(); body(hand(mine.map(g => g.t))); await sleep(350); hs.forEach(h => mark(h, false)); break;
        }
        case 'lucky': Snd.play('title'); render(); body(hand()); $('.hc.coin').classList.add('up'); await banner('大当たり!', `全員にはずれコイン+${G.LUCKY}枚。好きな素材1つとかえられる`); break;
        case 'seven': Snd.play('roar'); await banner('7だ! 竜があばれる', e.wait.length ? '手札が8枚以上の人は、半分とられる' : 'サイコロをふった人が竜を動かす'); break;
        case 'lost': render(); if (e.p !== ME) { say(e.p, `${sum(e.res)}枚とられた…`); await sleep(500) } break;
        case 'dragon': Snd.play('roar'); $('#dg').style.transform = at(e.at); if (e.p !== ME) msg(e.p, `${who}が竜を動かした`, '竜のいる土地からは素材が出ない'); await sleep(900); break;
        case 'steal': Snd.play('steal'); fly(e.p === ME || e.from === ME ? Art.res(e.r) : '<svg viewBox="0 0 34 34"><rect x="7" y="3" width="20" height="28" rx="3" fill="#0d6f8c" stroke="#23201d" stroke-width="2"/></svg>', $('#p' + e.from), $('#p' + e.p), 0); msg(e.p, e.p === ME ? `${NAME[e.from]}から${Art.res(e.r)}をもらった` : e.from === ME ? `${who}に${Art.res(e.r)}をとられた!` : `${who}が${NAME[e.from]}から素材をとった`); await sleep(900); render(); body(hand(e.p === ME ? [e.r] : [])); await sleep(250); break;
        case 'bank': case 'coin': Snd.play('trade'); render(); if (e.p !== ME) { msg(e.p, `${who}は${e.e === 'coin' ? 'はずれコインを' : `倉庫で${Art.res(e.give)}×${e.n}を`}${Art.res(e.get)}にかえた`); await sleep(650) } else { body(hand([e.get])); await sleep(300) } break;
        case 'card': Snd.play('card'); render(); if (e.p === ME) { await banner(CARD[e.k][0], CARD[e.k][1]) } else { msg(e.p, `${who}が発見カードを買った`); await sleep(600) } break;
        case 'play': Snd.play('card'); render(); await banner(`${CARD[e.k][0]}!`, `${e.p === ME ? 'あなた' : who}がカードを使った${e.k === 'call' ? `。${RES[e.r]}をぜんぶ集める` : ''}`); break;
        case 'called': Snd.play('trade'); render(); body(hand()); say(e.p, `${RES[e.r]}を${e.n}枚もらった!`); await sleep(600); break;
        case 'offer': Snd.play('ask'); if (e.p !== ME) { msg(e.p, `${icons(e.give)}をあげるから${icons(e.get)}をくれない?`); await sleep(350) } else { msg(ME, 'みんなに聞いている…'); body(hand()) } break;
        case 'answer': if (S.offer && S.offer.p === ME) { say(e.p, e.yes ? 'いいよ!' : 'うーん、やめておく'); await sleep(450) } break;
        case 'nodeal': break;
        case 'deal': Snd.play('trade'); render(); body(hand(e.p === ME ? five.filter(i => e.get[i]) : e.with === ME ? five.filter(i => e.give[i]) : [])); msg(e.p, `${who}と${NAME[e.with]}が交換した`, `${who}:${five.filter(i => e.give[i]).map(i => RES[i] + e.give[i]).join('・')} ⇔ ${NAME[e.with]}:${five.filter(i => e.get[i]).map(i => RES[i] + e.get[i]).join('・')}`); await sleep(1000); break;
        case 'title': Snd.play('title'); render(); await banner(e.k === 'road' ? 'いちばん長い道!' : '竜王!', `${e.p === ME ? 'あなた' : who}に+2点${e.k === 'road' ? `(道${e.n}本つづき)` : '(竜つかいを3回以上)'}`); break;
        case 'final': Snd.play('final'); await banner('さいごの1周!', `${e.p === ME ? 'あなた' : who}が${S.goal}点にとどいた。この周の終わりに一番の人が勝ち`); break;
        case 'tie': Snd.play('final'); await banner('同点! もう1周'); break;
      } if (!S) return;
    }
  }
  async function loop(g) {
    while (g === gen && S && S.phase !== 'over') {
      const w = G.waiting(S), p = w.find(x => x !== ME) ?? ME; let a;
      if (p === ME) {
        const o = S.offer, k = o && o.p !== ME ? o.p + ':' + o.give + ':' + o.get : null;
        // 払えない相談と、さっきことわったばかりの同じ相談は聞かない
        if (k && (!G.can(S.P[ME], o.get) || asked[k] > S.round - 3)) a = { t: 'answer', yes: false }; else if (o && o.p === ME && !o.to.some(q => o.ans[q])) { msg(ME, 'だれも交換してくれなかった', '相手が欲しい素材でないと、うなずいてくれない'); await sleep(1100); a = { t: 'deal' } } else { a = await ask(); if (k && !a.yes) asked[k] = S && S.round }
      } else { if (S.phase === 'main' && !S.offer) await sleep(320); if (g !== gen) return; a = Cpu.next(S, p, S.lv) }
      if (g !== gen || !S) return; const ev = G.apply(S, p, a); if (!ev) { console.error('だめな操作', p, JSON.stringify(a), S.phase); if (p !== ME) { G.apply(S, p, { t: 'end' }) } else no(); continue }
      put(KEY, S.phase === 'over' ? null : S); await show(ev); if (g !== gen) return;
    }
    if (g === gen && S) ending();
  }
  // ---------- 友だちの部屋 ----------
  const RULE = {
    create(seats) { const s = G.create({ names: seats.map(x => x.name), goal: 7 }); s.id = Date.now(); s.lv = 2; return s }, waiting: s => G.waiting(s), over: s => s.phase === 'over', apply: (s, p, a) => G.apply(s, p, a), cpu: (s, p) => Cpu.next(s, p, 2), fallback: { t: 'end' },
    limit: s => s.offer && s.offer.to.some(p => s.offer.ans[p] == null) ? 25000 : s.phase === 'main' ? 90000 : 60000,
    mask(s, me) { s.deck = s.deck.map(() => 'x'); s.bag = []; if (s.phase !== 'over') s.P.forEach((q, p) => { if (p !== me) q.cards = q.cards.map(() => ({ k: 'x', new: true })) }); return s },
    maskEv(e, me) { if (e.e === 'card' && e.p !== me) delete e.k; if (e.e === 'steal' && e.p !== me && e.from !== me) e.r = 0; return e }
  };
  async function online() {
    T = HUB.table(RM, RULE); ME = T.me; NAME = T.seats.map((x, p) => p === ME ? 'あなた' : x.cpu ? NAME[p] : x.name); $('#app').innerHTML = '<div class="end"><h2>みんなの準備を待っているよ…</h2></div>'; let k = 0;
    for (; ;) {
      const m = await T.next(), first = !S, open = resolve;
      if (!first && !m.jump && open && S.phase === 'discard' && m.S.phase === 'discard' && G.waiting(m.S).includes(ME)) { S = m.S; render(); continue } // ほかの人がわたしただけ。自分の選びかけは残す
      const my = ++k; resolve = null; mode = sel = draft = null; S = m.S; 
      if (first || m.jump) { start(S); if (first && !S.step) say(ME, '島に着いた!') } else { spots(); await show(m.ev); render() }
      if (S.phase === 'over') return ending(); if (!T.idle()) continue;
      const w = G.waiting(S), o = S.offer;
      if (!w.includes(ME)) { body(hand()); const n = w.filter(p => !T.seats[p].cpu); if (n.length) msg(n[0], o ? 'へんじを待っているよ…' : `${n.map(p => NAME[p]).join('と')}を待っているよ…`); continue }
      const key = o && o.p !== ME ? o.p + ':' + o.give + ':' + o.get : null;
      if (key && (!G.can(S.P[ME], o.get) || asked[key] > S.round - 3)) T.send({ t: 'answer', yes: false });
      else if (o && o.p === ME && !o.to.some(q => o.ans[q])) { msg(ME, 'だれも交換してくれなかった', '相手が欲しい素材でないと、うなずいてくれない'); await sleep(1100); T.send({ t: 'deal' }) }
      else ask().then(a => { if (my !== k) return; if (key && !a.yes) asked[key] = S.round; T.send(a) });
    }
  }
  function ending() {
    const w = S.winner, r = S.P.map((_, p) => p).sort((a, b) => (b === w) - (a === w) || G.points(S, b) - G.points(S, a)), id = S.id; Snd.play(w === ME ? 'win' : 'lose');
    const part = p => [['小屋', G.count(S, p, 'hut'), 1], ['城', G.count(S, p, 'castle'), 2], ['お宝', S.P[p].cards.filter(c => c.k === 'star').length, 1], ['長い道', S.road && S.road.p === p ? 1 : 0, 2], ['竜王', S.army && S.army.p === p ? 1 : 0, 2]].filter(x => x[1]).map(x => `${x[0]} ${x[1] * x[2]}点`).join('、');
    $('#app').innerHTML = `<div class="end"><h1>${w === ME ? 'あなたの勝ち!' : NAME[w] + 'の勝ち'}</h1>${Art.face(w)}${r.map((p, i) => `<div class="rk ${p === w ? 'w' : ''}"><b>${i + 1}</b>${Art.face(p)}<div>${NAME[p]}<small>${part(p)}</small></div><b>${G.points(S, p)}点</b></div>`).join('')}<div class="row" style="margin-top:18px"><button class="b" data-a="home">${!T ? 'タイトルへ' : RM.host ? 'ほかのゲーム' : '部屋にもどる'}</button>${T && !RM.host ? '' : '<button class="b p" data-a="start">もう1回</button>'}</div>${T && !RM.host ? '<p>次は部屋を作った人がえらぶよ</p>' : ''}</div>`;
  }
  function rules() {
    const pr = [['road', '道', ''], ['hut', '小屋', '1点'], ['castle', '城', '2点']].map(([k, l, p]) => `${Art.icon[k]}<span>${l}</span><span>${icons(COST[k])}</span><span>${p}</span>`).join('');
    $('#rules').innerHTML = `<h2>遊び方</h2><div class="price">${pr}${Art.cardArt.gift.replace('ca', 'bi')}<span>カード</span><span>${icons(COST.card)}</span><span></span></div>
      <h3>番がきたら</h3><p>サイコロをふる。合計と同じ数字の土地が、角に小屋がある全員へ素材を1つくれる。城なら2つ。そのあと、建てる・交換する・カードを使うを好きなだけ。</p>
      <h3>建てる場所</h3><p>小屋は自分の道の先で、となりの角がどれも空いている所だけ。城は自分の小屋を建てかえる。</p>
      <h3>出目はかたよらない</h3><p>サイコロの目は36回分の袋から順に出る。36回のうち、6・8は5回ずつ、5・9は4回ずつ、3・4・10・11は3回ずつ必ず出る。7は4回。</p>
      <h3>2か12が出たら大当たり</h3><p>36回に1回ずつ。2と12の土地はなく、かわりに全員がはずれコインを4枚もらう。4枚で好きな素材1つ。</p>
      <h3>7が出たら竜</h3><p>手札8枚以上の人は半分とられる。ふった人は竜を動かし、その土地の人から素材を1つもらう。竜のいる土地は素材が出ない。2点以下の人はねらわれない。</p>
      <h3>交換</h3><p>みんなに聞くか、倉庫に同じ素材4枚で好きな1つ。港の船の角に小屋があると3枚(絵つきの港はその素材2枚)でよくなる。</p>
      <h3>ボーナス</h3><p>いちばん長い道(5本以上)で+2点。竜つかいを3回以上、いちばん多く使うと「竜王」で+2点。</p>
      <h3>公平にするしくみ</h3><p>順番はくじ引き。自分だけ素材が出なかったら「はずれコイン」がたまり、4枚で好きな素材1つ。始めの場所選びは後の番ほど有利なので、先の番ほどコインを多く持って始める。だれかがゴールしても、その周の最後まで全員が同じ回数遊ぶ。同点なら延長(2周まで。それでも同点なら手札の多い人)。</p>
      <div class="row wrap"><button class="b" data-a="snd">音:${Snd.on ? 'あり' : 'なし'}</button>${S ? `<button class="b" data-a="home">${T ? '部屋にもどる' : 'タイトルへ'}</button>` : ''}<button class="b p" data-a="close">とじる</button></div>`; if (!$('#rules').open) $('#rules').showModal(); $('#rules').scrollTop = 0;
  }

  // ---------- 操作 ----------
  function choose(i) { if (!mode || !resolve) return; sel = i; draft = null; Snd.play('tap'); panel() }
  const A = {
    cfg(d) { cfg[d.k] = +d.v; put('kaitaku-cfg', cfg); title() }, start() { start() }, resume() { const s = load(); s ? start(s) : title() }, home() { $('#rules').close(); T ? RM.exit() : title() }, rules, close() { $('#rules').close() }, snd() { Snd.toggle(); rules() },
    fast() { speed = speed > 1 ? 1 : 3; $('[data-a=fast] b').textContent = speed > 1 ? '3倍' : '1倍' },
    roll() { act({ t: 'roll' }) }, end() { act({ t: 'end' }) }, back() { mode = sel = draft = null; panel() }, yes() { act({ t: 'answer', yes: true }) }, no() { act({ t: 'answer', yes: false }) }, with(d) { act({ t: 'deal', with: +d.i }) }, nodeal() { act({ t: 'deal' }) },
    build(d) {
      const k = d.k, l = lack(COST[k]), n = k === 'road' ? G.roadSpots(S, ME) : k === 'hut' ? G.hutSpots(S, ME) : G.castleSpots(S, ME);
      if (G.count(S, ME, k) >= G.LIMIT[k]) return no(`${KIND[k]}はもう全部使った${k === 'hut' ? '。城に建てかえると小屋がもどる' : ''}`); if (!n.length) return no(k === 'hut' ? '建てられる角がない。先に道をのばそう' : k === 'castle' ? '建てかえる小屋がない' : '道をのばせる場所がない'); if (l) return no(`${KIND[k]}には あと ${l} が必要`);
      mode = k; sel = n.length === 1 ? n[0] : null; panel();
    },
    ok() {
      if (sel == null) return; if (mode === 'dragon') { const v = G.victims(S, ME, sel); if (v.length > 1) { draft = v; return panel() } return act({ t: 'dragon', at: sel, from: v[0] }) }
      act({ t: mode, at: sel });
    },
    from(d) { act({ t: 'dragon', at: sel, from: +d.i }) },
    up(d) { draft[d.i]++; panel() }, dn(d) { draft[d.i]--; panel() }, discard() { const n = Math.floor(sum(S.P[ME].res) / 2) - sum(draft); n ? no(`あと${n}枚えらぼう`) : act({ t: 'discard', res: draft }) },
    trade() { draft = { k: 'trade', give: [0, 0, 0, 0, 0], get: [0, 0, 0, 0, 0] }; panel() }, tup(d) { draft[d.w][d.i]++; panel() }, tdn(d) { draft[d.w][d.i]--; panel() },
    ask() { if (S.asks >= 3) return no('この番はもう3回聞いた'); if (!sum(draft.give) || !sum(draft.get)) return no('「あげる」と「もらう」を1つ以上えらぼう'); act({ t: 'offer', give: draft.give, get: draft.get }) },
    bank() { const r = G.rate(S, ME), g = draft.give, k = five.filter(i => g[i]); if (k.length !== 1 || g[k[0]] !== r[k[0]] || sum(draft.get) !== 1) return no(`倉庫は、同じ素材 ${five.map(i => RES[i] + r[i]).join('・')} 枚で好きな1つ`); act({ t: 'bank', give: k[0], get: draft.get.findIndex(Boolean) }) },
    coins() { if (S.P[ME].miss < G.MISS) return no(`はずれコインが${G.MISS}枚いる`); draft = { k: 'pick', q: 'どの素材をもらう?', n: 1, got: [], go: r => ({ t: 'coin', get: r[0] }) }; panel() },
    pick(d) { draft.got.push(+d.i); if (draft.got.length === draft.n) act(draft.go(draft.got)); else panel() },
    cards() { draft = { k: 'cards' }; panel() }, buy() { const l = lack(COST.card); if (!S.deck.length) return no('カードはもうない'); if (l) return no(`カードには あと ${l} が必要`); act({ t: 'card' }) },
    play(d) {
      if (S.played) return no('カードは1ターンに1枚まで'); if (!S.P[ME].cards.some(c => c.k === d.k && !c.new)) return no('買ったカードは次の番から使える');
      if (d.k === 'gift') draft = { k: 'pick', q: '好きな素材を2つえらぼう', n: 2, got: [], go: r => ({ t: 'play', k: 'gift', get: five.map(i => r.filter(x => x === i).length) }) }; else if (d.k === 'call') draft = { k: 'pick', q: 'どの素材を全員から集める?', n: 1, got: [], go: r => ({ t: 'play', k: 'call', r: r[0] }) };
      else { if (d.k === 'roads' && (!G.roadSpots(S, ME).length || G.count(S, ME, 'road') >= G.LIMIT.road)) return no('道をのばせる場所がない'); return act({ t: 'play', k: d.k }) } panel();
    }
  };
  document.addEventListener('click', e => {
    Snd.unlock(); const b = e.target.closest('[data-a]'); if (b) { Snd.play('tap'); return A[b.dataset.a](b.dataset) }
    const bd = e.target.closest('#bd'); if (!bd || !mode || !spots.list) return; const m = bd.getScreenCTM().inverse(), x = (e.clientX * m.a + m.e) / 50, y = (e.clientY * m.d + m.f) / 50, c = i => mode === 'dragon' ? H[i] : mode === 'road' ? E[i] : V[i];
    let best = null, d = mode === 'dragon' ? .95 : .7; spots.list.forEach(i => { const l = Math.hypot(c(i).x - x, c(i).y - y); if (l < d) { d = l; best = i } }); if (best != null) choose(best);
  });
  document.addEventListener('keydown', e => { const s = e.target.closest && e.target.closest('.sp'); if (s && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); choose(+s.dataset.i) } });
  const boot = d => { if (d && d.S && d.S.vs && d.S.phase !== 'over') start(G.upgrade(d.S)); else title() }, hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => ({ S })); RM ? online() : hot && hot.ready ? hot.ready(boot) : boot(hot && hot.data);
}
