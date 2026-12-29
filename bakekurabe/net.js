// オンライン対戦の通信(PeerJS)。部屋を作った人の端末が親になり、親だけが全員の目を知っている。
const Net = (() => {
  const PRE = 'bakekurabe-1-', ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let peer = null, gen = 0, timers = [];
  const lib = () => window.Peer ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'lib/peerjs.min.js'; s.onload = ok; s.onerror = () => no(Error('lib')); document.head.append(s) });
  const every = (f, ms) => timers.push(setInterval(f, ms));
  function close() { gen++; timers.forEach(clearInterval); timers = []; try { peer?.destroy() } catch { } peer = null }
  const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), x => ABC[x % ABC.length]).join('');
  const send = (c, m) => { try { if (c?.open) c.send(m) } catch { } };

  // h: open(code) / msg(conn, m) / gone(conn) / fail(why)
  async function host(code, h) {
    close(); const g = gen; try { await lib() } catch { return h.fail('通信の準備ができなかったよ') } if (g !== gen) return;
    const again = !!code; let tries = 0; const conns = new Set();
    const open = () => {
      const id = code || newCode(), p = peer = new Peer(PRE + id); let ok = false;
      p.on('open', () => { if (!ok) { ok = true; code = id; h.open(id) } });
      p.on('connection', c => {
        c.seen = Date.now(); conns.add(c);
        c.on('data', m => { c.seen = Date.now(); if (m && typeof m === 'object') m.t === 'ping' ? send(c, { t: 'pong' }) : h.msg(c, m) });
        c.on('close', () => { if (conns.delete(c)) h.gone(c) });
      });
      p.on('disconnected', () => setTimeout(() => { if (g === gen && peer === p && !p.destroyed) p.reconnect() }, 1500));
      p.on('error', e => {
        if (g !== gen || peer !== p) return;
        if (e.type === 'unavailable-id' && !ok) { p.destroy(); if (++tries > 20) return h.fail('部屋を作れなかったよ'); setTimeout(() => g === gen && open(), again ? 4000 : 100) }
        else if (!ok) { p.destroy(); if (++tries > 3) return h.fail('サーバーにつながらないよ'); setTimeout(() => g === gen && open(), 2000) }
      });
    };
    open();
    every(() => { for (const c of [...conns]) if (Date.now() - c.seen > 14000) { conns.delete(c); h.gone(c); try { c.close() } catch { } } }, 3000);
  }
  // h: up(send) / msg(m) / down() / fail(why)。切れたら自動でつなぎ直す
  async function join(code, h) {
    close(); const g = gen; try { await lib() } catch { return h.fail('通信の準備ができなかったよ') } if (g !== gen) return;
    let c = null, seen = 0, ever = false, tries = 0, wait = 0;
    const lost = () => { if (g !== gen || wait) return; if (c) { c = null; if (ever) h.down() } if (++tries > (ever ? 60 : 4)) return h.fail(ever ? '部屋とのつながりが切れたよ' : 'その部屋は見つからないよ'); wait = setTimeout(() => { wait = 0; if (g === gen) dial() }, Math.min(1000 * tries, 5000)) };
    const dial = () => {
      try { peer?.destroy() } catch { } const p = peer = new Peer(); seen = Date.now();
      p.on('open', () => {
        const k = c = p.connect(PRE + code, { reliable: true });
        k.on('open', () => { if (c !== k) return; ever = true; tries = 0; seen = Date.now(); h.up(m => send(k, m)) });
        k.on('data', m => { if (c === k) { seen = Date.now(); if (m && typeof m === 'object' && m.t !== 'pong') h.msg(m) } });
        k.on('close', () => c === k && lost());
      });
      p.on('error', () => { if (peer === p && !(c && c.open)) { c = c || {}; lost() } });
    };
    dial();
    every(() => { if (c?.open) send(c, { t: 'ping' }); if (!wait && Date.now() - seen > 14000) { c = c || {}; lost() } }, 3500);
    document.addEventListener('visibilitychange', () => { if (g === gen && !document.hidden && c?.open) send(c, { t: 'ping' }) });
  }
  return { host, join, close, send };
})();
