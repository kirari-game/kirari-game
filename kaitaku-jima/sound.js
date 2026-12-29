// 効果音とBGM。すべてその場で合成(音声ファイルなし)。
const Snd = (() => {
  let C, out, noise, step = 0, next = 0, on = true;
  try { on = localStorage.getItem('kaitaku-snd') !== '0' } catch { }
  const hz = n => 440 * 2 ** ((n - 69) / 12);
  function tone(f, t, len, type = 'triangle', v = .15, to) {
    const o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len);
  }
  function hiss(t, len, v, f, to) {
    const s = C.createBufferSource(), q = C.createBiquadFilter(), g = C.createGain(); s.buffer = noise; q.type = 'lowpass'; q.frequency.setValueAtTime(f, t); if (to) q.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(q).connect(g).connect(out); s.start(t, Math.random() * .4, len);
  }
  const run = (t, a, gap, len, type, v) => a.forEach((n, i) => tone(hz(n), t + i * gap, len, type, v));
  const knock = (t, f = 210) => { hiss(t, .05, .7, 1800); tone(f, t, .09, 'square', .12, f * .6) };
  const FX = {
    tap: t => tone(700, t, .06, 'triangle', .14), no: t => run(t, [52, 49], .09, .12, 'square', .07), turn: t => run(t, [76, 83], .1, .35, 'triangle', .2),
    dice: t => { let x = 0; for (let i = 0; i < 9; i++) { hiss(t + x, .05, .55, 2800 - i * 130); tone(190 + Math.random() * 140, t + x, .04, 'square', .07); x += .045 + i * .013 } },
    land: t => { hiss(t, .09, .8, 1300); knock(t + .02, 160) }, gain: (t, i) => run(t, [74 + (i % 5) * 2, 81 + (i % 5) * 2], .05, .18, 'triangle', .2), miss: t => run(t, [67, 64], .09, .14, 'triangle', .12),
    road: t => { knock(t); knock(t + .13, 240) }, hut: t => { knock(t); knock(t + .13); knock(t + .26, 260); run(t + .38, [72, 76, 79], .06, .22, 'triangle', .2) },
    castle: t => { knock(t, 140); knock(t + .13, 160); run(t + .26, [67, 72, 76, 79, 84], .08, .4, 'square', .09) }, card: t => { hiss(t, .16, .4, 5000, 900); run(t + .14, [79, 86], .07, .25, 'triangle', .18) },
    trade: t => run(t, [72, 79, 76, 84], .07, .2, 'square', .08), ask: t => run(t, [69, 74], .08, .12, 'square', .07), steal: t => tone(900, t, .3, 'sawtooth', .1, 180),
    roar: t => { hiss(t, .9, .9, 900, 120); tone(95, t, .8, 'sawtooth', .3, 48); tone(142, t + .05, .7, 'sawtooth', .16, 60) },
    title: t => run(t, [67, 72, 76, 72, 79], .1, .35, 'square', .1), final: t => { [0, .5].forEach(d => { tone(196, t + d, 1.1, 'sine', .4); tone(523, t + d, .7, 'triangle', .14) }) },
    win: t => run(t, [67, 72, 76, 79, 76, 79, 84, 88], .13, .4, 'square', .11), lose: t => run(t, [67, 65, 64, 60], .2, .4, 'triangle', .2)
  };
  // 船出のワルツ(3拍子8小節×2)
  const LEAD = [67, 0, 72, 76, 0, 74, 72, 0, 69, 67, 0, 0, 69, 0, 72, 77, 0, 76, 74, 0, 72, 74, 0, 0, 76, 0, 79, 81, 0, 79, 76, 0, 72, 69, 0, 72, 67, 0, 72, 74, 0, 71, 72, 0, 0, 0, 0, 0], BASS = [48, 48, 53, 48, 53, 50, 55, 55, 48, 53, 48, 53, 48, 55, 48, 48];
  function music() {
    if (!on || C.state !== 'running') return; if (next < C.currentTime) next = C.currentTime + .05;
    while (next < C.currentTime + .3) { const i = step++ % 96, m = i % 48, b = BASS[Math.floor(m / 3)]; if (LEAD[m] && (i < 48 || m % 3 === 0)) tone(hz(LEAD[m]), next, .42, 'triangle', .05); if (m % 3 === 0) tone(hz(b), next, .4, 'sine', .11); else tone(hz(b + (m % 3 === 1 ? 16 : 19)), next, .12, 'triangle', .022); next += .27 }
  }
  function unlock() {
    if (!on) return;
    if (!C) {
      try { C = new (window.AudioContext || window.webkitAudioContext)() } catch { return }
      out = C.createDynamicsCompressor(); out.connect(C.destination); noise = C.createBuffer(1, C.sampleRate * 2, C.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++)d[i] = Math.random() * 2 - 1;
      setInterval(music, 100);
    }
    if (C.state !== 'running') C.resume().catch(() => { });
  }
  document.addEventListener('visibilitychange', () => { if (C) document.hidden ? C.suspend() : on && C.resume().catch(() => { }) });
  return {
    get on() { return on }, unlock, play(k, a = 0) { if (on && C) try { FX[k](C.currentTime + .01, a) } catch (e) { console.error(e) } },
    toggle() { on = !on; try { localStorage.setItem('kaitaku-snd', on ? '1' : '0') } catch { } on ? unlock() : C && C.suspend() }
  };
})();
