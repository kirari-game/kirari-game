// 友だちとの通信(PeerJS)。部屋を作った人の端末が進行役になる。
const Net = (() => {
  const PRE = 'dodonto-dice-v1-', LIB = '../bakekurabe/lib/peerjs.min.js';
  let peer, live = 0;
  // ゲーム広場の中で開かれたときは広場の部屋を使う。room=部屋の席(ひとり用で開かれたら null)
  const hub = (() => { try { return window.parent !== window && window.parent.Hiroba || null } catch { return null } })(), room = hub && hub.enter(window);
  // Claudeのページの中では端末どうしの通信が止められているので、普通のWebサイトに置いたときだけ使える
  const ok = () => !hub && !!window.RTCPeerConnection && !/claude/.test(location.hostname);
  const lib = () => window.Peer ? Promise.resolve() : new Promise((r, j) => { const s = document.createElement('script'); s.src = LIB; s.onload = r; s.onerror = () => j(Error('通信の準備ができませんでした')); document.head.append(s) });
  function open(id, my) {
    return new Promise((r, j) => {
      const p = peer = new Peer(id), t = setTimeout(() => j(Error('つながりませんでした')), 15000);
      p.on('open', () => { clearTimeout(t); r(p) });
      p.on('error', e => { clearTimeout(t); j(Object.assign(Error(e.type === 'peer-unavailable' ? 'その番号のへやが見つかりません' : 'つながりませんでした'), { type: e.type })) });
      p.on('disconnected', () => { if (my === live && !p.destroyed) setTimeout(() => { if (my === live && !p.destroyed) p.reconnect() }, 1500) });
    });
  }
  // on = {msg(conn, data), leave(conn)}
  async function host(on) {
    close(); const my = live; await lib();
    for (let i = 0; ; i++) {
      const code = String(10000 + Math.floor(Math.random() * 90000));
      try {
        const p = await open(PRE + code, my);
        p.on('connection', c => { c.on('data', d => my === live && on.msg(c, d)); c.on('close', () => my === live && on.leave(c)) });
        return code;
      } catch (e) { if (peer) peer.destroy(); if (e.type !== 'unavailable-id' || i > 3) throw e }
    }
  }
  // on = {msg(data), lost(), back()} 切れたら自動でつなぎ直す
  async function join(code, hello, on) {
    close(); const my = live; await lib(); let conn, tries = 0, up = false;
    const dial = () => new Promise(async (r, j) => {
      try {
        if (!peer || peer.destroyed || peer.disconnected) { if (peer) peer.destroy(); await open(undefined, my) }
        const c = conn = peer.connect(PRE + code, { reliable: true }), t = setTimeout(() => j(Error('つながりませんでした')), 12000);
        peer.once('error', e => { clearTimeout(t); j(Error(e.type === 'peer-unavailable' ? 'その番号のへやが見つかりません' : 'つながりませんでした')) });
        c.on('open', () => { clearTimeout(t); up = true; tries = 0; c.send(hello); r() });
        c.on('data', d => my === live && c === conn && on.msg(d));
        c.on('close', () => { if (my === live && c === conn && up) { up = false; on.lost(false); again() } });
      } catch (e) { j(e) }
    });
    const again = () => { if (my !== live) return; if (++tries > 8) return on.lost(true); setTimeout(() => { if (my === live) dial().then(() => on.back(), again) }, 1500) };
    await dial();
    document.addEventListener('visibilitychange', () => { if (my === live && !document.hidden && conn && !conn.open && up) { up = false; on.lost(false); again() } });
    return d => { if (conn && conn.open) conn.send(d) };
  }
  function close() { live++; if (peer) { peer.destroy(); peer = null } }
  addEventListener('pagehide', () => peer && peer.destroy()); // 閉じたことを相手にすぐ伝える
  return { ok, room, host, join, close };
})();
