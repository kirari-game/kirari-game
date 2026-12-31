// 絵。ブロックは1ぴきずつ生きている「カドっこ」。1マス=1の大きさでキャンバスに描く。
const Art = (() => {
  const INK = '#2b1a3d', CH = [
    { n: 'ツノすけ', c: '#ff5a5f', d: '#cf2f47', l: '#ffa39c' }, { n: 'ポヨン', c: '#2f9bff', d: '#1668cc', l: '#9ad3ff' },
    { n: 'ミミまる', c: '#ffc629', d: '#e08a00', l: '#fff0a6' }, { n: 'ヒトメ', c: '#a566f2', d: '#7335c4', l: '#dcbcff' }];
  const DEAD = { c: '#b9b3c4', d: '#8d869c', l: '#dedae6' }, cache = new Map(), has = (c, x, y) => c.some(q => q[0] === x && q[1] === y);
  function path(c, i, r) { // となりのマスとつながった、角の丸い形
    const key = c.join(';') + i + '/' + r; if (cache.has(key)) return cache.get(key); if (cache.size > 900) cache.clear(); const p = new Path2D(), w = 1 - i * 2;
    for (const [x, y] of c) { p.roundRect(x + i, y + i, w, w, r); const a = has(c, x + 1, y), b = has(c, x, y + 1); if (a) p.rect(x + .5, y + i, 1, w); if (b) p.rect(x + i, y + .5, w, 1); if (a && b && has(c, x + 1, y + 1)) p.rect(x + .5, y + .5, 1, 1) }
    cache.set(key, p); return p;
  }
  // 顔の場所: まん中に近いマス。横に2マスつながっていれば、その間に大きく
  function spot(c) {
    const n = c.length, mx = c.reduce((a, q) => a + q[0], 0) / n, my = c.reduce((a, q) => a + q[1], 0) / n; let b = null;
    for (const [x, y] of c) { const two = has(c, x + 1, y), X = x + (two ? 1 : .5), Y = y + .5, v = Math.hypot(X - .5 - mx, Y - .5 - my) - (two ? .55 : 0); if (!b || v < b.v) b = { v, x: X, y: Y, s: two ? 1.28 : 1, up: !has(c, x, y - 1) && (!two || !has(c, x + 1, y - 1)) } } return b;
  }
  function body(g, c, k, o = {}) {
    const q = o.dead ? DEAD : CH[k]; g.fillStyle = INK; g.fill(path(c, .01, .3)); g.save(); g.clip(path(c, .075, .25)); g.fillStyle = q.d; g.fill(path(c, .07, .25)); g.translate(0, -.12); g.fillStyle = q.c; g.fill(path(c, .06, .27)); g.translate(0, .12);
    g.fillStyle = q.l; for (const [x, y] of c) if (!has(c, x, y - 1)) { g.beginPath(); g.roundRect(x + .2, y + .13, has(c, x + 1, y) && !has(c, x + 1, y - 1) ? .8 : .34, .1, .05); g.fill() } g.restore();
  }
  // 顔。m: n ふつう / g うれしい / o びっくり / z 目をとじる / x こまる
  function face(g, c, k, m = 'n', o = {}) {
    const f = spot(c), q = o.dead ? DEAD : CH[k]; g.save(); g.translate(f.x, f.y + .04); g.scale(f.s, f.s); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = .055; const top = f.up ? -.44 : -.3, one = k === 3;
    const shape = (fill, d) => { g.beginPath(); d(); g.fillStyle = fill; g.fill(); g.stroke() };
    if (k === 0) for (const s of [-1, 1]) shape('#fff3d6', () => { g.moveTo(s * .3, top + .1); g.lineTo(s * .27, top - .15); g.lineTo(s * .1, top + .07); g.closePath() });
    if (k === 1) { g.beginPath(); g.moveTo(0, top + .08); g.quadraticCurveTo(.02, top - .06, .08, top - .1); g.stroke(); shape('#fff27a', () => g.arc(.1, top - .13, .075, 0, 7)) }
    if (k === 2) for (const s of [-1, 1]) { shape(q.c, () => g.ellipse(s * .25, top - .01, .1, .14, s * .4, 0, 7)); g.fillStyle = '#ff9d7a'; g.beginPath(); g.ellipse(s * .25, top, .045, .075, s * .4, 0, 7); g.fill() }
    const eye = (x, r) => {
      if (m === 'z' || m === 'g') { g.beginPath(); m === 'g' ? g.arc(x, .03, r * .75, Math.PI * 1.1, Math.PI * 1.9) : g.arc(x, -.03, r * .75, .35, Math.PI - .35); g.lineWidth = .06; g.stroke(); return }
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, -.03, r, r * 1.12, 0, 0, 7); g.fill(); g.lineWidth = .035; g.stroke(); const [lx, ly] = o.look || [0, 0]; g.fillStyle = INK; g.beginPath(); g.arc(x + lx * r * .35, -.02 + ly * r * .35, r * (m === 'o' ? .38 : .6), 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + lx * r * .35 - r * .2, -.02 + ly * r * .35 - r * .25, r * .2, 0, 7); g.fill();
    };
    one ? eye(0, .2) : (eye(-.17, .125), eye(.17, .125)); g.lineWidth = .05; const my = one ? .27 : .18;
    g.beginPath(); if (m === 'g' || m === 'n' && !o.dead) { g.arc(0, my - .06, m === 'g' ? .11 : .075, .15, Math.PI - .15); if (m === 'g') { g.closePath(); g.fillStyle = '#7a1533'; g.fill() } } else if (m === 'o') { g.ellipse(0, my + .02, .055, .07, 0, 0, 7); g.fillStyle = '#7a1533'; g.fill() } else g.arc(0, my + .09, .08, Math.PI + .3, -.3); g.stroke();
    if (!one && !o.dead) { g.fillStyle = '#ff7a8a88'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * .31, .12, .06, .04, 0, 0, 7); g.fill() } } g.restore();
  }
  const piece = (g, c, k, m, o) => { body(g, c, k, o); face(g, c, k, m, o) };
  // かどで手をつなぐ。(x,y) = かどの点、s = ななめの向き
  function hand(g, x, y, s, k, t = 1) {
    const q = CH[k], a = .23 * t; g.save(); g.translate(x, y); g.rotate(s * Math.PI / 4); g.lineCap = 'round'; const l = (w, c, e) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-e, 0); g.lineTo(e, 0); g.stroke() }; l(.33, INK, a); l(.21, q.c, a);
    g.fillStyle = q.l; g.strokeStyle = INK; g.lineWidth = .045; for (const e of [-1, 1]) { g.beginPath(); g.arc(e * .07, 0, .125, 0, 7); g.fill(); g.stroke() } g.restore();
  }
  // 同じ色どうしが、かどだけでつながっている点
  function links(cells, all, w) { const S = new Set(all), out = []; for (const i of cells) { const x = i % w, y = Math.floor(i / w); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= w || Y >= w || !S.has(Y * w + X) || S.has(y * w + X) || S.has(Y * w + x)) continue; const p = [x + (a > 0 ? 1 : 0), y + (b > 0 ? 1 : 0), a * b]; if (!out.some(q => q[0] === p[0] && q[1] === p[1])) out.push(p) } } return out }
  function star(g, x, y, s = 1, r = 0) { g.save(); g.translate(x, y); g.rotate(r); g.scale(s, s); g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, d = i % 2 ? .19 : .38; g.lineTo(Math.cos(a) * d, Math.sin(a) * d) } g.closePath(); g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = .15; g.stroke(); g.fillStyle = '#ffd62e'; g.fill(); g.strokeStyle = '#ffd62e'; g.lineWidth = .04; g.stroke(); g.fillStyle = '#fff6b8'; g.beginPath(); g.arc(-.07, -.1, .07, 0, 7); g.fill(); g.restore() }
  const tile = (g, x, y) => { g.fillStyle = (x + y) % 2 ? '#cdeaa6' : '#daf2b6'; g.fillRect(x, y, 1, 1) };
  function setup(cv, w, h, u) { const d = Math.min(3, window.devicePixelRatio || 1); cv.width = Math.round(w * u * d); cv.height = Math.round(h * u * d); cv.style.width = w * u + 'px'; cv.style.height = h * u + 'px'; const g = cv.getContext('2d'); g.setTransform(u * d, 0, 0, u * d, 0, 0); return g }
  // 説明用の小さな盤
  function scene(cv, w, h, u, list, x = {}) {
    const g = setup(cv, w, h, u); g.save(); g.beginPath(); g.roundRect(0, 0, w, h, .35); g.clip(); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) tile(g, i, j); g.restore(); (x.stars || []).forEach(s => star(g, s[0] + .5, s[1] + .5)); list.forEach(p => body(g, p.c, p.k, p)); const N = w;
    if (!x.nolink) for (const k of [0, 1, 2, 3]) { const a = list.filter(p => p.k === k).flatMap(p => p.c.map(q => q[1] * N + q[0])); links(a, a, N).forEach(l => hand(g, ...l, k)) } list.forEach(p => face(g, p.c, p.k, p.m || 'n', p)); (x.bad || []).forEach(b => { g.strokeStyle = '#fff'; g.lineWidth = .3; g.lineCap = 'round'; for (const c of ['#fff', '#e01f3d']) { g.strokeStyle = c; g.lineWidth = c === '#fff' ? .34 : .19; g.beginPath(); g.moveTo(b[0] - .28, b[1] - .28); g.lineTo(b[0] + .28, b[1] + .28); g.moveTo(b[0] + .28, b[1] - .28); g.lineTo(b[0] - .28, b[1] + .28); g.stroke() } }); return g;
  }
  function portrait(cv, k, u, m) { const g = setup(cv, 1.3, 1.45, u); g.translate(.15, .36); piece(g, [[0, 0]], k, m) }
  return { CH, INK, body, face, piece, hand, links, star, tile, setup, scene, portrait, path, spot };
})();
