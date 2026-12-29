// 友だちとの部屋。広場が通信(PeerJS)を持ち、部屋を作った人の端末が親になる。
// ゲームは window.parent.Hiroba.enter(window) で「部屋の席」を受け取り、それを通してだけ話す。
//
// 【オンラインで遊べるゲームを足すとき】
//  1. index.html の GAMES のそのゲームに on:最大人数 を足す(最低人数が3人以上なら lo:最低人数 も。足りない分はコンピューターが入る)
//  2. ゲーム側の起動時に const R = Hiroba.enter(window) を見る。null ならいつもどおり(ひとり用)。
//     R = { host, me, ppl:[{id,name}] (席順), cpus (足すコンピューターの人数) }
//     R.start({ msg, down, up }) で受け取り開始(それまでに届いた分もまとめて来る)
//       親:   msg(conn, m) / down(conn)   conn = R.conn(id) は {id, open, send(m)}。つなぎ直しても同じもの
//       子:   msg(m) / up() = つながった・つなぎ直した。ここで親にあいさつを送り、今の状態をもらう。R.up(m) で親へ送る
//     番ごとに進むゲームは、R を直接使わずに Hiroba.table(R, …) を使うと楽(table.js)
//     R.over() = 決着した / R.again() = 同じゲームをもう一回(親だけ) / R.exit() = 部屋にもどる
const Room = hub => {
  const { GAMES, $, open, close } = hub, PRE = 'game-hiroba-1-', LIB = 'bakekurabe/lib/peerjs.min.js';
  const ON = GAMES.filter(g => g.on), MAX = Math.max(...ON.map(g => g.on)), full = g => g.n.replaceAll('|', '');
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`), copy = o => JSON.parse(JSON.stringify(o));
  const cleanName = s => String(s ?? '').replace(/[<>&"'`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 6) || 'ななし';
  const ss = { get(k) { try { return JSON.parse(sessionStorage.getItem('hiroba-' + k)) } catch { return null } }, set(k, v) { try { v == null ? sessionStorage.removeItem('hiroba-' + k) : sessionStorage.setItem('hiroba-' + k, JSON.stringify(v)) } catch { } } };
  let name = ''; try { name = localStorage.getItem('hiroba-name') || '' } catch { }
  const tok = ss.get('tok') || Array.from(crypto.getRandomValues(new Uint32Array(3)), x => x.toString(36)).join(''); ss.set('tok', tok);
  // Claudeのページの中では端末どうしの通信が止められているので、普通のWebサイトに置いたときだけ使える
  const ok = 'RTCPeerConnection' in window && !window.claude && !/claude/.test(location.hostname);

  /* ---- 通信 ---- */
  let peer = null, gen = 0, timers = [];
  const lib = () => window.Peer ? Promise.resolve() : new Promise((y, n) => { const s = document.createElement('script'); s.src = LIB; s.onload = y; s.onerror = () => { s.remove(); n(Error('lib')) }; document.head.append(s) });
  const every = (f, ms) => timers.push(setInterval(f, ms));
  const cut = () => { gen++; timers.forEach(clearInterval); timers = []; try { peer?.destroy() } catch { } peer = null };
  const send = (c, m) => { try { if (c?.open) c.send(copy(m)) } catch { } }; // ゲームの窓で作られた値はそのままでは送れないので写す
  document.addEventListener('visibilitychange', () => { if (!document.hidden && role === 'host' && peer?.disconnected && !peer.destroyed) peer.reconnect() });

  async function listen(code, h) {
    cut(); const g = gen; try { await lib() } catch { return g === gen && h.fail('通信の準備ができなかったよ。電波のいいところで試してね') } if (g !== gen) return;
    let tries = 0; const conns = new Set();
    const go = () => {
      const id = code || String(10000 + crypto.getRandomValues(new Uint32Array(1))[0] % 90000), p = peer = new Peer(PRE + id); let up = false;
      const retry = (max, ms, why) => { p.destroy(); if (++tries > max) return h.fail(why); setTimeout(() => g === gen && go(), ms) };
      p.on('open', () => { if (g === gen && !up) { up = true; code = id; h.open(id) } });
      p.on('connection', c => {
        c.seen = Date.now(); conns.add(c);
        c.on('data', m => { if (g !== gen) return; c.seen = Date.now(); if (m && typeof m === 'object') m.t === 'ping' ? send(c, { t: 'pong' }) : h.msg(c, m) });
        c.on('close', () => { if (conns.delete(c) && g === gen) h.gone(c) });
      });
      p.on('disconnected', () => setTimeout(() => { if (g === gen && peer === p && p.disconnected && !p.destroyed) p.reconnect() }, 1500));
      p.on('error', e => { if (g !== gen || peer !== p || up) return; e.type === 'unavailable-id' ? retry(20, code ? 3000 : 100, '部屋を作れなかったよ') : retry(3, 2000, 'サーバーにつながらないよ。少し待ってから試してね') });
    };
    go();
    every(() => { for (const c of [...conns]) if (Date.now() - c.seen > 14000) { conns.delete(c); h.gone(c); try { c.close() } catch { } } }, 3000);
  }
  // h: up() / msg(m) / down() / miss(回数) / fail(why)。切れたら自動でつなぎ直す
  async function dial(code, h) {
    cut(); const g = gen; try { await lib() } catch { return g === gen && h.fail('通信の準備ができなかったよ。電波のいいところで試してね') } if (g !== gen) return;
    let c = null, seen = 0, ever = false, tries = 0, wait = 0;
    const lost = () => {
      if (g !== gen || wait) return; if (c?.open) try { c.close() } catch { } c = null; up = () => { }; ever && !tries ? h.down() : ever || h.miss(tries + 1);
      if (++tries > 60) return h.fail(ever ? '部屋とのつながりが切れたよ' : 'その番号の部屋は見つからなかったよ');
      wait = setTimeout(() => { wait = 0; if (g === gen) go() }, Math.min(1000 * tries, 4000));
    };
    const go = () => {
      try { peer?.destroy() } catch { } const p = peer = new Peer(); seen = Date.now();
      p.on('open', () => {
        if (peer !== p) return; const k = c = p.connect(PRE + code, { reliable: true });
        k.on('open', () => { if (c !== k || g !== gen) return; ever = true; tries = 0; seen = Date.now(); up = m => send(k, m); h.up() });
        k.on('data', m => { if (c === k && g === gen) { seen = Date.now(); if (m && typeof m === 'object' && m.t !== 'pong') h.msg(m) } });
        k.on('close', () => c === k && lost());
      });
      p.on('error', () => { if (peer === p && !c?.open) lost() });
    };
    go();
    every(() => { if (c?.open) send(c, { t: 'ping' }); if (!wait && Date.now() - seen > 14000) lost() }, 3500);
  }

  /* ---- 部屋 ---- */
  // S = みんなが見る部屋のようす。P = 親だけが持つ名簿(tok と conn は外に出さない)
  let role = null, S = null, P = [], me = 0, up = () => { }, note = '', page = 'form', want = '', sheet = null;
  let shown = 0, left = 0, ended = 0, again = false, link = null, lock = null;
  const gameOf = id => ON.find(g => g.id === id), idOf = c => P.find(p => p.conn === c);
  const awake = () => { if (role && !document.hidden) navigator.wakeLock?.request('screen').then(l => { lock?.release().catch(() => { }); lock = l }, () => { }) };
  document.addEventListener('visibilitychange', awake);
  function begin(r) { role = r; S = null; P = []; note = ''; want = ''; shown = left = ended = 0; page = 'wait'; awake(); clearUrl(); hub.enter(); render() }
  const clearUrl = () => { try { if (location.search || location.hash) history.replaceState(null, '', location.pathname) } catch { } };
  function quit(why) { // 部屋から出て、入口にもどる
    if (role === 'host') P.forEach(p => send(p.conn, { t: 'no', why: '部屋を作った人が、部屋をとじたよ' })); else up({ t: 'bye' });
    role = null; up = () => { }; S = null; P = []; link = null; if (shown) { shown = 0; close() } ss.set('in', null); $('off').hidden = true; if ($('ask').open) $('ask').close(); sheet = null;
    lock?.release().catch(() => { }); lock = null; gen++; const g = gen; setTimeout(() => g === gen && cut(), 300); // 「出たよ」が届いてから切る
    if (why) { note = why; page = 'form'; hub.enter(); render() } else { note = ''; hub.leave() }
  }

  function make(old) {
    begin('host'); me = 1;
    P = [{ id: 1, name: cleanName(name), on: true, tok }]; let next = 2;
    if (old) { P = P.concat(old.ppl.map(p => ({ ...p, on: false, off: Date.now() }))); next = old.next }
    listen(old?.code, {
      open(code) { S = { code, play: null }; sync() },
      msg(c, m) {
        if (!S) return; const p = idOf(c);
        if (m.t === 'hi') {
          const t = String(m.tok).slice(0, 60); let q = P.find(x => x.tok === t && x.id !== 1);
          if (q) { if (q.conn && q.conn !== c) { const o = q.conn; q.conn = null; send(o, { t: 'no', why: '別の画面から部屋に入ったよ' }) } }
          else {
            if (P.length >= MAX) P = P.filter(x => x.on || S.play?.ids.includes(x.id));
            if (P.length >= MAX) return send(c, { t: 'no', why: `この部屋は満員だよ(${MAX}人まで)` });
            P.push(q = { id: next++, tok: t }); hub.ding();
          }
          Object.assign(q, { conn: c, on: true, name: cleanName(m.name) }); return sync();
        }
        if (!p) return;
        if (m.t === 'bye') { P = P.filter(x => x !== p); gameDown(p.id); sync() }
        else if (m.t === 'want') { p.want = gameOf(m.g) ? m.g : ''; sync() }
        else if (m.t === 'out') { if (S.play?.n === m.n) gameDown(p.id) }
        else if (m.t === 'g' && link && m.n === S.play?.n && S.play.ids.includes(p.id) && m.m && typeof m.m === 'object') link.take('msg', p.id, m.m);
      },
      gone(c) { const p = idOf(c); if (!p) return; Object.assign(p, { conn: null, on: false, off: Date.now(), want: '' }); gameDown(p.id); sync() },
      fail: quit
    });
    every(() => { const n = P.length; P = P.filter(p => p.on || S?.play?.ids.includes(p.id) || Date.now() - p.off < 120000); if (P.length !== n) sync() }, 10000);
    function sync() {
      if (!S) return; S.ppl = P.map(p => ({ id: p.id, name: p.name, on: p.on, want: p.want || '' }));
      P.forEach(p => send(p.conn, { t: 'room', S, you: p.id }));
      ss.set('in', { host: 1, code: S.code, next, ppl: P.filter(p => p.id !== 1).map(({ id, name, tok }) => ({ id, name, tok })) }); view();
    }
    syncAll = sync;
  }
  let syncAll = () => { };
  const gameDown = id => link && S.play?.ids.includes(id) && link.take('down', id);
  const least = (g, n) => Math.max(n < 2 ? 1 : 0, (g.lo || 2) - n); // 入れないといけないコンピューターの数
  function play(g, cpus) {
    const ids = P.filter(p => p.on).map(p => p.id); if (ids.length > g.on) return endPlay(); cpus = Math.max(least(g, ids.length), Math.min(cpus, g.on - ids.length));
    P.forEach(p => p.want = ''); S.play = { n: Date.now(), g: g.id, ids, cpus }; syncAll();
  }
  function endPlay() { S.play = null; syncAll() }

  function join(code) {
    begin('guest'); ss.set('in', { code });
    dial(code, {
      up() { $('off').hidden = true; again = true; up({ t: 'hi', tok, name: cleanName(name) }) },
      msg(m) {
        if (m.t === 'no') return quit(String(m.why).slice(0, 60));
        if (m.t === 'room') {
          let s; try { // 通信で来た値は形をそろえてから使う
            const { S: r } = m; s = { code: String(r.code).slice(0, 5), ppl: r.ppl.slice(0, 9).map(p => ({ id: +p.id, name: cleanName(p.name), on: !!p.on, want: String(p.want) })), play: r.play && gameOf(r.play.g) ? { n: +r.play.n, g: r.play.g, ids: r.play.ids.map(Number), cpus: +r.play.cpus } : null };
          } catch { return }
          S = s; me = +m.you; want = S.ppl.find(p => p.id === me)?.want || ''; const was = shown; view(); if (again && was && was === shown) link?.take('up'); again = false; return; // 同じゲームの途中でつなぎ直した
        }
        if (m.t === 'g' && link && m.n === shown) link.take('msg', m.m);
      },
      down() { $('off').hidden = false },
      miss(n) { if (n < 2) return; note = 'まだ見つからないよ。番号が合っているか、部屋を作った人がこのページを開いているか、確かめてね。'; render() },
      fail: quit
    });
  }

  /* ---- ゲームに渡す「部屋の席」 ---- */
  function seat(pl) {
    const n = pl.n, host = role === 'host', live = () => link === L, conns = {}; let h = null, q = [];
    const L = {
      host, me, cpus: pl.cpus, ppl: pl.ids.map(id => ({ id, name: S.ppl.find(p => p.id === id)?.name || 'ななし' })),
      conn: id => conns[id] ||= { id, get open() { return live() && !!P.find(p => p.id === id)?.conn?.open }, send(m) { if (live()) send(P.find(p => p.id === id)?.conn, { t: 'g', n, m }) }, close() { } },
      up(m) { if (live()) up({ t: 'g', n, m }) },
      start(x) { h = x; if (!host) h.up(); const w = q; q = []; w.forEach(a => L.take(...a)) },
      take(k, ...a) { if (!h) return k !== 'up' && q.push([k, ...a]); if (host) a[0] = L.conn(a[0]); h[k]?.(...a) },
      live, over(v = true) { if (live()) ended = v ? n : 0 }, again() { if (live() && host) play(gameOf(pl.g), pl.cpus) }, exit() { if (live()) back() }
    };
    return L;
  }
  function view() {
    const pl = S.play, mine = pl && pl.ids.includes(me);
    if (mine && pl.n !== shown && pl.n !== left) { shown = pl.n; sheet = null; if ($('ask').open) $('ask').close(); link = seat(pl); open(gameOf(pl.g), '部屋') }
    else if (shown && pl?.n !== shown) { shown = 0; link = null; close(); if ($('ask').open) $('ask').close(); sheet = null }
    page = 'room'; note = ''; render(); if (sheet) ask();
  }
  function back() { // 上の「部屋」ボタン
    if (role === 'guest') { up({ t: 'out', n: shown }); left = shown; shown = 0; link = null; close(); return render() }
    if (ended === shown) return endPlay();
    dialog('<h2>ゲームを終わりにする？</h2><p>みんなの画面も部屋にもどるよ。</p><div class="row"><button class="b" id="no">つづける</button><button class="b y" id="yes">終わりにする</button></div>'); $('yes').onclick = () => { $('ask').close(); endPlay() };
  }

  /* ---- 画面 ---- */
  const dialog = h => { const d = $('ask'); d.innerHTML = h; if (!d.open) d.showModal(); $('no').onclick = () => { sheet = null; d.close() } };
  $('ask').addEventListener('cancel', () => sheet = null);
  function ask() { // 親がゲームを選んだとき: コンピューターを足すか決めて始める
    const g = gameOf(sheet.g), n = P.filter(p => p.on).length, max = g.on - n, min = least(g, n); if (max < 0) { sheet = null; return $('ask').close() } sheet.cpus = Math.max(min, Math.min(sheet.cpus, max)); const c = sheet.cpus;
    dialog(`<h2>${full(g)}</h2><p>${g.t}</p><div class="cpu"><span>コンピューター</span><button class="b" id="mi" aria-label="へらす" ${c <= min ? 'disabled' : ''}>−</button><b>${c}人</b><button class="b" id="pl" aria-label="ふやす" ${c >= max ? 'disabled' : ''}>＋</button></div>${min && n > 1 ? `<p>${g.lo}人で遊ぶゲームだから、足りない${min}人はコンピューターが入るよ。</p>` : ''}${n < 2 ? '<p>まだ友だちが来ていないよ。待つなら「もどる」を押してね。</p>' : ''}<div class="row"><button class="b" id="no">もどる</button><button class="b y" id="yes" style="flex:2">${n + c}人ではじめる</button></div>`);
    $('mi').onclick = () => { sheet.cpus--; ask() }; $('pl').onclick = () => { sheet.cpus++; ask() }; $('yes').onclick = () => { const s = sheet; sheet = null; $('ask').close(); play(g, s.cpus) };
  }
  const COL = ['#ffd13b', '#ff8a7a', '#7fd6a4', '#8fc7ff', '#d9a8ff', '#ffb35c'];
  const alertH = () => note ? `<p class="note" role="alert">${esc(note)}</p>` : '';
  function form(code = '') { page = 'form'; hub.enter(); render(code) }
  function render(code = '') {
    const e = $('room'); if (e.hidden || shown) return;
    if (page === 'form') {
      e.innerHTML = `<h1>友だちと遊ぶ</h1>${alertH()}<div class="box"><label for="nm">あなたの名前(6文字まで)</label><input id="nm" maxlength="6" autocomplete="off" placeholder="なまえ" value="${esc(name)}"></div>
      <div class="box"><label for="cd">部屋に入る</label><div class="row"><input id="cd" inputmode="numeric" maxlength="5" autocomplete="off" placeholder="5けたの番号" value="${esc(code)}"><button class="b ${code ? 'y' : ''}" id="jn">入る</button></div></div>
      ${code ? '' : '<div class="box"><b>部屋を作る</b><p>番号を友だちに送って、集まってからゲームを選ぶよ。</p><button class="b y" id="mk">部屋を作る</button></div>'}<button class="b" id="bye">広場にもどる</button>`;
      const keep = () => { name = $('nm').value.trim() ? cleanName($('nm').value) : ''; try { localStorage.setItem('hiroba-name', name) } catch { } if (!name) { note = '先に名前を入れてね'; const c = $('cd').value; render(c.length === 5 && code ? c : ''); $('cd').value = c; $('nm').focus() } return name };
      $('jn').onclick = () => { if (!keep()) return; const c = $('cd').value.normalize('NFKC').replace(/\D/g, ''); if (c.length !== 5) { note = '部屋の番号は5けたの数字だよ'; return render() } join(c) };
      $('cd').onkeydown = $('nm').onkeydown = x => { if (x.key === 'Enter' && !x.isComposing) x.target.blur() };
      if ($('mk')) $('mk').onclick = () => { if (keep()) make() }; $('bye').onclick = () => { note = ''; clearUrl(); hub.leave() }; return;
    }
    if (page === 'wait') { e.innerHTML = `<h1>${role === 'host' ? '部屋を作っているよ…' : '部屋をさがしているよ…'}</h1>${alertH()}<button class="b" id="bye">やめる</button>`; $('bye').onclick = () => quit(); return }
    const host = role === 'host', pl = S.play, boss = S.ppl[0], n = S.ppl.filter(p => p.on).length, url = location.origin + location.pathname + '?room=' + S.code, y = scrollY;
    e.innerHTML = `<div class="box code"><span>部屋の番号</span><b>${S.code}</b><button class="b ${n < 2 ? 'y' : ''}" id="inv">友だちをさそう</button></div>
    <h2>いる人 ${n}人</h2><ul class="ppl">${S.ppl.map((p, i) => `<li class="${p.on ? '' : 'off'}"><i style="background:${COL[i % COL.length]}">${esc([...p.name][0])}</i><span>${esc(p.name)}${p.id === me ? '<small>あなた</small>' : ''}${p.on ? '' : '<small>つながるのを待っているよ</small>'}</span>${host && p.id !== me ? `<button data-kick="${p.id}" aria-label="${esc(p.name)}を部屋から出す">×</button>` : ''}</li>`).join('')}</ul>
    ${pl ? `<div class="box"><b>いま「${full(gameOf(pl.g))}」で遊んでいるよ</b>${pl.ids.includes(me) ? '<button class="b y" id="re">ゲームにもどる</button>' : '<p>終わったら、次のゲームからいっしょに遊べるよ。</p>'}</div>` : ''}
    <h2>${host ? 'ゲームをえらぶ' : 'やりたいゲーム'}</h2><p>${host ? n < 2 ? '友だちが入ったら、ここでえらんではじめよう。' : 'みんなで話して、1つえらんでね。' : `タップすると、やりたいゲームがみんなに伝わるよ。はじめるのは${esc(boss.name)}。`}</p>
    <div class="list">${ON.map(g => { const w = S.ppl.filter(p => p.want === g.id), over = n > g.on; return `<button class="card" data-g="${g.id}" ${over && host ? 'disabled' : ''} ${host ? '' : `aria-pressed="${want === g.id}"`}><img src="art/${g.id}.jpg" alt="" width="640" height="480">${w.length ? `<i>${w.map(p => esc(p.name)).join('・')}がやりたい</i>` : ''}<span><b>${g.n.replaceAll('|', '<wbr>')}</b>${g.t}<small>${over ? `${g.on}人まで(いま${n}人)` : g.lo === g.on ? `${g.on}人(足りなければコンピューター)` : `${g.lo || 2}〜${g.on}人`}</small></span></button>` }).join('')}</div>
    ${GAMES.length > ON.length ? `<p class="sub">ほかの${GAMES.length - ON.length}本は、まだオンラインでは遊べないよ。</p>` : ''}${host ? '<p class="sub">あなたの画面が部屋になっているよ。遊んでいる間は、このページを開いたままにしてね。</p>' : ''}<button class="b" id="bye">${host ? '部屋をとじる' : '部屋を出る'}</button>`;
    scrollTo(0, y);
    $('bye').onclick = () => { if (!host || n < 2) return quit(); dialog('<h2>部屋をとじる？</h2><p>みんな部屋から出ることになるよ。</p><div class="row"><button class="b" id="no">やめる</button><button class="b y" id="yes">とじる</button></div>'); $('yes').onclick = () => quit() };
    if ($('re')) $('re').onclick = () => { left = 0; view() };
    $('inv').onclick = async () => {
      const text = `ゲーム広場で遊ぼう！ 部屋の番号は ${S.code}`; if (navigator.share) try { return await navigator.share({ text, url }) } catch (x) { if (x.name === 'AbortError') return }
      const b = $('inv'); try { await navigator.clipboard.writeText(`${text}\n${url}`); b.textContent = 'リンクをコピーしたよ' } catch { b.textContent = url }
    };
    e.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { if (host) { if (!S.play) { sheet = { g: b.dataset.g, cpus: 0 }; ask() } } else up({ t: 'want', g: want === b.dataset.g ? '' : b.dataset.g }) });
    e.querySelectorAll('[data-kick]').forEach(b => b.onclick = () => { const p = P.find(p => p.id === +b.dataset.kick); if (!p) return; send(p.conn, { t: 'no', why: '部屋から出されたよ' }); P = P.filter(x => x !== p); syncAll() });
  }

  const inside = () => link; // いま部屋のゲームが開いているか
  function boot() { // 読みこみ直したら同じ部屋へ。さそうリンクから来たら番号を入れておく
    if (!ok) return false; const q = new URLSearchParams(location.search).get('room'), was = ss.get('in');
    if (was && (!q || q === was.code)) { was.host ? make(was) : join(was.code); return true }
    if (/^\d{5}$/.test(q || '')) { form(q); return true } return false;
  }
  return { ok, form, boot, back, inside, get active() { return !!role || !$('room').hidden } };
};
