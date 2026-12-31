// 立体サイコロ (全ゲーム共通)。
// 本当に物理計算でころがす: 角が床に当たるとそこを支点に回り、はね、ほかのサイコロや見えない壁にぶつかって止まる。
// 出る目はゲームが先に決める。ころがりを先に全部計算し、最後に上を向いた面へその目を割り当てるので、出目の確率には影響しない。
//
//   Dice3D.throw({ dice: [{ v: 3, to: 要素 }...], area: 要素か{x,y,w,h}, style: 'white', size: 60, speed: 1 }) → 止まって置き場に収まったら終わるPromise
//     v=出目(1〜6)  faces=[2,4,6]のように出る目が決まっているサイコロの面  to=止まったあと滑りこむ置き場 (なければその場に残り、hold ミリ秒後に消える)
//   Dice3D.still(v, style) → 止まったサイコロの絵 <canvas>。置き場に入れておくと、ころがった絵とぴったり入れかわる
//   Dice3D.style(名前, { body, ink, pip, one, draw(ctx, 面1〜6) }) → 見た目を足す。draw は (-50,-50)〜(50,50) に面の絵をかく。lab(目) → 目が特別なサイコロの、置き場での6面の並び (省略可)
const Dice3D = (() => {
  const R = .13, H = .5, IN = H - R, SLOT = .24, AIR = .56; // 角の丸み / 置き場の見下ろし角 / ころがっている間の見下ろし角
  const styles = {
    white: { body: [255, 252, 244], ink: '#231a33', pip: '#2a2140', one: '#e0332f' }
  };
  const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
  // 面: 法線n と、面の絵の右u・下v。向かいあう面は (0,1)(2,3)(4,5)
  const FACES = [
    { n: [0, 0, 1], u: [1, 0, 0], v: [0, -1, 0] }, { n: [0, 0, -1], u: [1, 0, 0], v: [0, 1, 0] },
    { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, -1] }, { n: [0, 1, 0], u: [-1, 0, 0], v: [0, 0, -1] },
    { n: [1, 0, 0], u: [0, 1, 0], v: [0, 0, -1] }, { n: [-1, 0, 0], u: [0, -1, 0], v: [0, 0, -1] }
  ];
  const COR = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) COR.push([x * IN, y * IN, z * IN]);
  const rot = (q, a) => { const [w, x, y, z] = q, tx = 2 * (y * a[2] - z * a[1]), ty = 2 * (z * a[0] - x * a[2]), tz = 2 * (x * a[1] - y * a[0]); return [a[0] + w * tx + y * tz - z * ty, a[1] + w * ty + z * tx - x * tz, a[2] + w * tz + x * ty - y * tx] };
  const mul = (a, b) => [a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2], a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]];
  const norm = q => { const l = Math.hypot(...q) || 1; return q.map(v => v / l) };
  const axis = (x, y, z, a) => { const s = Math.sin(a / 2); return [Math.cos(a / 2), x * s, y * s, z * s] };
  const mix = (a, b, t) => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1; return norm(a.map((v, i) => v * (1 - t) + b[i] * s * t)) };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const rnd = (a, b) => a + Math.random() * (b - a);

  // ---- 絵 ----
  const shade = (c, k) => `rgb(${c.map(v => Math.round(Math.max(0, Math.min(255, k <= 1 ? v * k + (1 - k) * 34 * (k < .9) : v + (255 - v) * (k - 1))))).join()})`;
  function hull(P) {
    const p = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), o = [], half = q => { const h = []; for (const c of q) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (c[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (c[0] - h.at(-2)[0]) <= 0) h.pop(); h.push(c) } h.pop(); return h };
    return o.concat(half(p), half(p.reverse()));
  }
  const LIGHT = (l => l.map(v => v / Math.hypot(...l)))([-.42, .34, .86]);
  // c=2D文脈 (px,py)=中心の画面位置 s=1辺のpx q=向き tilt=見下ろし角 lab=面の番号→目
  function cube(c, px, py, s, q, tilt, lab, st) {
    const ct = Math.cos(tilt), sn = Math.sin(tilt), pr = a => [px + a[0] * s, py - (a[1] * ct + a[2] * sn) * s], view = [0, -sn, ct];
    const h = hull(COR.map(a => pr(rot(q, a)))), path = () => { c.beginPath(); h.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath() };
    c.lineJoin = 'round'; path(); c.strokeStyle = st.ink; c.lineWidth = 2 * R * s + Math.max(3, s * .1); c.stroke();
    path(); c.strokeStyle = c.fillStyle = shade(st.body, .8); c.lineWidth = 2 * R * s; c.stroke(); c.fill();
    FACES.forEach((f, i) => {
      const n = rot(q, f.n), z = dot(n, view); if (z <= .015) return;
      const u = rot(q, f.u), v = rot(q, f.v), o = pr([n[0] * H, n[1] * H, n[2] * H]), k = Math.max(0, dot(n, LIGHT));
      c.save(); c.transform(u[0] * s / 100, -(u[1] * ct + u[2] * sn) * s / 100, v[0] * s / 100, -(v[1] * ct + v[2] * sn) * s / 100, o[0], o[1]);
      // 角の丸みにあたる帯 → 面 の順に重ねて、丸く光って見せる
      rr(c, 46, 15); c.fillStyle = shade(st.body, .74 + k * .3); c.fill();
      rr(c, 40, 13); c.fillStyle = shade(st.body, .68 + k * .4); c.fill();
      if (st.draw) { c.save(); if (k < .5) c.globalAlpha = .88; st.draw(c, lab[i]); c.restore() } else pips(c, lab[i], st);
      c.restore();
    });
  }
  function rr(c, a, r) { c.beginPath(); c.moveTo(-a + r, -a); c.arcTo(a, -a, a, a, r); c.arcTo(a, a, -a, a, r); c.arcTo(-a, a, -a, -a, r); c.arcTo(-a, -a, a, -a, r); c.closePath() }
  function pips(c, n, st) {
    const g = n === 1 ? 15.5 : 9.6; for (const [x, y] of PIPS[n]) {
      c.beginPath(); c.arc(x * 23, y * 23, g, 0, 7); c.fillStyle = n === 1 ? st.one : st.pip; c.fill();
      c.beginPath(); c.arc(x * 23, y * 23, g - 1.6, .35, 1.9); c.strokeStyle = 'rgba(255,255,255,.34)'; c.lineWidth = 2.4; c.stroke();
    }
  }
  function shadow(c, x, y, s, q, z, tilt, a = 1) { // 高いほど遠く、うすく、大きく
    const k = Math.max(0, 1 - z * .2), e = q ? Math.atan2(rot(q, [1, 0, 0])[1], rot(q, [1, 0, 0])[0]) : 0, w = s * (.56 + z * .07);
    c.save(); c.translate(x + (z * .3 + .07) * s, y + (z * .1 + .05) * s); c.scale(1, Math.cos(tilt)); c.rotate(-e); c.fillStyle = `rgba(20,8,30,${.17 * k * a})`;
    for (const m of [1.16, 1.02, .9]) { rr(c, w * m, w * .34 * m); c.fill() } c.restore();
  }
  const HOLD = [1, 0, 0, 0], NAT = v => { const l = [v, 7 - v], r = [1, 2, 3].filter(n => n !== v && n !== 7 - v); return [l[0], l[1], r[0], 7 - r[0], r[1], 7 - r[1]] };
  // 置き場の中での大きさ: 箱の幅の .8 が1辺。影や縁がはみ出すぶん、絵は箱より3割大きい
  const FIT = .8, PAD = .15;
  function slotDraw(c, x, y, w, v, st) { const s = w * FIT, b = y + w * .5 - s * .17; shadow(c, x, b - s * .36, s, null, 0, SLOT); cube(c, x, b - s * .36 - s * .5 * Math.sin(SLOT), s, HOLD, SLOT, st.lab ? st.lab(v) : lab4(v), st) }
  const lab4 = v => NAT(v);
  function paint(cv, v, st) { const c = cv.getContext('2d'), w = cv.width; c.clearRect(0, 0, w, w); const b = w / (1 + 2 * PAD); slotDraw(c, w / 2, w / 2, b, v, st) }
  function still(v, name = 'white', cls = '') {
    const cv = document.createElement('canvas'), st = styles[name]; cv.width = cv.height = 176; cv.className = 'd3 ' + cls; cv.setAttribute('aria-hidden', 'true'); if (v) paint(cv, v, st);
    if (v && st.wait) st.wait.then(() => paint(cv, v, st)); return cv;
  }
  const memo = {}; // 文字列でHTMLを組むゲーム用
  function img(v, name = 'white', cls = '') {
    const k = v + name, st = styles[name]; if (!memo[k] && (!st.wait || st.ok)) memo[k] = still(v, name).toDataURL();
    return `<img class="d3 ${cls}" alt="" draggable="false" src="${memo[k] || still(v, name).toDataURL()}">`;
  }

  // ---- 物理 (1辺=1, 質量=1, 慣性モーメント=1/6) ----
  function simulate(n, W, D, from) {
    const B = [], hits = [], fr = [], dt = 1 / 240, G = 46, sx = from === 'top' ? -1 : 1;
    for (let i = 0; i < n; i++) {
      const sp = (i - (n - 1) / 2), a = [rnd(-1, 1), rnd(-1, 1), rnd(-.5, .5)], l = Math.hypot(...a) || 1, w = rnd(15, 23);
      B.push({ p: [Math.max(-W / 2 + .7, Math.min(W / 2 - .7, sp * Math.min(1.25, (W - 1.4) / n) + rnd(-.1, .1))), -sx * (D / 2 - .8) + rnd(-.15, .15), 1.7 + (i % 2) * .9 + rnd(0, .4)], v: [rnd(-2.2, 2.2) - sp * .5, sx * rnd(.6, 1) * Math.min(7.5, D * 1.4), rnd(1, 5)], q: norm([rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)]), w: [-sx * w * .8 + a[0] / l * w * .5, a[1] / l * w * .7, a[2] / l * w * .5], still: 0 });
    }
    const PL = [[[0, 0, 1], 0], [[1, 0, 0], -W / 2], [[-1, 0, 0], -W / 2], [[0, 1, 0], -D / 2], [[0, -1, 0], -D / 2]];
    let calm = 0, t = 0;
    for (let f = 0; f < 900; f++, t += dt) {
      for (const b of B) {
        b.v[2] -= G * dt; for (let k = 0; k < 3; k++) b.p[k] += b.v[k] * dt; const w = b.w, a = Math.hypot(...w) * dt; if (a > 1e-7) { const l = a / dt; b.q = norm(mul(axis(w[0] / l, w[1] / l, w[2] / l, a), b.q)) }
      }
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { // サイコロどうし
        const a = B[i], b = B[j], d = [b.p[0] - a.p[0], b.p[1] - a.p[1], (b.p[2] - a.p[2]) * .8], l = Math.hypot(...d) || 1e-6; if (l > 1.2) continue; const m = d.map(v => v / l), pen = 1.2 - l, vr = dot(m, [b.v[0] - a.v[0], b.v[1] - a.v[1], b.v[2] - a.v[2]]);
        for (let k = 0; k < 3; k++) { const c = m[k] * pen * .12 * (k === 2 ? .3 : 1); a.p[k] -= c; b.p[k] += c }
        if (vr < 0) { const J = -vr * .68; for (let k = 0; k < 3; k++) { a.v[k] -= m[k] * J; b.v[k] += m[k] * J } const s = cross(m, [0, 0, 1]); for (let k = 0; k < 3; k++) { a.w[k] += s[k] * J * .5; b.w[k] += s[k] * J * .5 } if (-vr > 1.5) hits.push({ t, v: Math.min(1, -vr / 9), d: 1 }) }
      }
      for (const b of B) {
        const rs = COR.map(a => rot(b.q, a));
        for (const [m, off] of PL) {
          let deep = 0, big = 0; const con = [];
          for (const r of rs) { const dist = b.p[0] * m[0] + b.p[1] * m[1] + b.p[2] * m[2] + dot(r, m) - R - off; if (dist < 0) { con.push([r[0] - m[0] * R, r[1] - m[1] * R, r[2] - m[2] * R]); deep = Math.min(deep, dist) } }
          if (!con.length) continue;
          const v0 = dot(b.v, m), e = v0 < -2.2 ? .36 : 0;
          for (let it = 0; it < 5; it++) for (const r of con) {
            const c = cross(b.w, r), vr = [b.v[0] + c[0], b.v[1] + c[1], b.v[2] + c[2]], vn = dot(vr, m); if (vn >= 0) continue;
            const x = cross(r, m), jn = -(1 + (it ? 0 : e)) * vn / (1 + 6 * dot(x, x)); big = Math.max(big, -vn);
            const tv = [vr[0] - m[0] * vn, vr[1] - m[1] * vn, vr[2] - m[2] * vn], tl = Math.hypot(...tv); let J = [m[0] * jn, m[1] * jn, m[2] * jn];
            if (tl > 1e-5) { const u = tv.map(v => v / tl), y = cross(r, u), jt = Math.min((off ? .15 : .5) * jn, tl / (1 + 6 * dot(y, y))); J = [J[0] - u[0] * jt, J[1] - u[1] * jt, J[2] - u[2] * jt] }
            const T = cross(r, J); for (let k = 0; k < 3; k++) { b.v[k] += J[k]; b.w[k] += 6 * T[k] }
          }
          for (let k = 0; k < 3; k++) b.p[k] -= m[k] * deep * .5;
          if (!off) { for (let k = 0; k < 3; k++) b.w[k] *= .9965; b.v[0] *= .997; b.v[1] *= .997 }
          if (big > 2.4) hits.push({ t, v: Math.min(1, big / 13), x: b.p[0], y: b.p[1], f: !off });
        }
      }
      if (f % 4 === 0) fr.push(B.map(b => ({ p: b.p.slice(), q: b.q.slice() })));
      calm = B.every(b => Math.hypot(...b.v) < .35 && Math.hypot(...b.w) < .5) ? calm + 1 : 0; if (calm > 14) break;
    }
    // 上を向いた面と、平らに直した最後の向き
    let bad = calm > 14 ? 0 : 5; const end = B.map(b => {
      let up = 0, z = -2; FACES.forEach((F, i) => { const k = rot(b.q, F.n)[2]; if (k > z) { z = k; up = i } }); if (z < .985 || b.p[2] > .6) bad += 3;
      const n = rot(b.q, FACES[up].n), x = cross(n, [0, 0, 1]), l = Math.hypot(...x); return { up, p: [b.p[0], b.p[1], .5], q: l > 1e-6 ? norm(mul(axis(x[0] / l, x[1] / l, x[2] / l, Math.asin(Math.min(1, l))), b.q)) : b.q };
    });
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (Math.hypot(end[i].p[0] - end[j].p[0], end[i].p[1] - end[j].p[1]) < 1.08) bad += 1;
    return { fr, end, hits, time: fr.length / 60, bad };
  }
  // 上の面 up に目 v が来るように番号を配る。向かいの和は7のまま
  function label(up, v) { const l = Array(6), o = up ^ 1, r = [1, 2, 3].filter(n => n !== v && n !== 7 - v).map(n => Math.random() < .5 ? n : 7 - n), rest = [0, 2, 4].filter(p => p !== (up & ~1)); l[up] = v; l[o] = 7 - v; rest.forEach((p, i) => { l[p] = r[i]; l[p + 1] = 7 - r[i] }); return l }
  // 目が決まっているサイコロ (2・4・6だけ、など) 用。faces の中の目だけを面に配る
  function labelOf(up, v, F) { const l = Array(6); let k = F.indexOf(v); for (let i = 0; i < 6; i++) l[i] = i === up ? v : F[++k % F.length]; return l }
  // 止まった向き q を、目 v が正面を向く置き場の向きへ。上の面の絵が正立する向きを返す
  function upright(q, up) { const u = rot(q, FACES[up].u); return norm(mul(axis(0, 0, 1, -Math.atan2(u[1], u[0])), q)) }

  let cv = null, cx = null, live = new Set(), raf = 0;
  const css = document.createElement('style'); css.textContent = '.d3{display:block;position:absolute;left:-15%;top:-15%;width:130%;height:130%;max-width:none;pointer-events:none}.d3.inl{position:relative;display:inline-block;left:auto;top:auto;width:1.7em;height:1.7em;margin:-.35em -.2em;vertical-align:-.42em}#dice3d{position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:60}'; document.head.append(css);
  function canvas() {
    if (!cv) { cv = document.createElement('canvas'); cv.id = 'dice3d'; cv.setAttribute('aria-hidden', 'true'); cx = cv.getContext('2d') }
    if (!cv.isConnected) document.body.append(cv); const k = Math.min(2.5, devicePixelRatio || 1), w = Math.round(innerWidth * k), h = Math.round(innerHeight * k); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h } return k;
  }
  function frame(now) { raf = 0; const k = canvas(); cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height); cx.setTransform(k, 0, 0, k, 0, 0); for (const r of [...live]) r.draw(now); if (!live.size) cx.clearRect(0, 0, cv.width, cv.height); else raf = requestAnimationFrame(frame) }
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame) };
  const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
  const box = a => { if (a && a.getBoundingClientRect) { const r = a.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height } } return a || { x: 0, y: innerHeight * .2, w: innerWidth, h: innerHeight * .4 } };

  function toss(o) {
    const st = styles[o.style || 'white'], n = o.dice.length, A = box(o.area), sp = o.speed || 1; if (!n) return Promise.resolve();
    const calmMode = matchMedia('(prefers-reduced-motion:reduce)').matches, size = Math.min(o.size || 60, A.w / 3.2, A.h / 2.6, Math.sqrt(A.w * A.h / (n * 2.6))), ct = Math.cos(AIR), sn = Math.sin(AIR);
    const W = A.w / size, D = Math.max(2.2, (A.h - size * .7) / size / ct); let S = null;
    for (let k = 0; k < 9; k++) { const s = simulate(n, W, D, o.from); if (!S || s.bad * 9 + s.time < S.bad * 9 + S.time) S = s; if (k > 2 && !S.bad) break }
    const L = S.end.map((e, i) => o.dice[i].faces ? labelOf(e.up, o.dice[i].v, o.dice[i].faces) : label(e.up, o.dice[i].v)), home = S.end.map(e => upright(e.q, e.up)), done = Array(n).fill(false), mid = [A.x + A.w / 2, A.y + A.h / 2 + size * .3], puffs = []; let h = 0;
    const T = S.time * 1000, GLIDE = 430, REST = o.rest ?? 260;
    return new Promise(res => {
      let t0 = 0, over = false; const fin = () => { if (over) return; over = true; res(); clearTimeout(guard) }, guard = setTimeout(() => { live.delete(run); kick(); fin() }, (T + REST + GLIDE + 1500) / sp + 1200); // 画面が隠れて止まってもゲームは先へ進む
      const run = {
        stop() { live.delete(run); fin() },
        draw(now) {
          if (!t0) t0 = now; let t = (now - t0) * sp; if (calmMode) t += T;
          while (h < S.hits.length && S.hits[h].t * 1000 <= t) { const x = S.hits[h++]; if (!calmMode) { if (o.onhit) o.onhit(x.v); else if (window.Bgm) Bgm.clack(x.v); if (x.f && x.v > .3 && puffs.length < 24) puffs.push({ x: x.x, y: x.y, t: now, v: x.v }) } }
          const f = t / 1000 * 60, i0 = Math.min(S.fr.length - 1, Math.floor(f)), i1 = Math.min(S.fr.length - 1, i0 + 1), fk = Math.min(1, f - i0), flat = ease((t - T + 130) / 130), items = [];
          for (const p of puffs) { const k = (now - p.t) * sp / 330; if (k >= 1) continue; const x = mid[0] + p.x * size, y = mid[1] - p.y * ct * size + size * .1; cx.strokeStyle = `rgba(255,255,255,${.6 * (1 - k)})`; cx.lineWidth = size * .05 * (1 - k) + .5; for (let a = 0; a < 6; a++) { const g = a * 1.047 + p.x, r0 = size * (.55 + k * .35 * p.v), r1 = r0 + size * .16 * (1 - k); cx.beginPath(); cx.moveTo(x + Math.cos(g) * r0, y + Math.sin(g) * r0 * ct); cx.lineTo(x + Math.cos(g) * r1, y + Math.sin(g) * r1 * ct); cx.stroke() } }
          S.end.forEach((e, i) => {
            const a = S.fr[i0][i], b = S.fr[i1][i]; let p = a.p.map((v, k) => v + (b.p[k] - v) * fk), q = mix(a.q, b.q, fk); if (flat) { p = p.map((v, k) => v + (e.p[k] - v) * flat); q = mix(q, e.q, flat) }
            let g = o.dice[i].to ? ease((t - T - REST - i * 45) / GLIDE) : ease((t - T - 40) / 300), s = size, tilt = AIR, x = mid[0] + p[0] * s, y = mid[1] - p[1] * ct * s, z = p[2] - .5, up = 0, al = 1;
            if (!o.dice[i].to) { q = mix(q, home[i], g); g = 0; al = 1 - ease((t - T - (o.hold ?? 700)) / 180) }
            if (g > 0) { // 置き場へ
              if (g >= 1 && !done[i]) { done[i] = true; o.onland && o.onland(i) } const r = box(o.dice[i].to), s2 = r.w * FIT, by = r.y + r.h / 2 + r.w / 2 - s2 * .17 - s2 * .36, bx = r.x + r.w / 2; q = mix(q, home[i], g); tilt = AIR + (SLOT - AIR) * g; s = size + (s2 - size) * g; x += (bx - x) * g; y += (by - y) * g; up = Math.sin(Math.PI * g) * .5; z += up;
            }
            items.push({ x, y, s, q, z, tilt, i, g, al });
          });
          const all = o.dice.some(d => d.to) ? done.every(Boolean) : t > T + (o.hold ?? 700) + 200;
          items.sort((a, b) => a.y - b.y); for (const d of items) if (d.g < 1) { cx.globalAlpha = d.al; shadow(cx, d.x, d.y, d.s, d.q, d.z, d.tilt) } for (const d of items) { cx.globalAlpha = d.al; if (d.al > .01) if (d.g < 1) cube(cx, d.x, d.y - d.z * Math.sin(d.tilt) * d.s - d.s * .5 * Math.sin(d.tilt), d.s, d.q, d.tilt, L[d.i], st); else { const r = box(o.dice[d.i].to); slotDraw(cx, r.x + r.w / 2, r.y + r.h / 2, r.w, o.dice[d.i].v, st) } } cx.globalAlpha = 1;
          if (!over && (o.dice.some(d => d.to) ? all : t > T + Math.min(420, o.hold ?? 700))) fin(); // 出目が見えたらゲームは先へ
          if (all) live.delete(run);
        }
      }; live.add(run); kick();
    });
  }
  return {
    throw: toss, still, img, R, simulate, stop() { for (const r of [...live]) r.stop(); kick() },
    style(name, d) { const st = styles[name] = { ...styles.white, ...d }; if (st.wait) st.wait = st.wait.then(() => { st.ok = true }, () => { }); return st }, styles
  };
})();
