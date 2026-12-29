// 絵: すべてSVGの部品。光は左上から。モンスターとコインは60×60、コマは40×50。
const Art = (() => {
  const K = '#24130f', st = `stroke="${K}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"`;
  const eye = (x, y, r = 4.5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" ${st}/><circle cx="${x + .8}" cy="${y + .8}" r="${r * .45}" fill="${K}"/>`;
  const S = {
    slime: `<path d="M6 50C3 30 15 11 30 11s27 19 24 39c-3 6-9 1-13 4-4 3-8 3-11 0-3 3-7 3-11 0-4-3-10 2-13-4z" fill="#3fc6a4" ${st}/><path d="M43 19c7 9 9 20 8 32-3 5-7 1-10 3-3 2-6 2-8 1 11-6 15-20 10-36z" fill="#249279"/><path d="M14 29c1-6 5-10 10-12" fill="none" stroke="#d6fff1" stroke-width="4" stroke-linecap="round"/>${eye(22, 33, 5.5)}${eye(38, 33, 5.5)}<path d="M23 43q7 6 14 0" fill="none" ${st}/>`,
    bat: `<path d="M22 28C16 14 7 13 2 15c3 5 1 9 1 13 5-1 7 2 7 6 5-2 9 0 11 5zM38 28c6-14 15-15 20-13-3 5-1 9-1 13-5-1-7 2-7 6-5-2-9 0-11 5z" fill="#7a4fa3" ${st}/><path d="M18 20l2-13 8 8h4l8-8 2 13c4 14-2 30-12 32-10-2-16-18-12-32z" fill="#a06cc9" ${st}/><path d="M39 16c5 13 1 29-9 35 9-2 15-17 12-31l-1-6z" fill="#7a4fa3"/>${eye(24, 27, 5)}${eye(36, 27, 5)}<path d="M23 38q7 5 14 0" fill="none" ${st}/><path d="M25 39l2 5 2-4zM31 40l2 4 2-5z" fill="#fff"/>`,
    ghost: `<path d="M9 52V28C9 14 18 6 30 6s21 8 21 22v24l-7-5-7 6-7-6-7 6-7-6z" fill="#f1f4ff" ${st}/><path d="M40 9c7 4 10 11 10 19v22l-6-4-5 4c4-12 5-28 1-41z" fill="#b9c4ea"/><ellipse cx="22" cy="26" rx="4" ry="6" fill="${K}"/><ellipse cx="37" cy="26" rx="4" ry="6" fill="${K}"/><ellipse cx="30" cy="39" rx="5" ry="6" fill="#c33d5e" ${st}/><circle cx="15" cy="34" r="3" fill="#f7a8b8"/><circle cx="45" cy="34" r="3" fill="#f7a8b8"/>`,
    mimic: `<path d="M7 30C5 12 14 6 30 6s25 6 23 24z" fill="#b8692f" ${st}/><path d="M7 32h46v20H7z" fill="#8d4a20" ${st}/><path d="M9 29h42v9H9z" fill="#5c1020"/><path d="M9 28l4 7 5-7 5 7 5-7 5 7 5-7 5 7 5-7z" fill="#fff" stroke="${K}" stroke-width="1.6"/><path d="M28 38c0 12 1 17 10 17 5 0 6-6 2-7-4 0-3-5-3-10z" fill="#ef5b72" ${st}/><path d="M12 8v18M48 8v18M12 41v10M48 41v10" stroke="#f2bd3b" stroke-width="5"/>${eye(23, 19, 5)}${eye(37, 19, 5)}`,
    dragon: `<path d="M15 18C8 14 6 8 8 3c4 5 9 6 14 9zM45 18c7-4 9-10 7-15-4 5-9 6-14 9z" fill="#f6dfae" ${st}/><path d="M12 24C12 13 20 9 30 9s18 4 18 15c0 6-1 9 3 14 3 5-1 17-21 17S6 43 9 38c4-5 3-8 3-14z" fill="#e0452f" ${st}/><path d="M41 12c5 3 6 8 6 13 0 6 0 9 3 13 3 5-1 14-15 16 9-6 9-26 6-42z" fill="#a62a22"/><path d="M26 10l4-6 4 6-4 7z" fill="#f2bd3b" ${st}/><path d="M16 22l10 4c0 5-9 6-10-4zM44 22l-10 4c0 5 9 6 10-4z" fill="#ffe14a" ${st}/><path d="M22 25v3M38 25v3" stroke="${K}" stroke-width="2.4"/><circle cx="24" cy="37" r="2.2" fill="${K}"/><circle cx="36" cy="37" r="2.2" fill="${K}"/><path d="M13 44q17 8 34 0" fill="none" ${st}/><path d="M17 46l3 6 3-5zM37 47l3 5 3-6z" fill="#fff" stroke="${K}" stroke-width="1.4"/>`,
    crown: `<path d="M8 46L5 17l13 11L30 9l12 19 13-11-3 29z" fill="#ffcf33" ${st}/><path d="M44 27l9-8-2 26H39z" fill="#dc9518"/><path d="M8 46h44v6H8z" fill="#dc9518" ${st}/><circle cx="30" cy="36" r="5" fill="#e2355b" ${st}/><circle cx="17" cy="39" r="3" fill="#36b8d8" ${st}/><circle cx="43" cy="39" r="3" fill="#36b8d8" ${st}/>`,
    chest: `<path d="M6 28C6 14 12 9 30 9s24 5 24 19z" fill="#c4733a" ${st}/><path d="M6 28h48v24H6z" fill="#9a5426" ${st}/><path d="M6 28h48" ${st}/><path d="M14 11v40M46 11v40" stroke="#f2bd3b" stroke-width="5"/><path d="M24 24h12v13H24z" fill="#f2bd3b" ${st}/><circle cx="30" cy="30" r="2.4" fill="${K}"/>`,
    bag: `<path d="M20 20C8 28 5 52 14 54h32c9-2 6-26-6-34z" fill="#c99a5b" ${st}/><path d="M42 24c8 9 10 27 3 29H33c10-6 12-18 9-29z" fill="#9c7039"/><path d="M17 8l6 11h14l6-11-7 3-6-4-6 4z" fill="#c99a5b" ${st}/><path d="M19 20h22" stroke="#e2355b" stroke-width="5" stroke-linecap="round"/>`
  };
  const GEM = { a: ['#36c5d8', '#1d8aa6', '#c9f8ff'], b: ['#ee4f86', '#b02a5f', '#ffd0e0'], c: ['#ffc42e', '#d58912', '#fff2b8'] };
  const gem = (k = 'a') => { const [a, b, c] = GEM[k]; return `<path d="M16 10h28l12 15-26 29L4 25z" fill="${a}" ${st}/><path d="M44 10l12 15-26 29 10-29z" fill="${b}"/><path d="M17 12h11l-7 12H8z" fill="${c}"/><path d="M4 25h52M20 25l10 28 10-28-10-15z" fill="none" stroke="${K}" stroke-width="1.6" stroke-linejoin="round"/>` };
  // コマの帽子。色だけでなく形でも見分けられるようにする
  const HAT = [
    `<path d="M9 14C9 5 14 2 20 2s11 3 11 12z" fill="#ffd23e" ${st}/><path d="M6 14h28" ${st} stroke-width="4"/><circle cx="20" cy="8" r="3.4" fill="#fff" ${st}/>`,
    `<path d="M10 14L20-3l10 17z" fill="#f4f0e4" ${st}/><circle cx="20" cy="-3" r="3" fill="#ee4f86" ${st}/>`,
    `<path d="M8 14l-2-12 8 6 6-8 6 8 8-6-2 12z" fill="#ffc42e" ${st}/>`,
    `<path d="M8 15C8 6 13 3 20 3s12 3 12 12c-7-3-17-3-24 0z" fill="#3a3340" ${st}/><path d="M32 14l7 5-8 1z" fill="#3a3340" ${st}/>`,
    `<path d="M12 13V2h16v11z" fill="#6d4a34" ${st}/><path d="M5 14h30" ${st} stroke-width="4.4"/>`,
    `<path d="M9 14C9 6 14 3 20 3s11 3 11 11z" fill="#e8743b" ${st}/><path d="M20 3c-1-5 3-7 7-6-1 4-3 6-7 6z" fill="#7cc04a" ${st}/>`];
  const meeple = (c, i) => `<path d="M14 24C4 26 2 33 4 35c2 2 6 0 8 0-1 5-5 9-5 13h11l2-6 2 6h11c0-4-4-8-5-13 2 0 6 2 8 0 2-2 0-9-10-11z" fill="${c}" ${st}/><path d="M26 24c10 2 12 9 10 11-2 2-6 0-8 0 1 5 5 9 5 13h-6c1-9 1-17-1-24z" fill="#0003"/><circle cx="20" cy="17" r="9.5" fill="#ffdcb5" ${st}/><circle cx="16.5" cy="18" r="1.7" fill="${K}"/><circle cx="23.5" cy="18" r="1.7" fill="${K}"/><path d="M17 22q3 2 6 0" fill="none" stroke="${K}" stroke-width="1.6" stroke-linecap="round"/>${HAT[i]}`;
  const face = (c, i) => `<svg viewBox="2 -8 36 42" aria-hidden="true">${meeple(c, i)}</svg>`;
  const svg = (k, cls = '') => `<svg class="${cls}" viewBox="0 0 60 60" aria-hidden="true">${S[k] || gem(k)}</svg>`;
  const at = (s, x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})">${s}</g>`;
  return { S, gem, meeple, face, svg, at, K, st };
})();
