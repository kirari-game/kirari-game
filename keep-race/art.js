// 絵。動物は足もとの中心が (0,0)、背中の高さが STEP。上に乗る動物は STEP ずつ上に置く。
const Art = (() => {
  const K = '#2b1a2e', STEP = 28, L = `stroke="${K}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"`;
  const COL = ['#57b947', '#ff9cc2', '#f0862b', '#8a68e0', '#36a3ee'], DARK = ['#2f7d2c', '#d1487f', '#b04f0c', '#5534ab', '#1469ad'];
  const eye = (x, y, m, r = 3.1) => m === 's' ? `<path d="M${x - 3.500} ${y}q3.500 3.500 7 0" fill="none" ${L}/>` : m === 'g' ? `<path d="M${x - 3.500} ${y + 1}q3.500-5 7 0" fill="none" ${L}/>` : `<g class="ey"><circle cx="${x}" cy="${y}" r="${r}" fill="${K}"/><circle cx="${x + 1}" cy="${y - 1.200}" r="1.100" fill="#fff"/></g>`;
  const leg = (x, c, cl, w = 8, h = 11) => `<g class="${cl}" style="transform-origin:${x}px ${-h}px"><path d="M${x - w / 2} ${-h - 2}h${w}v${h - 1}q0 3-3 3h${-(w - 5)}q-3 0-2-3z" fill="${c}" ${L}/></g>`;
  const A = [
    m => `${leg(-13, '#8fd67a', 'l1')}${leg(9, '#8fd67a', 'l2')}<path d="M-22-10l-8 4 8 1z" fill="#8fd67a" ${L}/>
      <path d="M13-12q3-14 13-13 9 1 8 10-1 8-10 8-6 0-11 1z" fill="#8fd67a" ${L}/>${eye(26, -17, m)}<path d="M27-11q3 1.500 5-1" fill="none" ${L}/><circle cx="21.500" cy="-12" r="2" fill="#f7a08c"/>
      <path d="M-24-8q-1-19 21-19 21 0 20 19z" fill="${COL[0]}" ${L}/><path d="M-10-26l5 7h7l5-7M-5-19l-5 8M2-19l5 8M-22-14l12 3h17l9-3" fill="none" stroke="${DARK[0]}" stroke-width="2.200" stroke-linejoin="round"/><path d="M-17-19q3-5 8-5" stroke="#c4f0a8" stroke-width="2.500" fill="none" stroke-linecap="round"/><path d="M-26-9h45q1 5-4 5h-37q-5 0-4-5z" fill="#f3e2a0" ${L}/>`,
    m => `<circle cx="-24" cy="-14" r="6" fill="#fff" ${L}/>${leg(-14, COL[1], 'l1', 10)}${leg(9, COL[1], 'l2', 7)}<path d="M-23-12q0-14 13-14h14q12 0 12 11t-10 11h-19q-10 0-10-8z" fill="${COL[1]}" ${L}/><path d="M-6-5q9 1 15-3" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M-18-17q2-5 7-5" stroke="#ffd3e4" stroke-width="2.500" fill="none" stroke-linecap="round"/>
      <path d="M14-27q-16-4-19-13 14-3 24 9z" fill="${COL[1]}" ${L}/><path d="M12-30q-8-2-12-6" stroke="#fff0f6" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M19-28q-8-11-5-18 11 3 12 17z" fill="${COL[1]}" ${L}/><path d="M20.500-32q-3-5-3-9" stroke="#fff0f6" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M9-19q0-12 12-12 12 1 12 11 0 10-12 10-12 0-12-9z" fill="${COL[1]}" ${L}/>${eye(23, -21, m)}<path d="M33-20l-3 2" ${L}/><path d="M26-14q2 2 5 0" fill="none" ${L}/><circle cx="18" cy="-15" r="2.400" fill="#f2578f"/>`,
    m => `<path d="M-23-18q-7-2-6-8" fill="none" ${L}/>${leg(-14, DARK[2], 'l1')}${leg(8, DARK[2], 'l2')}<path d="M-24-12q0-14 12-14h22q9 0 9 11t-10 11h-23q-10 0-10-8z" fill="${COL[2]}" ${L}/><path d="M-16-21v7M-9-22v8M-2-22v7" stroke="${DARK[2]}" stroke-width="3" stroke-linecap="round"/>
      <path d="M2-26l1-7 5 4 2-7 5 5 4-6 3 8z" fill="#7a3510" ${L}/><path d="M6-17q0-13 13-13 12 0 13 11 0 11-13 11-13 0-13-9z" fill="${COL[2]}" ${L}/><path d="M9-26q-4-5-1-9 6 1 8 6z" fill="${DARK[2]}" ${L}/>${eye(20, -21, m)}${m === 'n' ? `<path d="M16-26l7 2.500" ${L}/>` : ''}
      <rect x="26" y="-21" width="10" height="12" rx="5" fill="#ffbe85" ${L}/><path d="M30-17v3M33-17v3" ${L}/><path d="M23-9q0-6 4-7l1 6q-2 3-5 1z" fill="#fff" ${L}/>`,
    m => `<path class="tl" d="M-21-12q-12-3-9-15 1-6-3-8" fill="none" stroke="${K}" stroke-width="8.500" stroke-linecap="round"/><path class="tl" d="M-21-12q-12-3-9-15 1-6-3-8" fill="none" stroke="${COL[3]}" stroke-width="4" stroke-linecap="round"/>${leg(-14, COL[3], 'l1')}${leg(9, COL[3], 'l2')}<path d="M-23-12q0-14 13-14h16q11 0 11 11t-10 11h-20q-10 0-10-8z" fill="${COL[3]}" ${L}/><path d="M-13-25l2 6 3-6M-5-25l2 6 3-6" fill="${DARK[3]}"/><path d="M-6-5q9 1 15-3" stroke="#e8dcff" stroke-width="4" fill="none" stroke-linecap="round"/>
      <path d="M8-23l1-16 10 8zM33-23l1-16-10 8z" fill="${COL[3]}" ${L}/><path d="M7-20q1-12 14-12t14 12q-1 11-14 11t-14-11z" fill="${COL[3]}" ${L}/>${eye(16, -21, m)}${eye(27, -21, m)}<path d="M19.500-16.500h4l-2 2z" fill="#ffc1da" ${L} stroke-width="1.500"/><path d="M18-13q2 1.500 3.500-.5 1.500 2 3.500.5" fill="none" ${L} stroke-width="2"/><path d="M8-17l-6-1M8-14l-5 2M35-17l5-1M35-14l5 2" stroke="${K}" stroke-width="1.500" stroke-linecap="round"/>`,
    m => `<g class="l1" style="transform-origin:-20px -8px"><path d="M-20-12l-12-4 1 6-5 2 6 3 12 1z" fill="#ffb52e" ${L}/></g><path d="M-24-9q-1-17 18-17h14q10-6 18-2 9 4 7 13-2 9-14 11h-32q-10 0-11-5z" fill="${COL[4]}" ${L}/><path d="M-19-5q12-7 27-6 6-9 15-9 8 0 9 5-1 8-13 11h-30q-6 0-8-1z" fill="#fff"/><path d="M-24-9q-1-17 18-17h14q10-6 18-2 9 4 7 13-2 9-14 11h-32q-10 0-11-5z" fill="none" ${L}/><path d="M-15-20q3-3 9-3" stroke="#a9dcff" stroke-width="2.500" fill="none" stroke-linecap="round"/>
      ${eye(24, -19, m)}<path d="M31-20l10 3-9 4q-3-3-1-7z" fill="#ffb52e" ${L}/><circle cx="20" cy="-13" r="2.300" fill="#ffa5b5"/><g class="l2" style="transform-origin:4px -16px"><path d="M7-18q-6 14-18 15-2-10 8-16z" fill="${DARK[4]}" ${L}/></g>`
  ];
  const ani = (a, m = 'n') => A[a](m), pic = (a, m = 'n', cls = '') => `<svg class="an ${cls}" viewBox="-40 -48 84 52" aria-hidden="true">${A[a](m)}</svg>`;
  const head = (a, m = 'n') => `<svg class="hd" viewBox="-38 -47 82 50" aria-hidden="true">${A[a](m)}</svg>`;

  /* ---- 観客のひよこ (プレイヤー) ---- */
  const PC = ['#ff4f5e', '#19b7a6', '#ffd23b', '#3f56d8', '#ff8bd0', '#9ad632'], NAME = ['きなこ', 'だいふく', 'もなか', 'あずき', 'ごま', 'ぴより'];
  const HAT = [
    c => `<path d="M12 19q18-9 36 0l-2-6q-2-9-16-9t-16 9z" fill="${c}" ${L}/><path d="M42 15q13 0 14 6-8 2-16-1z" fill="${c}" ${L}/>`,
    c => `<path d="M17 18V3h26v15z" fill="${c}" ${L}/><path d="M17 12h26v6h-26z" fill="#fff" ${L}/><path d="M9 18h42" stroke="${K}" stroke-width="7" stroke-linecap="round"/><path d="M9 18h42" stroke="${c}" stroke-width="2.500" stroke-linecap="round"/>`,
    c => `<path d="M15 19l-3-15 10 7 8-10 8 10 10-7-3 15z" fill="${c}" ${L}/><circle cx="30" cy="13" r="2.500" fill="#ff4f5e"/>`,
    c => `<path d="M14 18q0-15 16-15t16 15z" fill="${c}" ${L}/><path d="M12 18h36" stroke="${K}" stroke-width="8" stroke-linecap="round"/><path d="M12 18h36" stroke="#fff" stroke-width="3.500" stroke-linecap="round"/><circle cx="30" cy="2.500" r="4" fill="#fff" ${L}/>`,
    c => `<path d="M30 12q-15-14-17 0 0 10 17 2 17 8 17-2-2-14-17 0z" fill="${c}" ${L}/><circle cx="30" cy="12" r="4" fill="#fff" ${L}/>`,
    c => `<path d="M7 19q23 7 46 0-8-5-10-6-1-10-13-10t-13 10q-2 1-10 6z" fill="${c}" ${L}/><path d="M17 13q13 4 26 0" stroke="#fff" stroke-width="4" fill="none"/>`
  ];
  const chick = (p, m = 'n') => `<svg class="ck" viewBox="0 -4 60 58" aria-hidden="true"><path d="M8 34Q8 14 30 14T52 34 30 53 8 34z" fill="#ffe066" ${L}/><path d="M8 32q-8 2-5 10 5 2 8-2zM52 32q8 2 5 10-5 2-8-2z" fill="#ffcf33" ${L}/><g transform="translate(-1 0)">${m === 'o' ? `<path d="M16 28l6 3-6 3M44 28l-6 3 6 3" fill="none" ${L}/>` : eye(20, 31, m, 3.4) + eye(42, 31, m, 3.4)}</g><path d="${m === 'g' ? 'M23 34h14q-1 9-7 9t-7-9z' : 'M24 35l6-3 6 3-6 5z'}" fill="#ff8a2b" ${L}/><circle cx="14" cy="38" r="3" fill="#ff9d8a"/><circle cx="46" cy="38" r="3" fill="#ff9d8a"/>${HAT[p](PC[p])}</svg>`;
  const coin = '<svg class="coin" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.500" fill="#ffc928" stroke="#2b1a2e" stroke-width="2.500"/><circle cx="12" cy="12" r="6.500" fill="none" stroke="#c98500" stroke-width="2"/><path d="M12 8.500v7" stroke="#c98500" stroke-width="2.500" stroke-linecap="round"/></svg>';

  /* ---- コース ---- 1〜8は手前を右へ、カーブして、9〜16は奥を左へ */
  const pt = c => c < 9 ? { x: 33 + (c - 1) * 44, y: 326, s: 1, f: 1, w: 44 } : { x: c > 16 ? 23 : 341 - (c - 9) * 40, y: 157, s: .88, f: -1, w: 40 };
  const trap = (d, p) => `<g class="tp">${d > 0 ? `<path d="M-14-3l-3 9M14-3l3 9M0 0v8" ${L}/><ellipse cy="-2" rx="18" ry="6.500" fill="#fff" ${L}/><ellipse cy="-2.500" rx="12.500" ry="3.800" fill="#24b6d8"/>` : `<path d="M-19 1q1-8 10-6 4-5 11-2 9-4 12 2 8 1 5 7-6 6-19 5t-19-6z" fill="#6b3f1d" ${L}/><path d="M-9 0q5-3 9 0M4 3q4-2 7 0" stroke="#a9713f" stroke-width="2.200" fill="none" stroke-linecap="round"/>`}<path d="M17 6V-19" ${L}/><path d="M17-19l-15 5 15 5z" fill="${PC[p]}" ${L}/></g>`;
  let uid = 0; function course() { // 同じ絵を何度も使うので、色の定義の名前は毎回変える
    const u = ++uid; let s = `<defs><linearGradient id="sky${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fd0ff"/><stop offset="1" stop-color="#d9f4ff"/></linearGradient><pattern id="chk${u}" width="8" height="8" patternUnits="userSpaceOnUse"><path fill="#fff" d="M0 0h8v8H0z"/><path fill="${K}" d="M0 0h4v4H0zM4 4h4v4H4z"/></pattern></defs><rect x="-400" y="-300" width="1200" height="480" fill="url(#sky${u})"/><g fill="#fff" opacity=".9"><path d="M40 26q3-13 16-10 9-11 20 0 13-1 12 10z"/><path d="M286 18q3-10 13-8 8-9 17 0 11 0 10 8z"/></g>`;
    // 客席
    s += `<path d="M-400 60H800V136H-400z" fill="#7f6cc4"/><path d="M-400 60H800M-400 84H800M-400 108H800" stroke="#5e4da3" stroke-width="3"/>`; const cc = ['#ffe066', '#fff', '#ffb3a0', '#b8ecff', '#d6ff9e'];
    for (let r = 0; r < 3; r++) for (let i = -14; i < 34; i++) { const x = i * 19 + r * 9 + 4, y = 76 + r * 24, k = (i * 7 + r * 5 + 98) % 5; s += `<g class="fan" style="animation-delay:${-((i * 13 + r * 29 + 400) % 17) / 10}s"><circle cx="${x}" cy="${y}" r="7" fill="${cc[k]}" stroke="#3d2f78" stroke-width="1.800"/><path d="M${x - 3} ${y - 1}v1M${x + 3} ${y - 1}v1" stroke="#3d2f78" stroke-width="2" stroke-linecap="round"/></g>` }
    s += `<path d="M-400 124H800V400H-400z" fill="#63bf4e"/><path d="M-400 124H800" stroke="${K}" stroke-width="3"/><path d="M-400 124h1200v7H-400z" fill="#fff" stroke="${K}" stroke-width="2.500"/>`;
    const band = 'M4 136H345Q391 136 391 236T360 344H4V300H338Q358 300 358 236T338 169H4z'; s += `<path d="${band}" fill="${K}" stroke="${K}" stroke-width="9" stroke-linejoin="round"/><path d="${band}" fill="#e6ad6b" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>`;
    for (let c = 1; c <= 16; c++) { const p = pt(c), t = c < 9 ? 303 : 139, h = c < 9 ? 38 : 27; s += `<g><rect x="${p.x - p.w / 2 + 1.5}" y="${t}" width="${p.w - 3}" height="${h}" rx="6" fill="${c % 2 ? '#f5cb8e' : '#dd9c58'}"/><text x="${p.x}" y="${t + h - 3}" text-anchor="middle" class="no" fill="#8a4f1c">${c}</text></g>` }
    s += `<path d="M363 303q12-18 12-67t-14-88" fill="none" stroke="#fff" stroke-width="2.500" stroke-dasharray="7 7"/><rect x="34" y="138" width="7" height="29" fill="url(#chk${u})" stroke="${K}" stroke-width="1.200"/>`;
    s += `<g><path d="M8 138V96M46 138V96" stroke="${K}" stroke-width="6" stroke-linecap="round"/><path d="M8 138V96M46 138V96" stroke="#fff" stroke-width="2.500"/><rect x="1" y="86" width="54" height="18" rx="6" fill="#ff4f5e" stroke="${K}" stroke-width="2.500"/><text x="28" y="100" text-anchor="middle" class="go" fill="#fff">ゴール</text></g>`;
    s += `<ellipse cx="180" cy="236" rx="150" ry="44" fill="#7fd268"/><g fill="#4fa53c"><path d="M52 270l4-9 4 9zM300 206l4-9 4 9zM318 270l4-9 4 9zM30 214l4-9 4 9z"/></g>`; return s;
  }
  const crown = `<g><path d="M-11 0l-2-13 7 5 6-9 6 9 7-5-2 13z" fill="#ffd23b" ${L}/></g>`;

  /* ---- 動物の色のサイコロ。目0(おひるね)は、サイコロの部品には NAP として渡す ---- */
  const NAP = 9, die = v => v || NAP, faces = a => Game.ANI[a].d.map(die);
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), P = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]] };
  if (typeof Dice3D !== 'undefined') COL.forEach((c, a) => Dice3D.style('kr' + a, {
    body: rgb(c), ink: K, lab: v => { const F = faces(a), k = F.indexOf(v), o = F.slice(k + 1).concat(F.slice(0, k)); return [v, o[4], o[2], o[1], o[3], o[0]] }, draw(x, v) {
      if (v === NAP) { x.strokeStyle = '#fff'; x.lineWidth = 7; x.lineCap = x.lineJoin = 'round'; for (const [X, Y, k] of [[-20, 4, 1.3], [9, -18, .85]]) { x.beginPath(); x.moveTo(X - 10 * k, Y - 11 * k); x.lineTo(X + 10 * k, Y - 11 * k); x.lineTo(X - 10 * k, Y + 11 * k); x.lineTo(X + 10 * k, Y + 11 * k); x.stroke() } return }
      for (const [X, Y] of P[v]) { x.beginPath(); x.arc(X * 21, Y * 21, v === 1 ? 14 : 10.500, 0, 7); x.fillStyle = '#fff'; x.fill() }
    }
  }));
  return { K, STEP, COL, DARK, PC, NAME, ani, pic, head, chick, coin, pt, trap, course, crown, die, faces };
})();
