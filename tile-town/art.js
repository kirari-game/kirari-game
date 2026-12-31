// 絵。すべてSVG。タイルは100×100。地面・道・ケーキの形はタイルといっしょに回り、家や塔やグミは、どの向きでもまっすぐ立つ。
const Art = (() => {
  const K = '#4a2412', sw = `stroke="${K}" stroke-width="1.800" stroke-linejoin="round" stroke-linecap="round"`, G = typeof Game !== 'undefined' ? Game : require('./game.js');
  const rot = ([x, y], r) => { for (let i = 0; i < r; i++) [x, y] = [100 - y, x]; return [x, y] };
  /* ---- 形 ---- */
  const bez = (p, n = 16) => Array.from({ length: n + 1 }, (_, i) => { let a = p; const t = i / n; while (a.length > 1) a = a.slice(1).map((q, j) => [a[j][0] + (q[0] - a[j][0]) * t, a[j][1] + (q[1] - a[j][1]) * t]); return a[0] });
  const say = p => `${p.length === 4 ? 'C' : p.length === 3 ? 'Q' : 'L'}${p.slice(1).map(q => q.join(' ')).join(' ')}`;
  // ケーキの町: 上を基準にした形。fill=ぬる形 / rim=クリームのふち / slots=家の場所 / at=グミの場所
  function cake(es) {
    const has = e => es.includes(e), n = es.length; let r, corner, rims, slots, at;
    if (n === 1) { r = es[0]; rims = [[[100, 0], [90, 46], [10, 46], [0, 0]]]; slots = [[31, 13], [69, 13]]; at = [50, 17] }
    else if (n === 2 && (es[0] + es[1]) % 2) { r = has((es[0] + 1) % 4) ? es[0] : es[1]; rims = [[[100, 100], [60, 40], [0, 0]]]; corner = [[100, 0]]; slots = [[40, 9], [89, 58], [85, 20]]; at = [62, 25] }
    else if (n === 2) { r = es[0] % 2 ? 0 : 1; rims = [[[0, 0], [22, 32], [78, 32], [100, 0]], [[100, 100], [78, 68], [22, 68], [0, 100]]]; slots = [[20, 45], [80, 45], [50, 40]]; at = [50, 56] }
    else if (n === 3) { r = ([0, 1, 2, 3].find(e => !has(e)) + 2) % 4; rims = [[[100, 100], [80, 64], [20, 64], [0, 100]]]; corner = [[0, 0], [100, 0]]; slots = [[18, 26], [82, 26], [50, 14], [86, 62]]; at = [50, 50] }
    else { r = 0; rims = []; corner = [[0, 0], [100, 0], [100, 100], [0, 100]]; slots = [[20, 24], [78, 24], [22, 76], [80, 76], [50, 26]]; at = [50, 55] }
    const R = p => rot(p, r), rr = rims.map(p => p.map(R)); let d, poly;
    if (n === 4) { d = 'M0 0H100V100H0Z'; poly = corner } else if (rr.length === 2) { d = `M${rr[0][0].join(' ')}${say(rr[0])}L${rr[1][0].join(' ')}${say(rr[1])}Z`; poly = [...bez(rr[0]), ...bez(rr[1])] } else { const c = (corner || []).map(R); d = `M${rr[0][0].join(' ')}${say(rr[0])}${c.map(q => 'L' + q.join(' ')).join('')}Z`; poly = [...bez(rr[0]), ...c] }
    return { d, poly, rim: rr.map(p => `M${p[0].join(' ')}${say(p)}`).join(''), pts: rr.flatMap(p => bez(p)), slots: slots.map(R), at: R(at) };
  }
  const MID = [[50, 0], [100, 50], [50, 100], [0, 50]];
  function river(es, t) {
    const a = MID[es[0]]; if (es.length === 2) { const b = MID[es[1]], p = Math.abs(es[0] - es[1]) === 2 ? [a, b] : [a, [50, 50], b]; return { d: `M${a.join(' ')}${say(p)}`, pts: bez(p), at: t.f.length === 2 && t.f[0].k === 'r' ? [a[0] * .58 + 21, a[1] * .58 + 21] : bez(p)[8] } }
    const k = t.f.some(f => f.k === 'c' && f.e.includes((es[0] + 2) % 4)) && !t.m ? t.f.some(f => f.e.length === 3) ? .5 : .28 : .5, b = [a[0] + (50 - a[0]) * k * 2, a[1] + (50 - a[1]) * k * 2]; return { d: `M${a.join(' ')}L${b.join(' ')}`, pts: bez([a, b]), at: [a[0] * .64 + 18, a[1] * .64 + 18], end: b };
  }
  const inside = ([x, y], P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c };
  const SH = G.TILE.map((t, k) => {
    const s = t.f.map(f => f.k === 'c' ? cake(f.e) : f.k === 'r' ? river(f.e, t) : { at: [50, 60], pts: bez([[34, 50], [66, 50]]) }), blk = s.flatMap(x => x.pts || []), wood = [];
    for (const c of [[16, 18], [84, 18], [84, 84], [16, 84], [50, 78], [50, 22], [22, 50], [78, 50], [50, 50]]) if (!s.some(x => x.poly && inside(c, x.poly)) && blk.every(p => Math.hypot(p[0] - c[0], p[1] - c[1]) > 21) && wood.every(w => Math.hypot(w[0] - c[0], w[1] - c[1]) > 40)) wood.push(c);
    return { s, wood: wood.slice(0, 3) };
  });

  /* ---- 立っているもの。どれも足もとが (0,0) ---- */
  const cup = (a, b) => `<path d="M-9 -9H9L6.500 0H-6.500Z" fill="${b}" ${sw}/><path d="M-4 -8.500L-3 -.5M0 -8.500V-.5M4 -8.500L3 -.5" stroke="${K}" stroke-width="1" opacity=".45"/><path d="M-11 -9Q-12.500 -15 -7 -15.500Q-6.500 -21 0 -22Q6.500 -21 7 -15.500Q12.500 -15 11 -9Z" fill="${a}" ${sw}/><path d="M-6 -14.500Q0 -11.500 7 -15.500" fill="none" stroke="#fff" stroke-width="1.800" stroke-linecap="round" opacity=".8"/><circle cy="-23" r="2.900" fill="#e8273f" ${sw}/>`;
  const O = {
    cupA: cup('#fff3f6', '#ff9a3d'), cupB: cup('#c9f0e2', '#c77bd8'),
    slice: `<path d="M-11 -2V-15L9 -19L12 -12V0H-9Z" fill="#fff" ${sw}/><path d="M-11 -11L12 -11.500V-7.500L-11 -6.500Z" fill="#ffd978"/><path d="M-11 -8.900L12 -9.400" stroke="#ef5472" stroke-width="2"/><path d="M-11 -2V-15L9 -19L12 -12V0H-9Z" fill="none" ${sw}/><path d="M-4 -17Q-5 -24 1 -24.500Q6 -23.500 4 -18Q0 -14 -4 -17Z" fill="#e8273f" ${sw}/><path d="M-2.500 -24Q1 -27 3.500 -23.500" fill="none" stroke="#3f9a3c" stroke-width="2.400" stroke-linecap="round"/>`,
    maca: ['#8fd6c0', '#ffb14a', '#b98be8'].map((c, i) => `<g transform="translate(${[0, .8, -.5][i]} ${-i * 8})"><path d="M-9 -3.500Q-9 0 0 0T9 -3.500Z" fill="${c}" ${sw}/><path d="M-8.500 -4H8.500" stroke="#fff6e0" stroke-width="3" stroke-linecap="round"/><path d="M-9 -4.500Q-8.500 -9 0 -9T9 -4.500Z" fill="${c}" ${sw}/></g>`).join('') + '<path d="M-4 -23.500Q-1 -25 2 -24.500" stroke="#fff" stroke-width="1.600" stroke-linecap="round" fill="none"/>',
    lolly: `<path d="M0 0V-13" stroke="#fff" stroke-width="3.400"/><path d="M-1.700 0V-12M1.700 0V-12" stroke="${K}" stroke-width="1"/><circle cy="-18" r="8" fill="#ff8a3c" ${sw}/><path d="M0 -18Q2 -21 4 -18T0 -13T-6 -18T0 -24" fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round"/>`,
    mint: `<path d="M-9 0Q-12 -7 -5 -8Q-6 -14 0 -16Q6 -14 5 -8Q12 -7 9 0Z" fill="#59b98c" ${sw}/><path d="M-5 -4Q0 -1 6 -5M-2 -10Q1 -8.500 3 -11" fill="none" stroke="#c4f0d8" stroke-width="1.800" stroke-linecap="round"/>`,
    kon: '<path d="M0 -11L2 -8L5.500 -8.500L4.500 -5L7 -2.500L3.500 -1.500L2.500 2L0 0L-2.500 2L-3.500 -1.500L-7 -2.500L-4.500 -5L-5.500 -8.500L-2 -8Z" fill="#ffe25a" stroke="#4a2412" stroke-width="1.500" stroke-linejoin="round"/><circle cx="-1.500" cy="-5.500" r="1.600" fill="#fff"/>',
    berry: `<circle cy="-11" r="14" fill="#fff" opacity=".65"/><path d="M-10 -15Q-12 -4 0 2Q12 -4 10 -15Q5 -21 0 -18Q-5 -21 -10 -15Z" fill="#e8273f" ${sw}/><path d="M-5 -11v1.500M0 -8v1.500M5 -11v1.500M-2.500 -4v1.300M3 -4v1.300" stroke="#ffe6a0" stroke-width="1.800" stroke-linecap="round"/><path d="M-9 -17Q-4 -15 0 -19Q4 -15 9 -17Q6 -22 0 -21Q-6 -22 -9 -17ZM0 -20V-24" fill="#4bab45" ${sw}/>`,
    tower: `<ellipse cy="1" rx="25" ry="8" fill="#4a241233"/><ellipse cy="-2" rx="22" ry="8" fill="#ffd3df" ${sw}/><path d="M-15 -31H15L7 0H-7Z" fill="#e7a34f" ${sw}/><path d="M-13 -24L9 -7M-10 -14L5 -2M13 -24L-9 -7M10 -14L-5 -2M-5 -31L12 -17M5 -31L-12 -17" stroke="#a8662a" stroke-width="1.400"/><path d="M-6 0V-8Q0 -15 6 -8V0Z" fill="${K}"/><path d="M-19 -31Q-22 -41 -13 -42Q-17 -52 -8 -53Q-9 -62 1 -69Q1 -63 7 -61Q12 -57 9 -52Q17 -50 13 -42Q22 -40 19 -31Q0 -25 -19 -31Z" fill="#fffaf0" ${sw}/><path d="M-13 -34Q0 -29 15 -36M-9 -45Q0 -40 10 -46M-5 -55Q1 -51 6 -56" fill="none" stroke="#f3c9a4" stroke-width="2.600" stroke-linecap="round"/><path d="M12 -61L20 -78L25 -76L17 -58Z" fill="#c67a35" ${sw}/>`,
    donut: `<ellipse cy="3" rx="19" ry="17" fill="#4a241255"/><path d="M-19 0A19 17.500 0 1 0 19 0A19 17.500 0 1 0 -19 0ZM-6 0A6 5 0 1 1 6 0A6 5 0 1 1 -6 0Z" fill="#e7a34f" fill-rule="evenodd" ${sw}/><path d="M-16.500 -1Q-16 -15 0 -15Q16 -15 16.500 -1Q15 6 11 5Q8 11 2 9Q-4 13 -8 8Q-15 9 -16.500 -1ZM-6 0A6 5 0 1 1 6 0A6 5 0 1 1 -6 0Z" fill="#ff9dbb" fill-rule="evenodd"/><path d="M-11 -6l2 -2M-2 -11l3 1M8 -9l2 2M11 0l1 3M-12 2l1 2M-3 8h3M6 6l2 -1" stroke-width="2.200" stroke-linecap="round" stroke="#fff"/>`
  };
  const HOUSE = ['cupA', 'slice', 'maca', 'cupB', 'slice'];
  const put = (id, x, y, s = 1) => `<use href="#a-${id}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s})"/>`;

  // 平らな部分。done = 完成した場所の番号
  function ground(k, done = []) {
    const t = G.TILE[k], { s } = SH[k], ord = t.f.map((f, i) => i).sort((a, b) => (t.f[a].k === 'c') - (t.f[b].k === 'c')); let h = `<rect width="100" height="100" rx="7" fill="#dc9a4a"/><rect x="1.600" y="1.600" width="96.800" height="96.800" rx="5.500" fill="#c6e89a"/><path d="M12 40l3 2M88 36l-3 3M38 90l2 -3M62 88l3 1M36 58l1 3M66 40l-3 1M10 66l3 -1M90 62l-2 3M40 38l3 1" stroke="#fff" stroke-width="2.400" stroke-linecap="round"/><path d="M24 34l2 2M74 70l3 -1M70 92l2 -2M30 72l3 2" stroke="#f58fb0" stroke-width="2.400" stroke-linecap="round"/>`;
    const rv = (d, on) => `<g class="rv${on ? ' ok' : ''}"><path d="${d}" fill="none" stroke="#b9803c" stroke-width="21"/><path d="${d}" fill="none" stroke="${on ? '#ffe27a' : '#fff0cf'}" stroke-width="18.500"/><path d="${d}" fill="none" stroke="#5c2c12" stroke-width="13.500"/><path d="${d}" fill="none" stroke="${on ? '#9a5024' : '#7a3f1c'}" stroke-width="10.500"/><path d="${d}" fill="none" stroke="${on ? '#ffd9a0' : '#c98d5e'}" stroke-width="2.200" stroke-dasharray="7 5 2 15" stroke-dashoffset="-5" stroke-linecap="round" class="fl"/></g>`;
    let nr = 0; for (const i of ord) {
      const f = t.f[i], x = s[i], on = done.includes(i);
      if (f.k === 'r') { if (x.end) h += `<circle cx="${x.end[0]}" cy="${x.end[1]}" r="10.500" fill="#b9803c"/><circle cx="${x.end[0]}" cy="${x.end[1]}" r="9.200" fill="#fff0cf"/><circle cx="${x.end[0]}" cy="${x.end[1]}" r="6.700" fill="#5c2c12"/>`; if (nr++ && t.f.length === 2 && !t.m && f.e.length === 2) h += `<path d="M20 34H80V66H20Z" fill="#efc07c" ${sw}/><path d="M30 34V66M40 34V66M60 34V66M70 34V66" stroke="#b9803c" stroke-width="1.600"/>`; h += rv(x.d, on) }
      if (f.k === 'c') h += `<path d="${x.d}" fill="${on ? '#ff86a8' : '#ffc2d2'}"/><path d="${x.d}" fill="url(#a-dot)" opacity="${on ? .9 : .6}"/>${x.rim ? `<path d="${x.rim}" fill="none" stroke="#d9698a" stroke-width="12" stroke-linecap="round" stroke-dasharray=".1 7.800"/><path d="${x.rim}" fill="none" stroke="${on ? '#ffe27a' : '#fff'}" stroke-width="8.800" stroke-linecap="round" stroke-dasharray=".1 7.800"/>` : ''}`;
    }
    return h;
  }
  // 立っている部分。r だけ回った場所に、まっすぐ置く
  function stand(k, r) {
    const t = G.TILE[k], { s, wood } = SH[k], o = []; const add = (id, p, sc = 1, dy = 0) => { const [x, y] = rot(p, r); o.push([y + dy, put(id, x, y + dy, sc)]) };
    if (t.m) add('donut', [50, 50], t.f.length > 3 && t.f[0].k === 'c' ? .82 : 1); wood.forEach((p, i) => add((i + k) % 2 ? 'mint' : 'lolly', p, .92, 7));
    t.f.forEach((f, i) => { if (f.k === 't') add('tower', [50, 50], .92, 22); if (f.k !== 'c') return; const sl = s[i].slots; sl.forEach((p, j) => f.s && j === (sl.length > 2 ? 2 : 1) ? add('berry', p, 1.05, 10) : add(HOUSE[(j + k + i) % 5], p, sl.length > 2 ? .95 : .82, 10)) });
    return o.sort((a, b) => a[0] - b[0]).map(x => x[1]).join('');
  }
  const at = (k, r, f) => rot(SH[k].s[f].at, r);
  const tile = (k, r = 0, extra = '') => `<svg class="tl" viewBox="-2 -22 104 128" aria-hidden="true"><rect y="5" width="100" height="100" rx="7" fill="#96592a"/><g transform="rotate(${r * 90} 50 50)">${ground(k)}</g>${stand(k, r)}${extra}</svg>`;

  /* ---- グミ ---- 40×46、足もとが (20,44) */
  const COL = [['#ee2f4b', '#a80f2c', '#ff8d9b'], ['#8f46dc', '#5a1f9e', '#cfa2ff'], ['#2583ec', '#0c4fa6', '#93cbff'], ['#ffb300', '#b26a00', '#ffe58a']], NAME = ['クマ', 'ウサギ', 'ネコ', 'トリ'];
  const EAR = [c => `<circle cx="10" cy="7.500" r="5.500" ${c}/><circle cx="30" cy="7.500" r="5.500" ${c}/>`, c => `<path d="M10 12Q4 -8 11 -8.500T17 8ZM30 12Q36 -8 29 -8.500T23 8Z" ${c}/>`, c => `<path d="M7 14L7.500 -1L18 6ZM33 14L32.500 -1L22 6Z" ${c}/>`, c => `<path d="M17 7Q12 -3 20 -4Q19 0 23 -5Q27 -1 23 7Z" ${c}/>`];
  function gummy(p, mood = '') {
    const [a, b, l] = COL[p], c = `fill="${a}" stroke="${b}" stroke-width="2.200" stroke-linejoin="round"`, happy = mood === 'g', sad = mood === 'o';
    return `<g><ellipse cx="20" cy="44" rx="14" ry="3" fill="#4a241255"/>${EAR[p](c)}<path d="M9 41Q3 43 5 36Q0 34 3 28Q5 25 8 26Q3 14 9 9Q14 4 20 4T31 9Q37 14 32 26Q35 25 37 28Q40 34 35 36Q37 43 31 41Q28 45 25 41H15Q12 45 9 41Z" ${c}/><ellipse cx="20" cy="33" rx="8.500" ry="7" fill="${l}" opacity=".55"/><path d="M9.500 15Q10.500 9 16 8" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".85"/><path d="M7 31L8 34" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".6"/>${happy ? '<path d="M12 18.500q2 -3 4 0M24 18.500q2 -3 4 0" fill="none" stroke="#fff" stroke-width="2.400" stroke-linecap="round"/>' : '<circle cx="14" cy="17.500" r="2.500" fill="#fff"/><circle cx="26" cy="17.500" r="2.500" fill="#fff"/><circle cx="14.300" cy="17.800" r="1.300" fill="#2b1108"/><circle cx="26.300" cy="17.800" r="1.300" fill="#2b1108"/>'}${p === 3 ? '<path d="M16.500 20.500H23.500L20 25Z" fill="#ff6a1f" stroke="#fff" stroke-width="1"/>' : happy ? '<path d="M15.500 21.500H24.500Q23 26.500 20 26.500T15.500 21.500Z" fill="#fff"/>' : `<path d="M17 ${sad ? 24.5 : 22}q3 ${sad ? -3 : 3} 6 0" fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round"/>`}</g>`;
  }
  const bear = (p, mood) => `<svg class="gm" viewBox="-2 -11 44 60" aria-hidden="true">${gummy(p, mood)}</svg>`;
  // 盤の上のグミ (x,y が足もと)
  const stood = (p, x, y, s = .7) => `<g transform="translate(${(x - 20 * s).toFixed(1)} ${(y - 32 * s).toFixed(1)}) scale(${s})"><g class="gp"><path d="M20 47C2 47 -3 34 3 24Q0 -11 20 -11T37 24C43 34 38 47 20 47Z" fill="#fff" opacity=".82"/>${gummy(p)}</g></g>`;
  const icon = (id, box = '-15 -27 30 30') => `<svg class="ic" viewBox="${box}" aria-hidden="true"><use href="#a-${id}"/></svg>`;
  const ICON = { c: icon('slice'), r: `<svg class="ic" viewBox="0 0 30 30" aria-hidden="true"><path d="M3 27Q3 14 15 15T27 3" fill="none" stroke="${K}" stroke-width="10"/><path d="M3 27Q3 14 15 15T27 3" fill="none" stroke="#8a4c26" stroke-width="6.500"/><path d="M4 21Q7 15 15 15" fill="none" stroke="#e8b27e" stroke-width="2" stroke-linecap="round"/></svg>`, t: icon('tower', '-40 -80 84 90'), k: icon('kon', '-9 -13 18 18'), s: icon('berry', '-14 -26 28 30') };
  const defs = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${Object.keys(O).map(k => `<g id="a-${k}">${O[k]}</g>`).join('')}<pattern id="a-dot" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="1.700" fill="#fff"/><circle cx="12" cy="12" r="1.700" fill="#fff"/></pattern></defs></svg>`;
  if (typeof document !== 'undefined') document.body.insertAdjacentHTML('afterbegin', defs);
  return { K, COL, NAME, ICON, ground, stand, tile, gummy, bear, stood, at, put, rot, defs, icon };
})();
if (typeof module !== 'undefined') module.exports = Art;
