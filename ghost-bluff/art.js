// 絵。すべてSVGで描く。
const Art = (() => {
  const K = '#2a1a2e', st = (w = 4) => `stroke="${K}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
  const TEAM = ['#25a08c', '#7562d0'], DARK = ['#17786a', '#5746a8'], PINK = '#ffa3c4', RED = '#f2542d';
  const BODY = 'M14 100C10 84 12 66 12 52 12 24 28 8 50 8S88 24 88 52C88 66 90 84 86 100 80 108 73 98 66 100 60 102 57 109 50 109S40 102 34 100C27 98 20 108 14 100Z';
  // 頭のかざり: 甘い=クリームといちご、辛い=とうがらしの角
  const cream = `<path d="M24 22Q20 12 31 9 33-1 46-1 60-3 66 7 79 8 77 20 74 29 64 24 57 31 48 25 37 31 24 22Z" fill="#fffdf6" ${st(3.4)}/><path d="M35 14q8 5 16 1M56 11q6 4 12 2" fill="none" stroke="#e8cfc0" stroke-width="3" stroke-linecap="round"/><path d="M50 4C37-1 38-19 50-18S65-1 50 4Z" fill="#e8264b" ${st(3.2)}/><path d="M50-15Q43-23 38-18 42-14 50-15 57-23 63-18 58-14 50-15Z" fill="#58a83c" ${st(2.4)}/><g fill="#ffe08a"><circle cx="46" cy="-9" r="1.600"/><circle cx="54" cy="-8" r="1.600"/><circle cx="50" cy="-2" r="1.600"/></g>`;
  const chili = `<path d="M34 17Q22 11 13-10 32-7 46 9Z" fill="#c81e2b" ${st(3.4)}/><path d="M66 17Q78 11 87-10 68-7 54 9Z" fill="#c81e2b" ${st(3.4)}/><path d="M21-4Q29 0 36 9M79-4Q71 0 64 9" fill="none" stroke="#ff8f7a" stroke-width="3" stroke-linecap="round"/><path d="M31 19Q38 7 50 9T69 19Q60 25 50 21 40 25 31 19Z" fill="#58a83c" ${st(3.2)}/>`;
  // m: n=ふつう g=うれしい x=びっくり o=がっかり e=大口 f=火をふく
  function face(kind, m) {
    const y = 46, eye = x => m === 'g' ? `<path d="M${x - 7} ${y + 3}q7-11 14 0" fill="none" ${st(4)}/>` : m === 'o' ? `<path d="M${x - 7} ${y - 2}q7 8 14 0" fill="none" ${st(4)}/>` : m === 'f' ? `<path d="M${x - 6} ${y - 6}l12 12M${x + 6} ${y - 6}l-12 12" ${st(4)}/>`
      : `<ellipse cx="${x}" cy="${y}" rx="${m === 'x' ? 8.5 : 6.5}" ry="${m === 'x' ? 10 : 8.5}" fill="${m === 'x' ? '#fff' : K}" ${m === 'x' ? st(3) : ''}/><circle cx="${x + (m === 'x' ? 0 : 2)}" cy="${y - (m === 'x' ? 0 : 3)}" r="${m === 'x' ? 3 : 2.4}" fill="${m === 'x' ? K : '#fff'}"/>`;
    const brow = kind === 'k' && 'ne'.includes(m) ? `<path d="M23 31 42 38M77 31 58 38" ${st(4.5)}/>` : '';
    const mo = m === 'e' ? `<ellipse cx="50" cy="75" rx="27" ry="23" fill="#7c1c3a" ${st(4)}/><path d="M31 84q19-14 38 0-6 13-19 13T31 84Z" fill="#ff7f97"/><path d="M36 57l5 8 5-10M54 55l5 10 5-8" fill="#fff" ${st(2.4)}/>` : m === 'g' ? `<path d="M38 60q12 20 24 0z" fill="#7c1c3a" ${st(3.4)}/>` : m === 'x' ? `<ellipse cx="50" cy="68" rx="6" ry="8" fill="#7c1c3a" ${st(3)}/>` : m === 'o' ? `<path d="M41 70q9-9 18 0" fill="none" ${st(4)}/>` : m === 'f' ? `<path d="M35 64Q50 54 65 64 69 84 50 86 31 84 35 64Z" fill="#7c1c3a" ${st(3.6)}/>`
      : kind === 'k' ? `<path d="M37 63Q50 70 63 63 61 75 50 75T37 63Z" fill="#7c1c3a" ${st(3.4)}/><path d="M42 66l3 5 3-4M52 67l3 4 3-5" fill="#fff"/>` : kind === 'a' ? `<path d="M42 61q4 6 8 0 4 6 8 0" fill="none" ${st(3.6)}/>` : `<path d="M43 62q7 5 14 0" fill="none" ${st(3.6)}/>`;
    return `<g class="ey">${eye(32)}${eye(68)}</g>${brow}<ellipse cx="20.500" cy="59" rx="6" ry="4" fill="#fff" opacity=".45"/><ellipse cx="79.500" cy="59" rx="6" ry="4" fill="#fff" opacity=".45"/>${mo}`;
  }
  // kind: a=甘い k=辛い ?=正体が分からない。team: 0=緑 1=むらさき
  function ghost(kind, team, m = 'n') {
    const c = kind === 'a' ? PINK : kind === 'k' ? RED : TEAM[team], d = kind === 'a' ? '#f27fa9' : kind === 'k' ? '#c93a1c' : DARK[team], big = m === 'e' || m === 'f';
    return `<path d="${BODY}" fill="${c}" ${st()}/><path d="M82 34C87 54 80 84 70 97 77 97 81 104 84.500 99 88 84 86 66 86 52 86 45 84 39 82 34Z" fill="${d}"/><path d="M24 34Q29 20 41 16" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".65"/><path d="M13 70Q0 68-1 78 5 86 15 82ZM87 70Q100 68 101 78 95 86 85 82Z" fill="${c}" ${st()}/>`
      + (kind === 'a' ? cream : kind === 'k' ? chili : `<path d="M30 14Q34-9 50-10T70 14Q60 22 50 20T30 14Z" fill="${d}" ${st(3.4)}/><circle cx="50" cy="-11" r="6" fill="#fff" ${st(3)}/>`) + face(kind, m)
      + (big ? '' : kind === '?' ? `<text x="50" y="99" class="q" font-size="31">？</text>` : `<path d="M50 87 34 79V96ZM50 87 66 79V96Z" fill="${TEAM[team]}" ${st(3)}/><circle cx="50" cy="87.500" r="4.500" fill="${TEAM[team]}" ${st(3)}/>`);
  }
  const svg = (kind, team, m, cls = '') => `<svg class="gh ${cls}" viewBox="-6 -26 112 140" aria-hidden="true">${ghost(kind, team, m)}</svg>`;
  // 皿にのせる小さなしるし
  const berry = `<path d="M20 36C4 28 4 9 20 11S36 28 20 36Z" fill="#e8264b" ${st(3)}/><path d="M20 13Q12 3 6 9 11 14 20 13 28 3 34 9 29 14 20 13Z" fill="#58a83c" ${st(2.4)}/><g fill="#ffe08a"><circle cx="15" cy="20" r="1.600"/><circle cx="24" cy="20" r="1.600"/><circle cx="20" cy="27" r="1.600"/></g>`;
  const pepper = `<path d="M11 10Q27 4 31 15 34 29 17 37 21 25 11 10Z" fill="#d9331f" ${st(3)}/><path d="M9 12Q12 4 22 7L25 2" fill="none" stroke="#3f8a2b" stroke-width="5" stroke-linecap="round"/><path d="M26 16q2 6-2 11" fill="none" stroke="#ffab8f" stroke-width="2.600" stroke-linecap="round"/>`;
  const icon = (k, on = true) => `<svg class="ic ${on ? '' : 'no'}" viewBox="0 0 40 40" aria-hidden="true">${k === 'a' ? berry : pepper}</svg>`;
  const flame = `<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M60 4Q74 22 96 26 92 40 112 60 96 68 98 92 78 92 60 116 44 94 22 94 26 70 8 60 28 42 22 26 46 24 60 4Z" fill="#ff7a1a" ${st(4)}/><path d="M60 28Q70 42 84 44 80 56 90 64 80 72 78 82 68 82 60 96 50 82 42 82 42 72 30 64 40 54 36 44 52 40 60 28Z" fill="#ffd13b"/></svg>`;
  const heart = `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 36C-4 20 6 3 20 13 34 3 44 20 20 36Z" fill="#ff5f95" ${st(3)}/></svg>`;
  const star = `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3l5 11 12 2-9 8 3 12-11-6-11 6 3-12-9-8 12-2z" fill="#ffe08a" ${st(3)}/></svg>`;
  // 盤 (600×600)。v=見ている側。上の角が手前の人の出口、下の角が相手の出口
  function board() {
    let s = ''; for (let i = 0; i < 36; i++) { const x = i % 6 * 100, y = (i / 6 | 0) * 100; s += `<rect x="${x}" y="${y}" width="100" height="100" fill="${(x + y) / 100 % 2 ? '#bfdccb' : '#fdf1d8'}"/><path d="M${x + 8} ${y + 14}q2-6 8-6h18" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/>` }
    const door = (x, y, mine) => `<g transform="translate(${x} ${y})"><rect width="100" height="100" fill="${mine ? '#ffcf4a' : '#a99bea'}"/><path d="M14 98V46Q14 12 50 12T86 46V98Z" fill="#1c2b5e" ${st(5)}/><path d="M64 28a14 14 0 1 0 10 22 11 11 0 0 1-10-22Z" fill="#ffe9a6"/><g fill="#fff"><circle cx="31" cy="42" r="2.500"/><circle cx="42" cy="28" r="2"/><circle cx="34" cy="60" r="2"/></g><rect x="6" y="68" width="88" height="27" rx="8" fill="${mine ? '#fff6d6' : '#e9e3ff'}" ${st(3.5)}/><text x="50" y="89" class="dt" font-size="21">${mine ? '出口' : '相手用'}</text></g>`;
    return `<svg id="bd" viewBox="0 0 600 600" aria-hidden="true">${s}<path d="${[1, 2, 3, 4, 5].map(i => `M${i * 100} 0V600M0 ${i * 100}H600`).join('')}" stroke="#8fae9d" stroke-width="2.500"/>${door(0, 0, 1)}${door(500, 0, 1)}${door(0, 500, 0)}${door(500, 500, 0)}</svg>`;
  }
  return { ghost, svg, icon, flame, heart, star, board, K, TEAM, st, berry, pepper };
})();
