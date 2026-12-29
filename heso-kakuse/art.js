// 絵。すべてSVGの文字列。
const Art = (() => {
  const COL = { hi: '#e0452b', ame: '#1f6fc4', kaze: '#1f8f57', yuki: '#8b4fb8' }, JA = { hi: 'ひ', ame: 'あめ', kaze: 'かぜ', yuki: 'ゆき' }, INK = '#33213f';
  // 天気のしるし(中心0,0、半径約10)
  const icon = (c, f = '#fff') => ({
    hi: `<g fill="${f}"><circle r="5.2"/>${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path d="M-1.7-7 0-11.5 1.7-7z" transform="rotate(${a})"/>`).join('')}</g>`,
    ame: `<path d="M0-11C5-4 7.5-.5 7.5 3.4a7.5 7.5 0 0 1-15 0C-7.5-.5-5-4 0-11z" fill="${f}"/>`,
    kaze: `<g fill="none" stroke="${f}" stroke-width="2.8" stroke-linecap="round"><path d="M-10-3H3.5A3.8 3.8 0 1 0-.2-7"/><path d="M-7 2.5H7A3.6 3.6 0 1 1 3.6 6.4"/></g>`,
    yuki: `<g stroke="${f}" stroke-width="2.3" stroke-linecap="round" fill="none">${[0, 60, 120, 180, 240, 300].map(a => `<path d="M0 0V-10.5M-3-8.5 0-5.8 3-8.5" transform="rotate(${a})"/>`).join('')}</g>`
  })[c];
  const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
  const die = (n, s = 24) => `<g><rect x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s}" rx="${s * .2}" fill="#fff" stroke="${INK}" stroke-width="${s * .07}"/>${PIPS[n].map(([x, y]) => `<circle cx="${x * s * .25}" cy="${y * s * .25}" r="${s * (n === 1 ? .15 : .09)}" fill="${n === 1 ? '#e0452b' : INK}"/>`).join('')}</g>`;
  const teru = `<g><path d="M-10 13C-8 4-5 1-5-1H5C5 1 8 4 10 13 7 10.500 5 13 3.500 13S1 10.500 0 13-2 10.500-3.500 13-7 10.500-10 13z" fill="#fff" stroke="${INK}" stroke-width="1.300"/><circle cy="-7" r="7.500" fill="#fff" stroke="${INK}" stroke-width="1.300"/><path d="M-5-.7H5" stroke="#e0452b" stroke-width="2.400"/><circle cx="-2.600" cy="-7.500" r="1.100" fill="${INK}"/><circle cx="2.600" cy="-7.500" r="1.100" fill="${INK}"/><path d="M-2-4.500Q0-3 2-4.500" fill="none" stroke="${INK}" stroke-width="1.100"/></g>`;
  const turnI = f => `<g fill="none" stroke="${f}" stroke-width="3.400" stroke-linecap="round"><path d="M-9-2A9.500 9.500 0 0 1 8-5"/><path d="M9 2A9.500 9.500 0 0 1-8 5"/></g><path d="M11.500-10V-1L3.500-4.500z" fill="${f}"/><path d="M-11.500 10V1L-3.500 4.500z" fill="${f}"/>`;
  const minicloud = (f, st = INK) => `<path d="M-9 6a5.500 5.500 0 0 1 .4-10.900A7 7 0 0 1 5-6.500 6.200 6.200 0 0 1 9 6z" fill="${f}" stroke="${st}" stroke-width="1.300"/>`;
  const NAME = { dice: 'サイコロ雲', turn: 'つむじ風', teru: 'てるてる坊主', niji: 'にじ' };
  // カード(60×86)
  function card(c) {
    const clip = 'c' + Math.random().toString(36).slice(2, 8);
    if (c.k === 'niji') return `<clipPath id="${clip}"><rect width="60" height="86" rx="7"/></clipPath><g clip-path="url(#${clip})"><rect width="60" height="86" fill="#fff6da"/>${['hi', 'kaze', 'ame', 'yuki'].map((k, i) => `<circle cx="30" cy="66" r="${44 - i * 8}" fill="none" stroke="${COL[k]}" stroke-width="8.300"/>`).join('')}<rect y="66" width="60" height="20" fill="#fff6da"/><text x="30" y="80" class="cn" font-size="13" fill="${INK}">にじ</text></g><rect x="1" y="1" width="58" height="84" rx="6.500" fill="none" stroke="${INK}" stroke-width="2"/>`;
    const f = COL[c.c], num = c.k >= '1' && c.k <= '6';
    const deco = `<g opacity=".28"><g transform="translate(47 17) scale(1.500) rotate(12)">${icon(c.c)}</g></g>`;
    const mid = num ? `<text x="30" y="58" class="ct" font-size="46" fill="#fff">${c.k}</text>`
      : `<circle cx="30" cy="43" r="19" fill="#fff6da"/><g transform="translate(30 43) scale(1.150)">${c.k === 'dice' ? `<g transform="translate(0 4) rotate(-10)">${die(5, 16)}</g><g transform="translate(0 -8) scale(.75)">${minicloud('#a99bb5')}</g>` : c.k === 'teru' ? `<g transform="scale(.92) translate(0 1)">${teru}</g>` : turnI(f)}</g>`;
    return `<rect width="60" height="86" rx="7" fill="${f}"/><clipPath id="${clip}"><rect width="60" height="86" rx="7"/></clipPath><g clip-path="url(#${clip})">${deco}</g><g transform="translate(12.500 13.500) scale(.72)">${icon(c.c)}</g>${mid}<text x="30" y="79" class="cn" font-size="${num ? 13 : c.k === 'teru' ? 9 : 11}" fill="#fff">${num ? JA[c.c] : NAME[c.k]}</text><rect x="1" y="1" width="58" height="84" rx="6.500" fill="none" stroke="${INK}" stroke-width="2"/>`;
  }
  const back = `<rect width="60" height="86" rx="7" fill="${INK}"/><rect x="5" y="5" width="50" height="76" rx="4" fill="none" stroke="#f6b81a" stroke-width="2"/><path d="M34 18 17 47H28L24 69 43 37H31z" fill="#f6b81a"/>`;

  const LOOK = {
    pon: { f: '#a06a3c', b: '#f3ddb5', name: 'きみ' }, kon: { f: '#ef8a34', b: '#fff1d8', name: 'コンタ' }, kero: { f: '#74bd43', b: '#eef7c4', name: 'ケロミ' }, mimi: { f: '#f4eef2', b: '#ffd7dc', name: 'ミミ' }
  };
  // 動物(80×92)。mood: '' | 'hide' ヘソかくし | 'zap' 黒こげ | 'joy'
  function animal(k, mood = '') {
    const L = LOOK[k], z = mood === 'zap', f = z ? '#4a4048' : L.f, b = z ? '#776b73' : L.b, s = `stroke="${INK}" stroke-width="2.200" stroke-linejoin="round" stroke-linecap="round"`, w = z ? '#776b73' : '#fff';
    const ears = {
      pon: `<circle cx="22" cy="13" r="8" fill="${f}" ${s}/><circle cx="58" cy="13" r="8" fill="${f}" ${s}/>`, kon: `<path d="M18 22 17 1 34 11zM62 22 63 1 46 11z" fill="${f}" ${s}/>`,
      kero: `<circle cx="27" cy="11" r="9" fill="${f}" ${s}/><circle cx="53" cy="11" r="9" fill="${f}" ${s}/>`, mimi: `<path d="M24 14C12-10 24-12 34 9zM56 14C68-10 56-12 46 9z" fill="${f}" ${s}/>`
    }[k];
    const tail = { pon: `<ellipse cx="66" cy="68" rx="11" ry="8" fill="${f}" ${s} transform="rotate(-35 66 68)"/>`, kon: `<path d="M58 78C84 80 80 52 72 48 72 60 62 62 58 66z" fill="${f}" ${s}/>`, kero: '', mimi: `<circle cx="64" cy="74" r="6" fill="${f}" ${s}/>` }[k];
    const face = { pon: `<ellipse cx="30" cy="28" rx="8" ry="6.500" fill="${z ? '#2d262c' : '#5d3a20'}"/><ellipse cx="50" cy="28" rx="8" ry="6.500" fill="${z ? '#2d262c' : '#5d3a20'}"/>`, kon: `<path d="M18 31Q28 28 40 38 52 28 62 31 58 46 40 46 22 46 18 31z" fill="${w}"/>`, kero: `<circle cx="27" cy="11" r="6" fill="${w}"/><circle cx="53" cy="11" r="6" fill="${w}"/>`, mimi: `<circle cx="25" cy="34" r="4" fill="${b}"/><circle cx="55" cy="34" r="4" fill="${b}"/>` }[k];
    const ey = k === 'kero' ? 11 : 27, ex = k === 'kero' ? [27, 53] : [31, 49], ec = k === 'pon' ? '#fff' : INK;
    const eyes = ex.map(x => z ? `<path d="M${x - 3} ${ey - 3}l6 6m0-6-6 6" stroke="${k === 'pon' || k === 'kon' || k === 'mimi' ? '#fff' : INK}" stroke-width="2.200" stroke-linecap="round"/>` : mood === 'joy' ? `<path d="M${x - 4} ${ey + 1.500}q4-6 8 0" fill="none" stroke="${ec}" stroke-width="2.400" stroke-linecap="round"/>` : `<circle cx="${x}" cy="${ey}" r="2.900" fill="${ec}"/>`).join('');
    const mouth = z ? `<ellipse cx="40" cy="39" rx="4" ry="3.500" fill="${INK}"/>` : mood === 'joy' ? `<path d="M33 35q7 11 14 0z" fill="#b3322c" ${s}/>` : `<path d="M35 37q2.500 3 5 0 2.500 3 5 0" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>`;
    const arms = mood === 'hide' ? `<path d="M19 58Q28 74 44 68M61 58Q52 74 36 68" fill="none" stroke="${INK}" stroke-width="11" stroke-linecap="round"/><path d="M19 58Q28 74 44 68M61 58Q52 74 36 68" fill="none" stroke="${f}" stroke-width="7" stroke-linecap="round"/>`
      : `<path d="${mood === 'joy' ? 'M19 56 8 42M61 56 72 42' : z ? 'M19 58 7 52M61 58 73 52' : 'M18 57 11 70M62 57 69 70'}" stroke="${INK}" stroke-width="11" stroke-linecap="round"/><path d="${mood === 'joy' ? 'M19 56 8 42M61 56 72 42' : z ? 'M19 58 7 52M61 58 73 52' : 'M18 57 11 70M62 57 69 70'}" stroke="${f}" stroke-width="7" stroke-linecap="round"/>`;
    return `<g>${tail}<ellipse cx="30" cy="87" rx="9" ry="4.500" fill="${f}" ${s}/><ellipse cx="50" cy="87" rx="9" ry="4.500" fill="${f}" ${s}/><ellipse cx="40" cy="65" rx="24" ry="22" fill="${f}" ${s}/><ellipse cx="40" cy="67" rx="16.500" ry="16" fill="${b}"/><path class="navel" d="M37.500 66.500l5 5m0-5-5 5" stroke="${INK}" stroke-width="2.200" stroke-linecap="round"/>${ears}<ellipse cx="40" cy="28" rx="24" ry="20" fill="${f}" ${s}/>${z ? `<path d="M26 11l-5-9 9 6 2-10 6 9 6-9 2 10 9-6-5 9z" fill="#2d262c"/>` : ''}${face}${k === 'kero' ? '' : `<ellipse cx="40" cy="33.500" rx="3" ry="2.200" fill="${z ? '#000' : INK}"/>`}${eyes}${mouth}${arms}</g>`;
  }
  // かみなり雲(中心0,0、幅約70)
  const cloud = `<g><path d="M-13-17-17-31-4-20zM13-17 17-31 4-20z" fill="#f6b81a" stroke="${INK}" stroke-width="2.200" stroke-linejoin="round"/><path d="M-24 15a12 12 0 0 1-3-23.500A14 14 0 0 1-8-18a15 15 0 0 1 21 2A12.500 12.500 0 0 1 29-3 10 10 0 0 1 24 15z" fill="#7d6c8c" stroke="${INK}" stroke-width="2.400"/><path d="M-22 9Q0 16 23 9" fill="none" stroke="#65546f" stroke-width="4" stroke-linecap="round"/><circle cx="-8" cy="-3" r="4.600" fill="#fff"/><circle cx="9" cy="-3" r="4.600" fill="#fff"/><circle cx="-7" cy="-2" r="2.200" fill="${INK}"/><circle cx="8" cy="-2" r="2.200" fill="${INK}"/><path d="M-14-10-4-6M15-10 5-6" stroke="${INK}" stroke-width="2.800" stroke-linecap="round"/><path d="M-6 5Q.5 1 7 5L5 9H-4z" fill="#fff" stroke="${INK}" stroke-width="1.600" stroke-linejoin="round"/><path d="M.5 3V9" stroke="${INK}" stroke-width="1.200"/></g>`;
  const boltIcon = f => `<path d="M3-11-7 2H-1L-4 11 7-3H1z" fill="${f}"/>`;
  return { COL, JA, INK, NAME, LOOK, icon, die, teru, turnI, card, back, animal, cloud, boltIcon };
})();
