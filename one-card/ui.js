// 画面。ひとり用も友だちの部屋も、「卓」T から1手ずつ受け取って動きと音にする(部屋の卓は table.js、ひとり用の卓は下の solo)。
{
  const HUB = (() => { try { return window.parent !== window && window.parent.Hiroba || null } catch { return null } })(), RM = HUB && HUB.enter(window);
  const $ = i => document.getElementById(i), load = k => { try { return JSON.parse(localStorage.getItem('onecard-' + k)) } catch { return null } }, store = (k, v) => { try { v == null ? localStorage.removeItem('onecard-' + k) : localStorage.setItem('onecard-' + k, JSON.stringify(v)) } catch { } };
  const { CARD, GOAL, WIN } = Game, copy = x => JSON.parse(JSON.stringify(x)), CN = c => CARD[c].n;
  const TXT = { 1: '1人の正体を言う。あたったら、その人は脱落', 2: '1人の正体を、こっそり見る', 3: '1人と正体をくらべて、小さいほうが脱落', 4: '次の自分の番まで、だれにもねらわれない', 5: '1人の正体をすてさせて、引き直させる', 6: '1人と正体をこうかんする', 7: 'みんなの正体を、となりへ1つずつまわす', 8: 'カボチャですてさせられたら脱落' };
  let T = null, ME = 0, S = null, gen = 0, lv = load('lv') ?? 0, num = load('n') || 4, fast = !!load('fast'), rec = load('rec') || { n: 0, w: 0 };
  let sel = -1, aim = -1, guess = 0, mine = false /* いま自分が操作する番か */, zip = false, fresh = -1;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, rate = () => zip ? .04 : fast ? .6 : 1, sleep = ms => new Promise(r => setTimeout(r, ms * rate()));
  const nm = p => !T ? '' : p === ME ? 'きみ' : !T.seats[p].cpu && T.seats[p].name || Art.G[p].n, say = t => { $('msg').textContent = t };
  const el = (tag, cls, html = '') => { const d = document.createElement(tag); d.className = cls; d.innerHTML = html; return d }, sfx = (k, i) => zip || Snd.play(k, i);
  const anim = (e, k, ms, o) => calm || zip || !e ? Promise.resolve() : e.animate(k, { duration: ms * rate(), easing: 'ease-out', ...o }).finished.catch(() => { });

  /* ---- ひとり用の卓。部屋の卓と同じ形。見えてはいけない札は、ここでも隠してから渡す ---- */
  function solo(n, from) {
    const G = from || Game.create(Array.from({ length: n }, () => ({}))), ev0 = from ? [] : G.open0; let first = true, go = null;
    const out = (ev, p, a, jump) => ({ S: Game.mask(copy(G), 0), ev: copy(ev).map(e => Game.maskEv(e, 0)), p, a, jump });
    const step = (p, a) => { const ev = Game.act(G, p, a); if (ev) store('save', G.phase === 'over' ? null : G); return ev && out(ev, p, a) };
    return {
      me: 0, seats: G.P.map((_, i) => ({ cpu: i > 0, name: '' })), idle: () => true,
      send(a) { const m = step(0, a); if (m && go) { const f = go; go = null; f(m) } },
      next() { if (first) { first = false; return Promise.resolve(out(ev0, -1, null, !!from)) } const c = Game.waiting(G)[0]; return c === 0 ? new Promise(ok => go = ok) : sleep(G.phase === 'cheer' ? 300 : 800).then(() => step(c, Game.think(G, c, !lv))) }
    };
  }
  const RULE = {
    create: seats => Game.create(seats.map(() => ({}))), open: S => S.open0, waiting: Game.waiting, over: S => S.phase === 'over', limit: S => S.phase === 'cheer' ? 20000 : 60000,
    apply: (S, p, a) => Game.act(S, p, a), cpu: (S, p) => Game.think(S, p, false), mask: Game.mask, maskEv: Game.maskEv
  };

  /* ---- 描く ---- */
  const at = p => $('p' + p);
  function person(p, mood) {
    const P = S.P[p], d = el(mine && canAim(p) ? 'button' : 'div', 'op'), turn = S.phase !== 'over' && S.turn === p && !P.out; d.id = 'p' + p; if (turn) d.classList.add('turn'); if (P.out) d.classList.add('out');
    const asleep = P.safe && !P.acted, k = S.know[ME][p];
    d.innerHTML = `<div class="gw">${P.out ? Art.who(P.used[P.used.length - 1] || 1, 'o') : Art.ghost(p, mood || (asleep ? 'z' : 'n'))}${P.safe && P.acted && !P.out ? Art.wrap : ''}${asleep && !P.out ? '<span class="zz">Z</span>' : ''}${k && !P.out ? `<div class="kn">${Art.card(k)}</div>` : ''}${P.out && P.cheer >= 0 ? `<span class="fg">${nm(P.cheer)}を応援</span>` : ''}</div><div class="tag"><b>${nm(p)}</b><i>${Art.candy()}${P.candy}</i></div><div class="us">${P.used.map(Art.chip).join('')}</div>`;
    if (mine && (sel >= 0 && CARD[hand()[sel]].to || S.phase === 'cheer')) { if (canAim(p)) { d.classList.add('can'); d.setAttribute('aria-label', `${nm(p)}をえらぶ`); d.onclick = () => { sfx('tap'); aim = p; d.blur(); refresh() }; if (aim === p) { d.classList.remove('can'); d.classList.add('sel') } } else if (p !== ME) d.classList.add('dim') }
    return d;
  }
  const hand = () => S.P[ME].hand;
  const canAim = p => S.phase === 'cheer' ? !S.P[p].out : sel >= 0 && Game.targets(S, ME, hand()[sel]).includes(p);
  function people(mood = {}) { const n = S.P.length, o = Array.from({ length: n - 1 }, (_, i) => (ME + 1 + i) % n); $('ops').replaceChildren(...o.map(p => person(p, mood[p]))); $('me').replaceChildren(person(ME, mood[ME])) }
  function table() {
    $('rd').innerHTML = `${S.round}回戦<small>アメ${GOAL}個で優勝</small>`; const n = S.stock.length;
    $('deck').innerHTML = `<div class="pile">${Array.from({ length: Math.min(4, Math.ceil(n / 4)) }, (_, i) => `<svg class="cd" viewBox="0 0 100 140" style="top:${-i * 3 + 3}px">${Art.back}</svg>`).join('')}</div>${n ? `のこり${n}枚` : '山札なし'}`;
    $('open').innerHTML = S.open.length ? `${S.open.map(c => Art.card(c)).join('')}<span>今回は使わない札</span>` : '';
  }
  function track() { // まだ見えていない札。コウモリのときは、ここから正体をえらぶ
    const L = Game.left(S, ME), pick = mine && sel >= 0 && hand()[sel] === 1 && Game.targets(S, ME, 1).length; $('track').className = pick ? 'on' : ''; $('trt').textContent = pick ? '正体はどれだと思う？' : 'まだどこかにいる正体と、その枚数';
    $('tr').replaceChildren(...[1, 2, 3, 4, 5, 6, 7, 8].map(c => { const b = el('button', (L[c] ? '' : 'zero') + (pick && c > 1 ? guess === c ? ' sel' : L[c] ? ' pick' : '' : ''), `${Art.who(c)}<span class="n">${c}</span><span class="q">${L[c]}枚</span>`); b.style.cssText = `--c:${Art.COL[c]};--b:${Art.BG[c]}`; b.setAttribute('aria-label', `${CN(c)} のこり${L[c]}枚`); b.onclick = () => { sfx('tap'); if (pick && c > 1 && L[c]) { guess = c; refresh() } else if (pick) say(c === 1 ? 'コウモリだけは、あてる相手にえらべないよ' : `${CN(c)}はもう全部見えているよ`); else say(`${c} ${CN(c)}「${CARD[c].a}」: ${TXT[c]}`) }; return b }));
  }
  function cards() {
    const h = hand(), my = mine && S.phase === 'play'; if (S.P[ME].out) return $('hand').replaceChildren(el('div', 'hc note', `<div><b>この回戦は脱落</b>${S.P[ME].cheer >= 0 ? `${nm(S.P[ME].cheer)}がこの回戦に勝ったら、きみもアメを1個もらえるよ。` : S.phase === 'cheer' ? '応援する人をえらぼう。' : '次の回戦でまたがんばろう。'}</div>`));
    const a = h.map((c, i) => { const b = el(my ? 'button' : 'div', 'hc' + (sel === i ? ' sel' : ''), `${Art.card(c)}<div>${my ? '' : 'きみの正体'}<b>${CARD[c].a}</b>${TXT[c]}</div>`); if (fresh === i) b.firstChild.style.visibility = 'hidden'; if (my) { b.disabled = c === 8; b.setAttribute('aria-pressed', sel === i); b.onclick = () => { sfx('tap'); if (sel !== i) { sel = i; guess = 0; const t = Game.targets(S, ME, c), o = t.filter(p => p !== ME); aim = t.length === 1 ? t[0] : t.includes(aim) ? aim : -1; if (o.length && o.length < 2 && t.length === 1) aim = o[0] } refresh() } } return b });
    if (h.length < 2) a.push(el('div', 'hc note', `<div>番が来たら1枚引いて、<b>どちらか1枚を使う</b>残したほうが、きみの正体になるよ。</div>`)); $('hand').replaceChildren(...a);
  }
  function all(mood) { people(mood); table(); track(); cards() }
  const bubble = (p, t, ms = 1300) => { if (zip) return; const h = at(p); if (!h) return; h.querySelector('.bub')?.remove(); const b = el('div', 'bub', t); h.append(b); const s = $('stage').getBoundingClientRect(), r = b.getBoundingClientRect(), hw = b.offsetWidth / 2, c = h.getBoundingClientRect().left + h.offsetWidth / 2; b.style.marginLeft = Math.max(0, s.left + 6 + hw - c) + Math.min(0, s.right - 6 - hw - c) + 'px'; if (ms) setTimeout(() => b.remove(), ms * rate()) };

  /* ---- 飛ぶ札・はがれるシーツ ---- */
  const box = e => e?.getBoundingClientRect(), mid = r => [r.left + r.width / 2, r.top + r.height / 2], gw = p => at(p)?.querySelector('.gw');
  function fly(html, a, b, w, { ms = 420, spin = 0, delay = 0, w2 = w, flip, arc = 40 } = {}) {
    if (calm || zip || !a || !b || !b.width) return Promise.resolve(); const d = el('div', 'fly', html), t = ms * rate(), dl = delay * rate(); d.style.width = w + 'px'; d.style.opacity = 0; document.body.append(d);
    const h = d.offsetHeight, [x, y] = mid(a), [X, Y] = mid(b), tr = (x, y, k, r, f) => `translate(${x - w / 2}px,${y - h / 2}px) scale(${f ? .02 : k},${k}) rotate(${r}deg)`; if (flip) setTimeout(() => d.innerHTML = flip, dl + t * .5);
    d.animate([{ transform: tr(x, y, 1, 0), opacity: 1 }, { transform: tr((x + X) / 2, (y + Y) / 2 - arc, (1 + w2 / w) / 2 * 1.1, spin * .5, !!flip), opacity: 1, offset: .5 }, { transform: tr(X, Y, w2 / w, spin), opacity: 1 }], { duration: t, delay: dl, easing: 'cubic-bezier(.35,.1,.4,1)' });
    return new Promise(ok => setTimeout(() => { d.remove(); ok() }, dl + t));
  }
  async function strip(p, c, m) { // シーツがはがれて、中の正体が見える
    const g = gw(p); if (!g) return; const s = g.querySelector('.gh'); g.querySelectorAll('.wrap,.zz,.kn').forEach(x => x.remove()); g.insertAdjacentHTML('afterbegin', Art.who(c, 'x')); const w = g.firstChild; if (!s) return; s.style.animation = 'none'; const r = box(s), d = el('div', 'fly'); d.style.cssText = `width:${r.width}px;left:${r.left}px;top:${r.top}px;transform-origin:50% 100%`; d.append(s); document.body.append(d); sfx('whip');
    anim(w, [{ transform: 'scale(.7,.5)', transformOrigin: '50% 100%' }, { transform: 'scale(1.12,1.15)', transformOrigin: '50% 100%', offset: .6 }, { transform: 'none', transformOrigin: '50% 100%' }], 420);
    await anim(d, [{ transform: 'none' }, { transform: 'scale(1.15,.8)', offset: .18 }, { transform: 'translate(-12px,-70px) scale(.9,1.25) rotate(-14deg)', offset: .5 }, { transform: `translate(${p % 2 ? 90 : -90}px,-150px) rotate(${p % 2 ? 70 : -70}deg) scale(.7)`, opacity: 0 }], 850); d.remove(); if (m) { const o = g.querySelector('.wh'); if (o) o.outerHTML = Art.who(c, m) }
  }
  const act = h => { $('act').innerHTML = h }, big = h => { const b = $('big'); b.innerHTML = h || ''; b.hidden = !h; if (h) anim(b, [{ opacity: 0 }, { opacity: 1 }], 160) };
  const shake = e => anim(e, [0, -7, 7, -6, 6, -3, 0].map(x => ({ transform: `translateX(${x}px) rotate(${x * .7}deg)` })), 560);
  const next = t => new Promise(ok => { if (zip) return ok(); const b = el('button', 'btn go', t), k = RM ? setTimeout(() => b.click(), 9000) : 0; b.onclick = () => { clearTimeout(k); sfx('tap'); $('acts').replaceChildren(); ok() }; $('acts').replaceChildren(b) });

  /* ---- できごと。S を少しずつ進めながら見せる ---- */
  async function show(ev, N, g) {
    const dead = () => g !== gen;
    for (const e of ev) {
      if (dead()) return; const P = S?.P[e.p];
      if (e.t === 'deal') {
        zip = false; const me = N.P[ME].hand, dr = ev.find((x, i) => x.t === 'draw' && i > ev.indexOf(e)); S = copy(N); S.stock.push(0); S.P[S.turn].hand.pop(); S.P[S.turn].safe = true; act(''); big(''); $('acts').replaceChildren(); fresh = 0; all(); sfx('deal'); say(`${S.round}回戦。1枚ずつくばるよ。それがシーツの中の正体`);
        const d = box($('deck').querySelector('.pile')), o = S.P.map((_, i) => (S.turn + i) % S.P.length); await Promise.all(o.map((p, i) => fly(Art.card(0), d, p === ME ? box($('hand').querySelector('.cd')) : box(gw(p)), 40, { w2: p === ME ? 70 : 26, delay: i * 130, ms: 430, spin: 360 }))); if (dead()) return;
        fresh = -1; cards(); sfx('flip', 1); anim($('hand').querySelector('.cd'), [{ transform: 'scaleX(0)' }, { transform: 'none' }], 200); await sleep(e.open.length ? 1300 : 900);
      }
      if (e.t === 'draw') {
        S.turn = e.p; S.phase = 'play'; P.safe = false; P.acted = true; S.stock.pop(); P.hand.push(e.c); if (e.p === ME) fresh = 1; act(''); all(); P.used.length || say(e.p === ME ? 'きみが起きた！ 1枚引くよ' : `${nm(e.p)}が目をさまして、1枚引いた`); if (P.used.length) say(`${nm(e.p)}の番。1枚引いた`); sfx('draw');
        await fly(Art.card(0), box($('deck').querySelector('.pile')), e.p === ME ? box($('hand').children[1]?.querySelector('.cd')) : box(gw(e.p)), 40, { w2: e.p === ME ? 70 : 28, spin: e.p === ME ? 0 : 360, flip: e.p === ME && e.c ? Art.card(e.c) : null }); if (dead()) return; fresh = -1; cards(); await sleep(150);
      }
      if (e.t === 'play') {
        const i = e.p === ME ? P.hand.lastIndexOf(e.c) : 0, from = e.p === ME ? box($('hand').children[i]?.querySelector('.cd')) : box(gw(e.p)); P.hand.splice(i, 1); mine = false; sel = -1; act(`<div style="visibility:hidden">${Art.card(e.c)}</div>`); all(); const t = e.to >= 0 && e.to !== e.p ? ` → ${nm(e.to)}` : '';
        await fly(e.p === ME ? Art.card(e.c) : Art.card(0), from, box($('act').querySelector('.cd')), e.p === ME ? 70 : 30, { w2: $('act').querySelector('.cd')?.getBoundingClientRect().width || 80, flip: e.p === ME ? null : Art.card(e.c), ms: 460 }); if (dead()) return; sfx('put'); P.used.push(e.c); people(); track(); act(`<div>${Art.card(e.c)}</div><p>${nm(e.p)}${t}<br><b>${CARD[e.c].a}</b></p>`); say(`${nm(e.p)}が ${CN(e.c)}「${CARD[e.c].a}」を使った${e.to >= 0 && e.to !== e.p ? `。相手は${nm(e.to)}` : ''}`); await sleep(850);
      }
      if (e.t === 'none') { say('まもっている人と寝ている人はねらえない。だれもいないので、何も起きなかった'); sfx('miss'); await sleep(1500) }
      if (e.t === 'guess') {
        say(`${nm(e.p)}「${nm(e.to)}の中身は ${CN(e.g)} でしょ！」`); bubble(e.p, `${CN(e.g)}でしょ！`, 1700); sfx('say'); act(`<div>${Art.card(e.g)}</div><p>${nm(e.to)}の正体は<b>${CN(e.g)}</b>？</p>`); await sleep(900); if (dead()) return; people({ [e.to]: 'x' }); bubble(e.p, `${CN(e.g)}でしょ！`, 900); sfx('wob'); await shake(gw(e.to)); await sleep(250); if (dead()) return;
        if (!e.ok) { people({ [e.to]: 'g' }); bubble(e.to, 'ちがうよ〜', 1300); sfx('miss'); say(`はずれ！ ${nm(e.to)}は ${CN(e.g)} じゃなかった`); await sleep(1300) } else say(`大あたり！ ${nm(e.to)}の正体は ${CN(e.g)} だった！`);
      }
      if (e.t === 'look') {
        sfx('peek'); const gx = box(gw(e.to)); say(e.p === ME ? `${nm(e.to)}のシーツを、そっとのぞくよ…` : `${nm(e.p)}が${nm(e.to)}の正体をのぞいた。ほかの人には見えない`); bubble(e.to, 'ドキッ', 1200); await fly(Art.lens, box(gw(e.p)), gx, 46, { ms: 650, w2: 60 }); if (dead()) return;
        if (e.p === ME && e.c) { S.know[ME][e.to] = e.c; big(`<p>${nm(e.to)}のシーツの中は…</p><div class="vs"><div>${Art.card(e.c)}</div></div><p class="big">${CN(e.c)}！</p><p>きみだけのヒミツだよ</p>`); anim($('big').querySelector('.cd'), [{ transform: 'scale(.2) rotate(-20deg)' }, { transform: 'scale(1.1) rotate(4deg)', offset: .7 }, { transform: 'none' }], 420); await next('わかった'); if (dead()) return; big(''); people() }
        else if (e.to === ME) { say(`${nm(e.p)}に、きみの正体を見られちゃった！`); await sleep(1500) } else await sleep(1000);
      }
      if (e.t === 'cmp') {
        const see = e.p === ME || e.to === ME, side = (p, c, id) => `<div id="${id}"><p>${nm(p)}</p>${Art.card(0)}</div>`; big(`<p>${see ? '2人だけで、正体を見せ合うよ' : '2人の正体をくらべるよ'}</p><div class="vs">${side(e.p, e.a, 'va')}<span class="big">VS</span>${side(e.to, e.b, 'vb')}</div><p id="vr" class="big" style="visibility:hidden">　</p>`); sfx('clash'); say(`${nm(e.p)}と${nm(e.to)}、強いのはどっち？`);
        anim($('va'), [{ transform: 'translateX(-120px)' }, { transform: 'translateX(12px)', offset: .7 }, { transform: 'none' }], 380); await anim($('vb'), [{ transform: 'translateX(120px)' }, { transform: 'translateX(-12px)', offset: .7 }, { transform: 'none' }], 380); sfx('roll'); await sleep(950); if (dead()) return;
        for (const [id, c] of [['va', e.a], ['vb', e.b]]) if (c) { const k = $(id).querySelector('.cd'); await anim(k, [{ transform: 'none' }, { transform: 'scaleX(0)' }], 110); k.outerHTML = Art.card(c); sfx('flip', 2); await anim($(id).querySelector('.cd'), [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1.06)' }, { transform: 'none' }], 180) } if (dead()) return;
        const l = e.w < 0 ? -1 : e.w === e.p ? e.to : e.p, r = $('vr'); r.textContent = l < 0 ? '同じ強さ！' : `${nm(l)}の負け！`; r.style.visibility = ''; if (l >= 0) $(l === e.p ? 'va' : 'vb').classList.add('lo'); anim(r, [{ transform: 'scale(2)', opacity: 0 }, { transform: 'none', opacity: 1 }], 220); sfx(l < 0 ? 'safe' : 'put');
        if (see) { S.know[ME][e.p === ME ? e.to : e.p] = e.p === ME ? e.b : e.a } say(l < 0 ? '同じ数字だったので、2人とも残るよ' : `小さいほうの${nm(l)}が脱落。${see ? '' : `${nm(e.w)}の正体は見えないけど、もっと大きい数字だ`}`); if (see) await next('次へ'); else await sleep(1900); if (dead()) return; big(''); people();
      }
      if (e.t === 'safe') { P.safe = true; people(); sfx('safe'); say(`${nm(e.p)}は次の番まで、だれにもねらわれない`); anim(at(e.p)?.querySelector('.wrap'), [{ transform: 'scale(2)', opacity: 0 }, { transform: 'scale(.9)', opacity: 1, offset: .7 }, { transform: 'none' }], 420); await sleep(1100) }
      if (e.t === 'toss') {
        const Q = S.P[e.to], b = box(gw(e.to)); sfx('boom'); fly(Art.boom, b, b, 80, { ms: 500, w2: 150, arc: 0, spin: 40 }); anim($('stage'), [{ transform: 'none' }, { transform: 'translate(-6px,4px)' }, { transform: 'translate(6px,-4px)' }, { transform: 'none' }], 260); act(`<div>${Art.card(e.c, '', 'x')}</div><p>${nm(e.to)}がすてた正体は<b>${CN(e.c)}</b></p>`); say(e.c === 8 ? `${nm(e.to)}は王さまだった！ すてさせられたので脱落` : `ドカン！ ${nm(e.to)}は ${CN(e.c)} をすてた`); if (e.c !== 8) { Q.used.push(e.c); Q.hand = []; S.know[ME][e.to] = 0 } people({ [e.to]: 'x' }); track(); if (e.to === ME && e.c !== 8) cards(); await sleep(1300);
      }
      if (e.t === 'redraw') { P.hand = [e.c]; if (S.stock.length) S.stock.pop(); if (e.p === ME) fresh = 0; const d = box($('deck').querySelector('.pile')); table(); cards(); sfx('draw'); say(`${nm(e.p)}は1枚引いて、新しい正体になった`); await fly(Art.card(0), d, e.p === ME ? box($('hand').querySelector('.cd')) : box(gw(e.p)), 40, { w2: e.p === ME ? 70 : 28, flip: e.p === ME && e.c ? Art.card(e.c) : null, spin: 0 }); fresh = -1; all(); await sleep(700) }
      if (e.t === 'swap' || e.t === 'spin') {
        const o = e.order, n = o.length; if (n < 2) { say('みんなまもっているか寝ているので、まわせる人がいなかった'); sfx('miss'); await sleep(1500); continue }
        sfx(e.t); say(e.t === 'swap' ? `${nm(o[0])}と${nm(o[1])}の正体が入れかわった！` : `ぐるぐる！ みんなの正体が、となりの人へまわった${S.P.some((p, i) => !p.out && p.safe && !o.includes(i)) ? '(まもっている人と寝ている人はそのまま)' : ''}`); const k = o.indexOf(ME), hb = box($('hand').querySelector('.cd')); if (k >= 0) { fresh = 0; cards() }
        await Promise.all(o.map((p, i) => { const q = o[(i + 1) % n]; return fly(Art.card(p === ME ? e.H[i] : 0), p === ME ? hb : box(gw(p)), q === ME ? hb : box(gw(q)), 40, { ms: 900, spin: 360, w2: 40, flip: q === ME ? Art.card(e.H[i]) : p === ME ? Art.card(0) : null, arc: i % 2 ? 70 : 20 }) })); if (dead()) return;
        fresh = -1; if (k >= 0) { S.P[ME].hand = [e.H[(k + n - 1) % n]]; sfx('flip', 1) } S.know[ME] = [...N.know[ME]].map((x, i) => ev.some(y => y.t === 'round') ? 0 : x); all(); await sleep(1200);
      }
      if (e.t === 'out') { people({ [e.p]: 'x' }); await strip(e.p, e.c, 'o'); if (dead()) return; P.out = true; P.safe = false; P.used.push(e.c); P.hand = []; S.know[ME][e.p] = 0; sfx('out'); all(); await sleep(e.p === ME ? 900 : 500); act('') }
      if (e.t === 'cheer') { P.cheer = e.to; sfx('flag'); people({ [e.to]: 'g' }); cards(); say(`${nm(e.p)}は${nm(e.to)}を応援するよ。勝ったらアメを1個もらえる`); await sleep(1000) }
      if (e.t === 'round') await roundEnd(e, g);
    }
  }
  async function roundEnd(e, g) {
    const live = e.hands.map((c, i) => c ? i : -1).filter(i => i >= 0); S.turn = -1;
    if (e.show) { act(''); people(); say('山札がなくなった！ のこった人が、いっせいに正体を見せるよ'); sfx('roll'); await sleep(1500); if (g !== gen) return; await Promise.all(live.map(p => strip(p, e.hands[p], e.w.includes(p) ? 'g' : 'o'))); await sleep(900) } else { people({ [e.w[0]]: 'g' }); say(`のこったのは${nm(e.w[0])}だけ！`); await sleep(700); if (g !== gen) return; await strip(e.w[0], e.hands[e.w[0]], 'g'); await sleep(500) }
    zip = false; if (g !== gen) return; S.P.forEach((p, i) => p.candy = e.candy[i]); sfx('round');
    const why = p => { const P = S.P[p]; if (e.hands[p]) return `${CN(e.hands[p])}(${e.hands[p]})`; return `脱落${e.cheer[p] >= 0 ? `・${nm(e.cheer[p])}を応援` : ''}` }, ord = S.P.map((_, i) => i).sort((a, b) => e.w.includes(b) - e.w.includes(a) || e.gain[b] - e.gain[a] || e.hands[b] - e.hands[a]);
    big(`<p class="big">${e.w.length > 1 ? `${e.w.map(nm).join('と')}の引き分け` : `${nm(e.w[0])}の勝ち！`}</p><p>${e.w.length > 1 ? '同じ数字だったので、アメは1個ずつ' : e.show ? '一番大きい数字だったので、アメ2個' : 'さいごの1人になったので、アメ2個'}</p><ul id="res">${ord.map(p => `<li class="${e.w.includes(p) ? 'w' : ''}"><div class="pc">${e.hands[p] ? Art.who(e.hands[p], e.w.includes(p) ? 'g' : 'o') : Art.ghost(p, e.gain[p] ? 'g' : 'n')}</div><span>${nm(p)}<small>${why(p)}</small></span><span>${e.gain[p] ? `＋${e.gain[p]}` : ''}</span><span class="g">${Art.candy()}${e.candy[p]}</span></li>`).join('')}</ul>${S.P.some((p, i) => e.candy[i] === GOAL - 1) ? '<p style="font-size:13px">さいごの1個は、ひとりで回戦に勝つともらえるよ</p>' : ''}`);
    setTimeout(() => sfx('coin'), 350); people(); say(`アメを${GOAL}個集めた人が優勝！`); await next(e.candy.includes(GOAL) ? '結果を見る' : '次の回戦へ');
  }

  /* ---- きみの操作 ---- */
  function refresh() { people(); track(); cards(); ask() }
  function send(a) { mine = false; sel = -1; $('acts').replaceChildren(); T.send(a); if (S) refreshIdle() }
  const refreshIdle = () => { if (!mine) { people(); track(); cards() } };
  function ask() {
    if (S.phase === 'cheer') {
      const b = el('button', 'btn go', aim >= 0 ? `${nm(aim)}を応援する` : '応援する人をえらんでね'); b.disabled = aim < 0; b.onclick = () => { const to = aim; aim = -1; send({ t: 'cheer', to }) }; $('acts').replaceChildren(b); return say('脱落しちゃった！ だれが勝ちそう？ おばけをタップして応援しよう。あたればアメ1個');
    }
    if (sel < 0) { $('acts').replaceChildren(el('div', 'row', '')); return say(hand().includes(8) ? 'きみの番！ 王さまは使えないので、もう1枚を使うよ' : 'きみの番！ 使う札を、下の2枚からえらんでね') }
    const c = hand()[sel], keep = hand()[1 - sel], tg = Game.targets(S, ME, c), need = CARD[c].to && tg.length, ok = !need || aim >= 0 && (c !== 1 || guess), to = aim === ME ? '自分' : aim >= 0 ? nm(aim) : '';
    const t = !ok ? aim < 0 ? 'おばけをタップして、相手をえらんでね' : '上の8人から、正体をえらんでね' : c === 1 && need ? `${to}は ${CN(guess)} でしょ！` : need ? `${to}に「${CARD[c].a}」を使う` : CARD[c].to ? '何も起きないけど、使う' : `「${CARD[c].a}」を使う`;
    const b = el('button', 'btn go', `${t}<small>きみの正体は ${CN(keep)} になる</small>`); b.disabled = !ok; b.onclick = () => { const a = { t: 'play', c, to: need ? aim : -1, g: guess }; send(a) }; $('acts').replaceChildren(b);
    say(!need && CARD[c].to ? 'いまねらえる人がいない(まもっている人と寝ている人はねらえない)' : c === 1 ? 'おばけを1人と、その正体をえらぼう。あたれば脱落！' : c === 5 ? 'だれにすてさせる？ 自分をえらんで引き直してもいいよ' : c === 3 ? `きみは ${CN(keep)}(${keep}) でくらべるよ。だれと勝負する？` : c === 6 ? `${CN(keep)} をわたして、相手の正体をもらうよ` : TXT[c]);
  }
  function controls() {
    if (S.phase === 'over') return; mine = Game.waiting(S)[0] === ME; sel = aim = -1; guess = 0; if (mine) { sfx('mine'); refresh(); return }
    refreshIdle(); $('acts').replaceChildren(); if (S.P[ME].out && !RM) { const b = el('button', 'btn', zip ? '早送り中…' : 'この回戦の結果まで早送り'); b.disabled = zip; b.onclick = () => { Snd.play('tap'); zip = true; b.disabled = true; b.textContent = '早送り中…' }; $('acts').replaceChildren(b) } say(S.phase === 'cheer' ? `${nm(S.turn)}が応援する人をえらんでいるよ` : `${nm(S.turn)}が考え中…`);
  }

  /* ---- 進行 ---- */
  async function run(table) {
    T = table; ME = T.me; S = null; mine = zip = false; sel = aim = fresh = -1; const g = ++gen; $('title').hidden = true; $('game').hidden = false; big(''); act(''); $('acts').replaceChildren(); $('hand').replaceChildren(); $('room').innerHTML = Art.room; scrollTo(0, 0);
    for (; ;) {
      const m = await T.next(); if (g !== gen) return; mine = false; const deal = m.ev[0]?.t === 'deal'; if (!(S && S.P[ME].out && !RM)) $('acts').replaceChildren();
      if (m.jump || !S && !deal) { S = m.S; big(''); act('') } else await show(m.ev, m.S, g); if (g !== gen) return; S = copy(m.S); fresh = -1; if (S.phase === 'over') return finish(); table2(); if (T.idle()) controls();
    }
  }
  const table2 = () => { all(); Bgm.heat(S.stock.length <= 3 ? .55 : 0) };
  function finish() {
    const w = S.winner; rec.n++; if (w === ME) rec.w++; store('rec', rec); Bgm.heat(0); Snd.play(w === ME ? 'win' : 'lose'); say(`${nm(w)}の優勝！`); $('acts').replaceChildren(); const r = S.P.map((_, i) => i).sort((a, b) => S.P[b].candy - S.P[a].candy), online = !!RM;
    $('end').innerHTML = `<h2>${w === ME ? 'きみの優勝！' : nm(w) + 'の優勝'}</h2><p>アメを${GOAL}個集めたよ</p><ol id="rank">${r.map(p => `<li><div class="pc">${Art.ghost(p, p === w ? 'g' : 'n')}</div><span>${nm(p)}</span><span>${Art.candy()} ${S.P[p].candy}個</span></li>`).join('')}</ol><p>これまで ${rec.n}回中 ${rec.w}回 優勝</p>${online && !RM.host ? '<p>次は部屋を作った人がえらぶよ</p>' : ''}<div class="row">${online && !RM.host ? '' : '<button class="btn go" id="again">もう1回</button>'}<button class="btn" id="home">${!online ? 'タイトルへ' : RM.host ? 'ほかのゲーム' : '部屋にもどる'}</button></div>`;
    if ($('again')) $('again').onclick = () => { if (online) return RM.again(); $('end').close(); run(solo(S.P.length)) }; $('home').onclick = () => { if (online) return RM.exit(); $('end').close(); title() }; const g = gen; setTimeout(() => { if (g === gen) $('end').showModal() }, 500);
  }
  function title() {
    gen++; T = null; $('game').hidden = true; $('title').hidden = false; $('cont').hidden = !load('save'); $('rec').textContent = rec.n ? `これまで ${rec.n}回中 ${rec.w}回 優勝` : '';
    const mark = (k, v) => document.querySelectorAll(`[data-${k}]`).forEach(b => { const o = +b.dataset[k] === v; b.classList.toggle('on', o); b.setAttribute('aria-pressed', o) }); mark('n', num); mark('lv', lv);
  }

  /* ---- 題名の絵と説明 ---- */
  const put = (h, x, y, s, r = 0) => `<g transform="translate(${x} ${y}) scale(${s}) rotate(${r} 50 60)">${h}</g>`;
  $('poster').innerHTML = `<svg width="400" height="300" y="-22">${Art.room.replace('id="bg"', '')}</svg>${put(Art.sheet(1), 14, 84, 1)}${put(Art.sheet(2, 'x'), 286, 84, 1)}${put(Art.sheet(4, 'g'), 84, 118, 1.05)}${put(Art.sheet(3, 'd'), 226, 122, 1)}${put(Art.WHO[3]('x'), 142, 104, 1.25)}${put(Art.sheet(0, 'x'), 176, 14, .95, 38)}<path d="M150 100 138 88M146 118 130 114M262 128 276 122" stroke="#ffd84a" stroke-width="5" stroke-linecap="round"/>`;
  const rule = (p, b, t) => `<div class="rule"><div class="pic">${p}</div><div><b>${b}</b><span>${t}</span></div></div>`;
  $('help').innerHTML = `<h2>あそびかた</h2>` + rule(Art.ghost(0) + Art.card(3), '手札は1枚。それがきみの正体', 'ほかの人には見えない。みんなの正体をあてて、さいごまで残ろう。') + rule(Art.card(1) + Art.card(6), '1枚引いて、1枚使う', '番が来たら1枚引いて2枚に。どちらかを使って技を出す。残したほうが新しい正体になる。') + rule(Art.ghost(1, 'z'), '寝ている人はねらえない', '回戦のはじめは全員寝ている。自分の番が来ると起きる。だから、1回も遊べずに脱落することはない。') + rule(Art.card(8), '山札がなくなったら、大きい数字の勝ち', 'さいごの1人になっても勝ち。勝つとアメを2個もらえる。同じ数字なら1個ずつ。') + rule(Art.ghost(4, 'g'), '脱落しても、応援でアメ1個', 'だれが勝つかを1人えらぶ。その人が勝てば、きみももらえる。') + rule(Art.candy(), `アメを${GOAL}個集めたら優勝`, 'さいごの1個だけは、応援や引き分けではもらえない。ひとりで回戦に勝とう。') +
    `<h3>8人の正体と技</h3>${[1, 2, 3, 4, 5, 6, 7, 8].map(c => `<div class="cl">${Art.card(c)}<div><b>${CN(c)}「${CARD[c].a}」 ${CARD[c].k}枚</b><br>${TXT[c]}${c === 1 ? '。コウモリはあてられない' : c === 5 ? '。自分でもいい' : ''}</div></div>`).join('')}<p>全部で${Object.values(CARD).reduce((s, c) => s + c.k, 0)}枚。毎回1枚だけ、だれにも見えない札をよけておく(2人のときは、さらに3枚を表にしてよける)。</p><div class="row"><button class="btn go" id="close">わかった</button></div>`;
  $('close').onclick = () => $('help').close(); $('how0').onclick = $('how1').onclick = () => { $('help').showModal(); $('help').scrollTop = 0 };
  document.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { num = +b.dataset.n; store('n', num); Snd.unlock(); Snd.play('tap'); title() }); document.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => { lv = +b.dataset.lv; store('lv', lv); Snd.unlock(); Snd.play('tap'); title() });
  $('go').onclick = () => { Snd.unlock(); run(solo(num)) }; $('cont').onclick = () => { Snd.unlock(); const x = load('save'); if (x) run(solo(0, x)) };
  const lab = () => { $('snd').textContent = Snd.on ? '音あり' : '音なし'; $('snd').setAttribute('aria-pressed', Snd.on); $('spd').textContent = fast ? 'はやい' : 'ふつう'; $('spd').setAttribute('aria-label', '進む速さ: ' + $('spd').textContent) };
  $('snd').onclick = () => { Snd.toggle(); lab() }; $('spd').onclick = () => { fast = !fast; store('fast', fast); lab() }; lab();
  document.addEventListener('pointerup', () => Snd.unlock(), true); // 部屋から来たときは、さいしょのタップで音を出す
  if (RM) run(HUB.table(RM, RULE)); else title();
}
