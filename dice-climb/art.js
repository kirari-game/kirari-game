// 絵。ヤギは横向き(右向き)で足もとが (50,96)。ヤギの画像はぜんぶこのひとつの形から作る。
const Art = (() => {
  const INK = '#1d1440';
  // 毛 / 毛のかげ / スカーフ(その人の色) / 色の名前 / 顔まわり
  const G = [
    { fur: '#fffdf6', sh: '#d9d3ea', c: '#ff4f5e', n: 'ユキ', face: '#ffe9df', horn: '#e2b36b' },
    { fur: '#4a4568', sh: '#312c4d', c: '#ffd02e', n: 'クロ', face: '#5f597f', horn: '#e9d9b8' },
    { fur: '#c77a3e', sh: '#98552a', c: '#35c3ff', n: 'チャイ', face: '#e6a86c', horn: '#6b4a3a' },
    { fur: '#9fb4bd', sh: '#74899a', c: '#57d977', n: 'モク', face: '#dfe9ea', horn: '#7d6a58' }
  ];
  const leg = (x, d, c, cls) => `<g class="lg ${cls}" style="transform-origin:${x + 4}px 66px"><path d="M${x} 62h9l-1 28h-7z" fill="${c}" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/><path d="M${x + .4} 88h8.4v7h-9.6z" fill="${INK}"/></g>`;
  // mood: '' ふつう / 'eek' 落ちる / 'zz' 休む / 'yay'
  function body(f, mood = '') {
    const g = G[f], s = `stroke="${INK}" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round"`;
    const eye = mood === 'eek' ? `<circle cx="77" cy="31" r="6.5" fill="#fff" ${s} stroke-width="2.6"/><circle cx="78" cy="31" r="2" fill="${INK}"/>` : mood === 'zz' || mood === 'yay' ? `<path d="M72 ${mood === 'zz' ? 31 : 33}q5 ${mood === 'zz' ? 5 : -7} 10 0" fill="none" ${s} stroke-width="3.2"/>` : `<ellipse cx="77" cy="31" rx="3.4" ry="4.4" fill="${INK}"/><circle cx="78.3" cy="29.4" r="1.4" fill="#fff"/>`;
    return leg(32, 0, g.sh, 'b1') + leg(58, 0, g.sh, 'b2') +
      `<path class="tail" style="transform-origin:21px 50px" d="M23 52C12 50 9 41 12 35c6 1 13 6 15 12z" fill="${g.fur}" ${s}/>` +
      `<path d="M21 58c-3-13 8-20 18-18q5-5 11-1q8-4 13 2c10 3 14 14 9 24c-3 7-10 9-15 7q-5 5-11 1q-6 4-11-1c-8 0-13-6-14-14z" fill="${g.fur}" ${s}/>` +
      `<path d="M25 62c4 7 12 6 14 3q5 5 11 0q6 4 11 0q6 1 9-4c-1 8-8 12-13 9q-5 5-11 1q-6 4-11-1c-6 0-10-3-10-8z" fill="${g.sh}" opacity=".8"/>` +
      leg(24, 0, g.fur, 'f1') + leg(64, 0, g.fur, 'f2') +
      `<g class="hd" style="transform-origin:62px 48px"><path d="M66 23C64 10 52 3 40 8c-3 2-2 6 1 6c9-1 14 5 15 13z" fill="${g.horn}" ${s}/><path d="M49 8l-2 6M57 13l-5 5" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>` +
      `<path d="M55 50C52 34 60 20 73 20c8 0 12 4 15 11c2 5 8 5 8 11c0 7-8 9-14 9c-5 0-8 3-9 8c-7 3-15-1-18-9z" fill="${g.fur}" ${s}/>` +
      `<path d="M84 35c3 3 10 3 10 8c0 5-7 6-12 6c-4-1-5-9 2-14z" fill="${g.face}"/><circle cx="91.5" cy="40.5" r="1.7" fill="${INK}"/>` +
      (mood === 'eek' ? `<ellipse cx="85" cy="47" rx="3.4" ry="4" fill="#a82240" stroke="${INK}" stroke-width="2"/>` : `<path d="M82 46q5 2 9-1" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`) +
      `<path d="M78 51q2 9 -2 15q9-4 10-15z" fill="${g.fur}" ${s} stroke-width="2.8"/>` + eye +
      `<path d="M66 28C58 25 51 28 48 35c7 3 14 1 18-3z" fill="${g.fur}" ${s} stroke-width="3"/><circle cx="83" cy="38.5" r="2.6" fill="#ff8c9c" opacity=".7"/></g>` +
      `<path d="M52 46q9 12 24 9l-1 8q-16 3-26-9z" fill="${g.c}" ${s} stroke-width="3"/><path class="sc" style="transform-origin:54px 54px" d="M55 53l-13 5 2 6-6 3 16 0 7-9z" fill="${g.c}" ${s} stroke-width="3"/>` +
      `<circle cx="68" cy="65" r="4.8" fill="#ffd02e" stroke="${INK}" stroke-width="2.6"/>`;
  }
  const goat = (f, mood, cls = '') => `<svg class="gt ${cls}" viewBox="0 0 100 100" aria-hidden="true">${body(f, mood)}</svg>`;
  const face = (f, mood, cls = '') => `<svg class="fc ${cls}" viewBox="37 2 62 62" aria-hidden="true">${body(f, mood)}</svg>`;
  const carrot = (cls = '') => `<svg class="ca ${cls}" viewBox="0 0 40 40" aria-hidden="true"><path d="M24 15C22 6 25 3 28 2c1 4 1 6 0 9c3-4 6-5 9-4c0 4-4 8-10 10z" fill="#5fd35f" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><path d="M27 13c5 5 3 10-2 14C18 33 9 37 4 36C3 31 7 22 13 15c4-5 9-7 14-2z" fill="#ff8a2a" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M14 18l5 4M10 25l4 3M21 25l3 3" stroke="#b9480c" stroke-width="2.4" stroke-linecap="round"/></svg>`;
  const flag = (f, cls = '') => `<svg class="fl ${cls}" viewBox="0 0 40 60" aria-hidden="true"><path d="M8 58V4" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path class="wv" d="M10 6q8-5 15 0t13 0l-4 9 4 10q-7 5-14 0t-14 0z" fill="${f < 0 ? '#fff' : G[f].c}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><circle cx="8" cy="4" r="4" fill="#ffd02e" stroke="${INK}" stroke-width="2.4"/></svg>`;

  // ---- 山 ---- w,h=大きさ cw=がけの幅 rh=1歩の高さ by=地面 len=高さ
  const rnd = s => { const x = Math.sin(s * 127.1) * 43758.5; return x - Math.floor(x) };
  function sky(w, h) {
    const pk = (y, a, c, snow, k) => { let d = `M0 ${h}`, s = ''; const n = 5; for (let i = 0; i <= n; i++) { const x = i / n * w, py = y + (i % 2 ? -a : a * .5) * (1 + rnd(i + k) * .5); d += `L${x} ${py}`; if (i % 2 && snow) s += `M${x} ${py}l${-w * .05} ${a * .55}l${w * .025} ${-a * .12}l${w * .022} ${a * .2}l${w * .026} ${-a * .2}l${w * .03} ${a * .1}z` } return `<path d="${d}L${w} ${h}z" fill="${c}"/>${s ? `<path d="${s}" fill="#fff3ee"/>` : ''}` };
    return `<defs><linearGradient id="sk" x2="0" y2="1"><stop stop-color="#ff7fa6"/><stop offset=".5" stop-color="#ffb29a"/><stop offset="1" stop-color="#ffe3ac"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#sk)"/><circle cx="${w * .82}" cy="${h * .2}" r="${Math.min(w, h) * .13}" fill="#fff2c4"/>${pk(h * .5, h * .11, '#e98bb4', true, 1)}${pk(h * .66, h * .08, '#c86fae', false, 4)}`;
  }
  const cloud = `<svg viewBox="0 0 120 50" aria-hidden="true"><path d="M20 46a16 16 0 0 1 2-31a24 24 0 0 1 44-6a18 18 0 0 1 28 12a13 13 0 0 1 6 25z" fill="#fff" opacity=".82"/></svg>`;
  function cliff(c, o) { // がけ1本。左が明るく右が暗い岩に、草のはえた足場
    const { cw, rh, by, len } = o, x = (c - 2) * cw, top = by - len * rh, j = (k, a) => (rnd(c * 31 + k) - .5) * a, L = [], R = []; for (let i = 0; i <= len; i++) { L.push([x + 1.5 + (i && i < len ? j(i, cw * .1) : 0), by - i * rh]); R.push([x + cw - 1.5 + (i && i < len ? j(i + 50, cw * .1) : 0), by - i * rh]) }
    const P = a => a.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L'), out = 'M' + P(L) + 'L' + P(R.slice().reverse()) + 'z', tone = c % 2 ? ['#6a55c4', '#8672dd', '#4c3a9c'] : ['#5b49b3', '#7664cc', '#40318a'];
    let s = `<g class="cl" data-c="${c}"><path class="rk" d="${out}" fill="${tone[0]}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path class="lt" d="M${P(L)}L${P(L.slice().reverse().map((p, i) => [p[0] + cw * (.2 + rnd(c + i * 7) * .12), p[1]]))}z" fill="${tone[1]}"/><path class="dk" d="M${P(R)}L${P(R.slice().reverse().map((p, i) => [p[0] - cw * (.12 + rnd(c + i * 5) * .12), p[1]]))}z" fill="${tone[2]}"/>`;
    for (let i = 1; i < len; i++) { const y = by - i * rh, a = x + cw * .1, b = x + cw * .9; s += `<path d="M${a} ${y}h${b - a}l-3 ${rh * .2}q${-(b - a) * .4} ${rh * .12} ${-(b - a - 6)} 0z" fill="#33266f"/><path class="gr" d="M${a - 1} ${y + 1.5}q0-4 4-4h${b - a - 6}q4 0 4 4q-2 5-5 1.5q-3 5-6 .5q-3 4-6 0q-3 5-6 0q-3 3-6 0q-4 3-5-2z" fill="#a8e23f"/>` }
    s += `<path d="M${x - 1} ${top + 3}q0-8 7-8h${cw - 12}q7 0 7 8q-1 8-5 4q-3 9-8 1q-4 6-8 0q-4 7-8-1q-6 5-${(cw * .3).toFixed(0)}-4z" fill="#c4f24f" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>`;
    return s + '</g>';
  }
  const ground = (w, h, by) => `<path d="M-4 ${by - 2}q${w * .13}-7 ${w * .26} 0t${w * .26} 0t${w * .26} 0t${w * .26} 0V${h + 4}H-4z" fill="#8fd134" stroke="${INK}" stroke-width="3"/><path d="M-4 ${by + 5}q${w * .13}-6 ${w * .26} 0t${w * .26} 0t${w * .26} 0t${w * .26} 0" fill="none" stroke="#c4f24f" stroke-width="4"/>`;
  return { G, INK, goat, face, body, carrot, flag, sky, cloud, cliff, ground };
})();
