// 画面。ひとり用も友だちの部屋も、「卓」T から1手ずつ受け取って動きと音にする(部屋の卓は table.js、ひとり用の卓は下の solo)。
{
  const HUB = (() => { try { return window.parent !== window && window.parent.Hiroba || null } catch { return null } })(), RM = HUB && HUB.enter(window);
  const $ = i => document.getElementById(i), WHO = ['tanuki', 'usagi', 'fukurou', 'kitsune'], load = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }, store = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)) } catch { } };
  let T = null, ME = 0, S = null, gen = 0, lv = load('doron-lv') ?? 0, num = load('doron-n') || 4, fast = !!load('doron-fast'), rec = load('doron-rec') || { n: 0, w: 0 };
  let pick = null, drop = null, /* すてる札をえらび中なら id の一覧 */ sent = '', fresh = [];
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, sleep = ms => new Promise(r => setTimeout(r, fast ? ms * .55 : ms));
  const nm = p => !T ? '' : p === ME ? 'きみ' : !T.seats[p].cpu && T.seats[p].name || Art.CH[WHO[p]].n, face = (p, m) => Art.chara(WHO[p], m), say = t => { $('msg').textContent = t };
  const words = b => `${b.f}が${b.c}枚以上ある`, el = (tag, cls, html = '') => { const d = document.createElement(tag); d.className = cls; d.innerHTML = html; return d };

  /* ---- ひとり用の卓。部屋の卓と同じ形 ---- */
  function solo(n, from) {
    const G = from || Game.create(Array.from({ length: n }, (_, i) => ({ ch: WHO[i] }))), copy = x => JSON.parse(JSON.stringify(x)); let first = true, go = null;
    const step = (p, a) => { const ev = Game.act(G, p, a); if (ev) store('doron-save', G.phase === 'over' ? null : G); return ev && { S: copy(G), ev, p, a } };
    return {
      me: 0, seats: G.P.map((p, i) => ({ cpu: i > 0, name: '' })), idle: () => true,
      send(a) { const m = step(0, a); if (m && go) { const f = go; go = null; f(m) } },
      next() { if (first) { first = false; return Promise.resolve({ S: copy(G), ev: from ? [] : [{ t: 'deal', p: G.turn }], jump: !!from }) } const c = Game.waiting(G).find(p => p !== 0); return c == null ? new Promise(ok => go = ok) : sleep(G.phase === 'bid' ? 900 : 260).then(() => step(c, Game.think(G, c, !lv))) }
    };
  }
  const RULE = {
    create: seats => Game.create(seats.map((_, i) => ({ ch: WHO[i] }))), open: S => [{ t: 'deal', p: S.turn }], waiting: Game.waiting, over: S => S.phase === 'over', limit: S => S.phase === 'bid' ? 70000 : 45000,
    apply: (S, p, a) => Game.act(S, p, a), cpu: (S, p) => Game.think(S, p, false), mask: Game.mask, maskEv: Game.maskEv
  };

  /* ---- 描く ---- */
  const seat = p => { const P = S.P[p], turn = S.phase === 'bid' ? S.turn === p : S.phase === 'ans' && S.bid.s === p; return { cls: 'op' + (turn ? ' turn' : '') + (S.in.includes(p) ? '' : ' out'), tag: `<div class="tag"><b>${nm(p)}</b><i>${Art.koban()}${P.coins}</i></div>` } };
  function people(mood = {}) {
    const n = S.P.length, ord = Array.from({ length: n - 1 }, (_, i) => (ME + 1 + i) % n);
    $('ops').innerHTML = ord.map(p => { const x = seat(p), k = S.P[p].hand.length; return `<div class="${x.cls}" id="p${p}">${x.tag}<div class="fc">${face(p, mood[p] || (S.phase === 'ans' && p !== S.bid.s ? 'd' : 'n'))}</div><div class="hd">${S.P[p].hand.map((_, i) => `<svg class="cd" viewBox="0 0 60 86" style="transform:rotate(${(i - (k - 1) / 2) * 8}deg)">${Art.back}</svg>`).join('')}</div></div>` }).join('');
    const x = seat(ME); let m = $('p' + ME); if (!m) { $('me').innerHTML = `<div id="p${ME}"></div><div id="hand" aria-label="きみの手札"></div>`; m = $('p' + ME) } m.className = x.cls; m.innerHTML = `<div class="fc">${face(ME, mood[ME] || 'n')}</div>${x.tag}`;
  }
  function hand() {
    const f = pick?.f ?? (S.bid && S.phase === 'ans' ? S.bid.f : 0);
    $('hand').replaceChildren(...S.P[ME].hand.map(c => { const b = el('button', 'c' + (drop ? drop.includes(c.id) ? ' sel' : '' : f && (c.r === f || !c.r) ? ' up' : ''), Art.svg(c)); b.dataset.id = c.id; b.setAttribute('aria-label', Art.label(c)); if (fresh.includes(c.id)) b.style.visibility = 'hidden'; b.onclick = () => tap(c); return b }));
  }
  function claim(pop) {
    const b = S.bid; $('claim').innerHTML = !b ? `<p style="text-align:center"><span class="big">${nm(S.turn)}からスタート</span>「○が△枚以上ある」と手札のことを言うよ</p>` : `<div class="fan">${Array.from({ length: b.c }, (_, i) => `<svg class="cd" viewBox="0 0 60 86" style="${pop ? `animation-delay:${i * .09}s` : 'animation:none'}"><rect x="1" y="1" width="58" height="84" rx="8" fill="#fffaf0" stroke="${Art.K}" stroke-width="2.500"/><text class="ix" x="17" y="27" font-size="20" fill="${Art.K}">${b.f}</text><text class="ix" x="34" y="66" font-size="27" fill="${Art.K}" opacity=".22">？</text></svg>`).join('')}</div><p>${nm(b.s)}の手札には<span class="big">${words(b)}！</span>${S.P[b.s].swapped ? `(${S.P[b.s].swapped}枚こうかんした)` : b.s === ME ? 'うたがう人はいるかな？' : 'ウソかも？'}</p>`;
  }
  // えらんでいる数字(または言われた数字)の4枚と葉っぱ2枚が、どこにあるか
  function clue() {
    const f = pick?.f ?? S.bid?.f; $('clue').hidden = !f; if (!f) return; const h = S.P[ME].hand, one = (c, mine, gone, back) => `<div class="${mine ? 'me' : gone ? 'no' : ''}">${mine || gone ? Art.svg(c) : `<svg class="cd" viewBox="0 0 60 86"><rect x="1.500" y="1.500" width="57" height="83" rx="8" fill="#ffffff1f" stroke="#fff" stroke-width="2.500" stroke-dasharray="6 5"/>${back}<text class="ix" x="30" y="${c.s ? 72 : 74}" font-size="27" fill="#fff">？</text></svg>`}${mine ? 'きみ' : gone ? 'すてた' : 'どこ？'}</div>`;
    const four = ['h', 's', 'c', 'd'].map(s => one({ r: f, s }, h.some(c => c.r === f && c.s === s), S.table.some(c => c.r === f && c.s === s), Art.suit(s, 30, 28, 1.5, 0, '#ffffffc0'))), lm = h.filter(c => !c.r).length, lt = S.table.filter(c => !c.r).length, two = Array.from({ length: Game.LEAF }, (_, i) => one({ r: 0 }, i < lm, i >= lm && i < lm + lt, Art.leaf(30, 28, 1.3)));
    $('clue').innerHTML = `${f}は4枚だけ。葉っぱ2枚は、どの数字にも化ける<div class="sl">${four.join('')}<div class="gap"></div>${two.join('')}</div>`;
  }
  const trash = () => { $('trash').innerHTML = S.table.length ? `<span>すてた札</span>${S.table.map(c => c.r ? `<b style="color:${Art.col(c.s)}"><svg viewBox="-11 -11 22 22" aria-hidden="true">${Art.suit(c.s, 0, 0)}</svg>${c.r}</b>` : '<b style="color:#2f6d1c">葉っぱ</b>').join('')}` : '' };
  function all(mood) { $('rd').textContent = S.final ? '決勝' : `${Math.min(S.round, Game.ROUNDS)}/${Game.ROUNDS}回戦`; people(mood); hand(); claim(); clue(); trash() }
  function bubble(p, t, cls = '', ms = 1200) { const b = el('div', 'bub ' + cls, t), h = p === ME ? $('p' + ME) : $('p' + p); if (!h) return; h.querySelector('.bub')?.remove(); if (p === ME) { b.style.left = '0'; b.style.transform = 'none'; b.style.animation = 'none' } h.append(b); if (ms) setTimeout(() => b.remove(), fast ? ms * .7 : ms) }

  /* ---- 飛ぶ札と小判 ---- */
  const box = e => e?.getBoundingClientRect(), mid = r => [r.left + r.width / 2, r.top + r.height / 2];
  function fly(html, a, b, w, { ms = 380, spin = 0, delay = 0, w2 = w, flip } = {}) {
    if (calm || !a || !b) return Promise.resolve(); const d = el('div', 'fly', html), t = fast ? ms * .6 : ms, dl = fast ? delay * .6 : delay; d.style.width = w + 'px'; d.style.opacity = 0; document.body.append(d);
    const h = d.offsetHeight, [x, y] = mid(a), [X, Y] = mid(b), at = (x, y, k, r, f) => `translate(${x - w / 2}px,${y - h / 2}px) scale(${f ? .02 : k},${k}) rotate(${r}deg)`;
    if (flip) setTimeout(() => d.innerHTML = flip, dl + t * .5);
    d.animate([{ transform: at(x, y, 1, 0), opacity: 1 }, { transform: at((x + X) / 2, (y + Y) / 2 - 38, 1.15, spin * .5, !!flip), opacity: 1, offset: .5 }, { transform: at(X, Y, w2 / w, spin), opacity: 1 }], { duration: t, delay: dl, easing: 'cubic-bezier(.35,.1,.4,1)' });
    return new Promise(ok => setTimeout(() => { d.remove(); ok() }, dl + t));
  }
  const spot = p => p === ME ? box($('hand')) : box($('p' + p)?.querySelector('.hd')) || box($('p' + p));

  /* ---- できごと ---- */
  async function show(ev, N, g) {
    for (const e of ev) {
      if (g !== gen) return;
      if (e.t === 'deal') {
        S = N; pick = drop = null; fresh = S.P[ME].hand.map(c => c.id); $('duel').hidden = true; $('acts').replaceChildren(); all(); say(S.final ? `決勝！ のこったのは ${S.in.map(nm).join('と')}` : `${S.round}回戦。カードをくばるよ`); Snd.play('deal');
        const c = box($('claim')); await Promise.all(S.in.flatMap((p, i) => Array.from({ length: Game.HAND }, (_, k) => fly(Art.svg(Art.back), c, p === ME ? box($('hand').children[k]) : spot(p), 34, { w2: p === ME ? 58 : 23, delay: k * 85 + i * 30, ms: 300, spin: 360 })))); if (g !== gen) return;
        fresh = []; hand(); if (!calm) [...$('hand').children].forEach((b, i) => b.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 170, delay: i * 45, fill: 'backwards' })); Snd.play('flip', 1); await sleep(350); if (S.in.length < S.P.length && !S.in.includes(ME)) say('決勝はきみぬき。見守ろう'); await sleep(400);
      }
      if (e.t === 'swap') {
        const from = e.out.map((c, i) => e.p === ME ? box(document.querySelector(`#hand [data-id="${c.id}"]`)) : spot(e.p)), t = box($('trash')); Snd.play('slide'); say(`${nm(e.p)}が ${e.out.map(Art.label).join('と')} をすてて、${e.out.length}枚引いた`); if (e.p !== ME) bubble(e.p, `${e.out.length}枚こうかん`);
        await Promise.all(e.out.map((c, i) => fly(e.p === ME ? Art.svg(c) : Art.svg(Art.back), from[i], t, e.p === ME ? 58 : 30, { w2: 24, delay: i * 90, spin: 360, flip: e.p === ME ? null : Art.svg(c) }))); if (g !== gen) return;
        S = N; drop = null; fresh = e.p === ME ? e.got.map(c => c.id) : []; all(); Snd.play('slide');
        await Promise.all(e.got.map((c, i) => fly(Art.svg(Art.back), box($('stage')), e.p === ME ? box(document.querySelector(`#hand [data-id="${c.id}"]`)) : spot(e.p), 34, { w2: e.p === ME ? 58 : 23, delay: i * 110, flip: e.p === ME ? Art.svg(c) : null }))); fresh = []; hand(); await sleep(e.p === ME ? 150 : 700);
      }
      if (e.t === 'bid') { S = N; pick = drop = null; all(); claim(true); Snd.play('say'); if (e.p !== ME) bubble(e.p, `${e.f}が${e.c}枚以上！`, '', 1500); say(`${nm(e.p)}「${words(e)}！」`); await sleep(e.p === ME ? 500 : 800) }
      if (e.t === 'pass') { S = N; Snd.play('tap'); all(); say(`だれもうたがわなかった。次は${nm(e.p)}の番`); await sleep(750) }
      if (e.t === 'duel') await duel(e, g);
      if (e.t === 'final') { say(`同点！ ${e.who.map(nm).join('と')}で決勝だ！`); Snd.play('roll'); await sleep(1700) }
    }
  }
  // うそだ！ → 言った人の手札を1枚ずつめくって数える
  async function duel(e, g) {
    const { b } = e; $('acts').replaceChildren(); e.say.forEach(p => bubble(p, 'うそだ！', 'lie', 1500)); people({ [b.s]: 'x' }); e.say.forEach(p => bubble(p, 'うそだ！', 'lie', 1500)); Snd.play('lie'); say(e.say.length > 1 ? `${e.say.map(nm).join('と')}が「うそだ！」。勝負するのは、順番が近い${nm(e.by)}` : `${nm(e.by)}「うそだ！」`);
    if (!calm) $('stage').animate([{ transform: 'none' }, { transform: 'translate(-7px,4px)' }, { transform: 'translate(7px,-4px)' }, { transform: 'none' }], 260); await sleep(e.say.length > 1 ? 2000 : 1350); if (g !== gen) return;
    const D = $('duel'); D.innerHTML = `<p class="t">${nm(b.s)}が言ったのは<span class="big" style="display:block;color:var(--gold)">${words(b)}！</span></p><div id="dc">${e.hand.map(() => `<div class="f">${Art.svg(Art.back)}</div>`).join('')}</div><p id="sum" class="big">${b.f}は 0枚</p><div id="stamp" style="visibility:hidden">ウソ！</div><p id="why" class="t" style="visibility:hidden">　</p><div id="ev" style="visibility:hidden"></div><div id="pay" style="visibility:hidden"></div>`; D.hidden = false; if (!calm) D.animate([{ opacity: 0 }, { opacity: 1 }], 180);
    say(`${nm(b.s)}の手札をめくるよ`); await sleep(450); let n = 0;
    // ちがう札 → 本物 → 葉っぱ の順にめくって、もりあげる
    const seen = [...e.hand, ...e.own, ...e.table].filter(c => c.r === b.f).map(c => c.s), ord = [...e.hand].sort((x, y) => (x.r === b.f ? 1 : x.r ? 0 : 2) - (y.r === b.f ? 1 : y.r ? 0 : 2));
    for (const [i, c] of ord.entries()) {
      if (g !== gen) return; const f = $('dc').children[i], turn = (h, cls) => { f.innerHTML = h; f.className = 'f ' + cls };
      Snd.play('flip', i); if (!calm) { await f.firstChild.animate([{ transform: 'none' }, { transform: 'scaleX(0)' }], fast ? 60 : 100).finished; turn(Art.svg(c), ''); await f.firstChild.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1.08) translateY(-8px)' }, { transform: 'none' }], fast ? 110 : 190).finished } else turn(Art.svg(c), '');
      if (c.r === b.f) { n++; f.className = 'f hit'; Snd.play('hit', n) } else if (!c.r) { await sleep(330); const p = el('div', 'pf', Art.puff); f.append(p); Snd.play('doron'); if (!calm) p.animate([{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(1.25)', opacity: 1, offset: .35 }, { transform: 'scale(1.5)', opacity: 0 }], { duration: 620, fill: 'forwards' }); await sleep(210); const used = [...'hscd'].find(s => !seen.includes(s)) || 'h'; seen.push(used); const cd = f.querySelector('.cd'); cd.outerHTML = Art.svg({ r: b.f, s: used }, '', true); f.className = 'f hit'; n++; await sleep(330); p.remove() } else f.className = 'f miss';
      $('sum').textContent = `${b.f}は ${n}枚`; if (n && c.r === b.f || !c.r) if (!calm) $('sum').animate([{ transform: 'scale(1.4)' }, { transform: 'none' }], 200); await sleep(240);
    }
    Snd.play('roll'); await sleep(900); if (g !== gen) return; const st = $('stamp'); st.textContent = e.truth ? '本当！' : 'ウソ！'; st.className = e.truth ? 'y' : 'n'; st.style.visibility = ''; if (!calm) st.animate([{ transform: 'rotate(-5deg) scale(3)', opacity: 0 }, { transform: 'rotate(-5deg) scale(.9)', opacity: 1, offset: .7 }, { transform: 'rotate(-5deg)' }], 280); Snd.play(e.truth ? 'yes' : 'no');
    const cnt = e.real + e.leaf, sum = e.leaf ? `${b.f}が${e.real}枚 + 葉っぱ${e.leaf}枚 = ${cnt}枚` : `${b.f}は${cnt}枚`; $('why').textContent = `${sum}。「${b.c}枚以上」${e.truth ? 'あった' : 'に足りない'}！`; $('why').style.visibility = '';
    if (e.own.length) { $('ev').innerHTML = `<span>${nm(e.by)}が持っていた${b.f}と葉っぱ</span>${e.own.map(c => Art.svg(c)).join('')}`; $('ev').style.visibility = '' }
    await sleep(500); const pay = $('pay'); pay.innerHTML = `<div class="fc" id="pl">${face(e.l, 'o')}</div><span>${e.final ? `${nm(e.l)}の負け` : `${nm(e.l)}が${nm(e.w)}に<br>小判を1枚わたす`}</span><div class="fc" id="pw">${face(e.w, 'g')}</div>`; pay.style.visibility = '';
    if (!e.final) { Snd.play('coin'); await fly(Art.koban(), box($('pl')), box($('pw')), 26, { ms: 650, spin: 720 }); if (g !== gen) return; S.P.forEach((p, i) => p.coins = e.coins[i]); people({ [e.l]: 'o', [e.w]: 'g' }) }
    say(e.truth ? `${nm(b.s)}は本当に持っていた。うたがった${nm(e.by)}の負け` : `${nm(b.s)}のウソを、${nm(e.by)}が見ぬいた！`);
    // 読み終わるまで待つ
    await new Promise(ok => { const t = RM ? setTimeout(ok, 9000) : 0, b = el('button', 'btn go', '次へ'); b.onclick = () => { clearTimeout(t); Snd.play('tap'); ok() }; $('acts').replaceChildren(b) }); $('acts').replaceChildren();
  }

  /* ---- きみの操作 ---- */
  const key = () => S.round + ':' + S.log.length + S.phase;
  function send(a) { sent = key(); $('acts').replaceChildren(); T.send(a) }
  function controls() {
    const w = Game.waiting(S); if (S.phase === 'over') return;
    if (!w.includes(ME) || sent === key() && S.phase === 'ans') { $('acts').replaceChildren(); if (S.phase === 'bid') say(`${nm(S.turn)}が考え中…`); else if (w.length) say(S.bid.s === ME ? 'みんな、きみの言葉をうたがっているよ…' : `${w.map(nm).join('と')}が考え中…`); return }
    if (S.phase === 'ans') return answer(); if (!pick) { Snd.play('mine'); start() } bidUI();
  }
  function answer() {
    const b = S.bid, end = Game.top(b), nx = Game.next(S, b.s) === ME, no = el('button', 'btn red big2', `うそだ！<small>はずれたら小判を1枚失う</small>`), ok = el('button', 'btn big2', `見のがす<small>${end ? 'これより上は言えない' : nx ? '次はきみが、もっと強いことを言う' : '勝負しない'}</small>`); ok.disabled = end;
    no.onclick = () => { bubble(ME, 'うそだ！', 'lie', 900); say('みんなの返事を待っているよ…'); send({ t: 'lie' }) }; ok.onclick = () => { Snd.play('tap'); say('みんなの返事を待っているよ…'); send({ t: 'ok' }) };
    const d = el('div', 'two'); d.append(no, ok); $('acts').replaceChildren(d); say(`${nm(b.s)}の「${words(b)}」、本当だと思う？`);
  }
  const least = f => { for (let c = Game.MIN; c <= Game.MAX; c++) if (Game.legal(S, c, f)) return c; return 0 };
  function start() { // さいしょは、本当のことを言える中で一番弱いものをえらんでおく
    const h = S.P[ME].hand; let o = null; for (let c = Game.MAX; c >= Game.MIN; c--) for (let f = 13; f >= S.lo; f--) if (Game.legal(S, c, f)) { const t = Game.count(h, f) >= c; if (!o || t || !o.t) o = { c, f, t } } pick = { c: o.c, f: o.f };
  }
  function bidUI() {
    const h = S.P[ME].hand, has = Game.count(h, pick.f), row = (t, list) => { const d = el('div', 'pk', `<span>${t}</span>`); list.forEach(([html, on, dis, f, lab]) => { const b = el('button', '', html); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', lab); b.disabled = dis; b.onclick = () => { Snd.play('tap'); f(); bidUI() }; d.append(b) }); return d };
    hand(); clue(); if (drop) {
      const d = el('div', 'two'), a = el('button', 'btn', 'やめる'), b = el('button', 'btn go m', drop.length ? `${drop.length}枚すてて引く` : 'すてる札をえらんでね'); b.disabled = !drop.length; a.onclick = () => { drop = null; bidUI() }; b.onclick = () => { const ids = drop; pick = null; send({ t: 'swap', ids }) }; d.append(a, b); $('acts').replaceChildren(d); say('すてる札を2枚までタップ。すてた札はみんなに見えるよ'); return;
    }
    const ns = Array.from({ length: 14 - S.lo }, (_, i) => S.lo + i), cs = [2, 3, 4, 5], d = el('div', 'two'), can = Game.canSwap(S, ME);
    if (can) { const x = el('button', 'btn', 'こうかん<small>1回だけ・2枚まで</small>'); x.onclick = () => { Snd.play('tap'); drop = []; bidUI() }; d.append(x) }
    const g = el('button', 'btn go m', `「${words(pick)}！」<small>${has >= pick.c ? '本当のこと' : 'これはウソ'}(持っているのは${has}枚)</small>`); g.onclick = () => send({ t: 'bid', c: pick.c, f: pick.f }); d.append(g);
    $('acts').replaceChildren(row('数字', ns.map(f => [f, f === pick.f, !least(f), () => { pick.f = f; if (!Game.legal(S, pick.c, f)) pick.c = least(f) }, `${f}`])), row('枚数', cs.map(c => [`${c}<small>枚以上</small>`, c === pick.c, !ns.some(f => Game.legal(S, c, f)), () => { pick.c = c; if (!Game.legal(S, c, pick.f)) pick.f = ns.find(f => Game.legal(S, c, f)) }, `${c}枚以上`])), d);
    say(S.bid ? `「${words(S.bid)}」より強く。枚数をふやすか、同じ枚数で大きい数字` : 'きみから。手札のことを言おう。ウソでもいいよ');
  }
  function tap(c) { if (!drop) { if (S.phase === 'bid' && S.turn === ME && pick && c.r && least(c.r)) { Snd.play('tap'); pick.f = c.r; if (!Game.legal(S, pick.c, c.r)) pick.c = least(c.r); bidUI() } return } Snd.play('tap'); if (drop.includes(c.id)) drop = drop.filter(x => x !== c.id); else if (drop.length < Game.SWAP) drop = [...drop, c.id]; bidUI() }

  /* ---- 進行 ---- */
  async function run(table) {
    T = table; ME = T.me; S = null; pick = drop = null; sent = ''; const g = ++gen; $('title').hidden = true; $('game').hidden = false; $('duel').hidden = true; $('me').innerHTML = ''; $('acts').replaceChildren(); scrollTo(0, 0);
    for (; ;) {
      const m = await T.next(); if (g !== gen) return;
      if (!m.ev.length || m.ev.some(e => e.t !== 'ans')) $('acts').replaceChildren();
      if (m.jump || !S) { S = m.S; sent = ''; pick = drop = null; $('duel').hidden = true; if (!m.jump) await show(m.ev, m.S, g); else all() } else await show(m.ev, m.S, g); if (g !== gen) return;
      const early = S.phase === 'ans' && m.S.phase === 'ans' && m.ev.every(e => e.t === 'ans'); S = m.S; for (const e of m.ev) if (e.t === 'ans' && early && e.p !== ME) bubble(e.p, '決めた', '', 900);
      if (S.phase === 'over') return finish(m.ev); if (!early) all(); if (T.idle()) controls();
    }
  }
  function finish() {
    const w = S.winner; people({ [w]: 'g' }); $('duel').hidden = true; rec.n++; if (w === ME) rec.w++; store('doron-rec', rec); Snd.play(w === ME ? 'win' : 'lose'); say(w === ME ? 'きみの勝ち！' : `${nm(w)}の勝ち`);
    const r = S.P.map((_, i) => i).sort((a, b) => (b === w) - (a === w) || S.P[b].coins - S.P[a].coins), online = !!RM;
    $('end').innerHTML = `<h2>${w === ME ? 'きみの勝ち！' : nm(w) + 'の勝ち'}</h2><p>${S.final ? '小判が同点だったので、決勝で決まったよ' : S.P.some(p => p.coins <= 0) ? 'だれかの小判がなくなったので、一番多い人の勝ち' : `${Game.ROUNDS}回戦が終わって、小判が一番多い人の勝ち`}</p><ol id="rank">${r.map(p => `<li><div class="fc">${face(p, p === w ? 'g' : 'n')}</div><span>${nm(p)}</span><span>${Art.koban()} ${S.P[p].coins}枚</span></li>`).join('')}</ol><p>これまで ${rec.n}回中 ${rec.w}回 勝ち</p>${online && !RM.host ? '<p>次は部屋を作った人がえらぶよ</p>' : ''}<div class="row">${online && !RM.host ? '' : '<button class="btn go" id="again">もう1回</button>'}<button class="btn" id="home">${!online ? 'タイトルへ' : RM.host ? 'ほかのゲーム' : '部屋にもどる'}</button></div>`;
    if ($('again')) $('again').onclick = () => { if (online) return RM.again(); $('end').close(); run(solo(S.P.length)) }; $('home').onclick = () => { if (online) return RM.exit(); $('end').close(); title() };
    const g = gen; setTimeout(() => { if (g === gen) $('end').showModal() }, 900);
  }
  function title() {
    gen++; T = null; $('game').hidden = true; $('title').hidden = false; $('cont').hidden = !load('doron-save'); $('rec').textContent = rec.n ? `これまで ${rec.n}回中 ${rec.w}回 勝ち` : '';
    document.querySelectorAll('[data-n]').forEach(b => { const o = +b.dataset.n === num; b.classList.toggle('on', o); b.setAttribute('aria-pressed', o) }); document.querySelectorAll('[data-lv]').forEach(b => { const o = +b.dataset.lv === lv; b.classList.toggle('on', o); b.setAttribute('aria-pressed', o) });
  }

  /* ---- 題名の絵と説明 ---- */
  const put = (k, m, x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${Art.CH[k].d(m)}</g>`, cd = (c, x, y, r, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s}) translate(-30 -43)">${Art.card(c)}</g>`;
  $('poster').innerHTML = `<circle cx="200" cy="104" r="98" fill="#ffe9a6"/><circle cx="240" cy="70" r="13" fill="#f7d888"/><circle cx="150" cy="60" r="8" fill="#f7d888"/>${put('fukurou', 'd', 18, 66, 1.05)}${put('usagi', 'x', 276, 70, 1.05)}${put('kitsune', 'n', 78, 84, 1.05)}${put('tanuki', 'g', 140, 62, 1.35)}<path d="M-6 206Q200 178 406 206V250H-6Z" fill="#127a63" stroke="${Art.K}" stroke-width="4"/><path d="M-6 206Q200 178 406 206" fill="none" stroke="#a45a2c" stroke-width="9"/>${cd({ r: 13, s: 'h' }, 128, 190, -20, .95)}${cd({ r: 13, s: 's' }, 172, 178, -7, .95)}${cd({ r: 13, s: 'c' }, 216, 178, 6, .95)}${cd({ r: 0, s: 'j' }, 262, 190, 19, .95)}`;
  const rule = (p, b, t) => `<div class="rule"><div class="pic">${p}</div><div><b>${b}</b><span>${t}</span></div></div>`, cs = (...a) => a.map(c => Art.svg(c)).join('');
  $('help').innerHTML = `<h2>あそびかた</h2>` +
    rule(cs({ r: 13, s: 'h' }, { r: 13, s: 's' }), '自分の手札のことを言う', '手札は5枚。「13が2枚以上ある！」のように言う。ウソでもいい。前の人より枚数をふやすか、同じ枚数で大きい数字にする。') +
    rule(cs({ r: 0, s: 'j' }), '葉っぱは、どの数字にも化ける', 'ジョーカーのこと。ぜんぶで2枚。13が1枚と葉っぱ1枚でも「13が2枚以上」は本当になる。') +
    rule(Art.chara('kitsune', 'd'), 'あやしいと思ったら「うそだ！」', '同じ数字は4枚だけ。きみが13を3枚持っているのに「13が2枚以上」と言われたら…？ 何人も言ったときは、話した人の次から数えて近い人が勝負する。') +
    rule(Art.koban(), '負けたら小判を1枚わたす', '足りなければ、言った人の負け。言った枚数か、それより多く持っていたら、うたがった人の負け。負けた人から次の回戦をはじめる。') +
    rule(cs({ r: 8, s: 'd' }, { r: 10, s: 'c' }), '1回戦に1度、こうかんできる', '自分が言う番のとき、2枚まですてて引ける。すてた札はみんなに見える。その回戦でさいしょに言う人は、まだできない。') +
    rule(Art.chara('tanuki', 'g'), '小判が一番多い人の勝ち', `はじめは3枚ずつ。${Game.ROUNDS}回戦が終わるか、だれかの小判がなくなったら終わり。同点なら決勝をする。`) +
    `<p>使う数字は、2人なら10〜13、3人なら9〜13、4人なら8〜13。</p><div class="row"><button class="btn go" id="close">わかった</button></div>`;
  $('close').onclick = () => $('help').close(); $('how0').onclick = $('how1').onclick = () => { $('help').showModal(); $('help').scrollTop = 0 };
  document.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { num = +b.dataset.n; store('doron-n', num); Snd.unlock(); Snd.play('tap'); title() }); document.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => { lv = +b.dataset.lv; store('doron-lv', lv); Snd.unlock(); Snd.play('tap'); title() });
  $('go').onclick = () => { Snd.unlock(); run(solo(num)) }; $('cont').onclick = () => { Snd.unlock(); const x = load('doron-save'); if (x) run(solo(0, x)) };
  const lab = () => { $('snd').textContent = Snd.on ? '音あり' : '音なし'; $('snd').setAttribute('aria-pressed', Snd.on); $('spd').textContent = fast ? 'はやい' : 'ふつう'; $('spd').setAttribute('aria-label', '進む速さ: ' + $('spd').textContent) };
  $('snd').onclick = () => { Snd.toggle(); lab() }; $('spd').onclick = () => { fast = !fast; store('doron-fast', fast); lab() }; lab();
  document.addEventListener('pointerup', () => Snd.unlock(), true); // 部屋から来たときは、さいしょのタップで音を出す
  if (RM) run(HUB.table(RM, RULE)); else title();
}
