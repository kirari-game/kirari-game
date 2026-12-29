// 効果音とBGM。すべてその場で合成(音声ファイルなし)。
const Snd = (() => {
  let C, out, noise, timer, step = 0, next = 0, on = true;
  try { on = localStorage.getItem('gabu-snd') !== '0' } catch { }
  const hz = n => 440 * 2 ** ((n - 69) / 12);
  function tone(f, t, len, type = 'square', v = .12, to) {
    const o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len);
  }
  function hiss(t, len, v, f, to) {
    const s = C.createBufferSource(), q = C.createBiquadFilter(), g = C.createGain(); s.buffer = noise; q.type = 'lowpass'; q.frequency.setValueAtTime(f, t); if (to) q.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(q).connect(g).connect(out); s.start(t, Math.random() * .4, len);
  }
  const run = (t, a, gap, len, type, v) => a.forEach((n, i) => tone(hz(n), t + i * gap, len, type, v));
  const roar = (t, f, v = .22) => { tone(f, t, .55, 'sawtooth', v, f * .45); tone(f * 1.51, t + .03, .5, 'square', v * .4, f * .6); hiss(t, .5, .5, 1500, 200) };
  const FX = {
    tap: t => tone(620, t, .06, 'square', .06), keep: t => run(t, [76, 83], .05, .08, 'square', .08),
    dice: t => { let x = 0; for (let i = 0; i < 9; i++) { hiss(t + x, .05, .5, 2600 - i * 120); tone(180 + Math.random() * 120, t + x, .04, 'square', .07); x += .05 + i * .014 } },
    star: t => run(t, [79, 84, 88], .07, .22, 'square', .1), en: t => { tone(300, t, .16, 'sawtooth', .1, 1500); run(t + .1, [88, 93], .06, .12, 'square', .07) }, heal: t => run(t, [67, 72, 76, 79], .07, .25, 'triangle', .22),
    punch: t => { hiss(t, .25, 1.1, 1800, 120); tone(150, t, .3, 'sine', .7, 40) }, block: t => run(t, [91, 96], .04, .12, 'square', .1),
    roar: (t, i) => roar(t, [150, 230, 190, 270][i] || 170), stomp: t => { hiss(t, .3, 1, 500, 60); tone(90, t, .35, 'sine', .8, 30) },
    ko: t => { roar(t, 200, .25); hiss(t + .5, 1.2, 1.2, 1800, 60); tone(110, t + .5, 1, 'sine', .8, 26) }, buy: t => { run(t, [76, 81, 88], .06, .2, 'square', .1); run(t, [57, 64], .1, .3, 'triangle', .2) },
    turn: t => run(t, [67, 74], .09, .14, 'square', .08), warn: t => run(t, [69, 0, 69, 0, 74], .11, .14, 'square', .1),
    win: t => run(t, [72, 72, 72, 76, 79, 76, 79, 84], .13, .3, 'square', .12), lose: t => run(t, [67, 65, 64, 60], .2, .35, 'triangle', .2)
  };
  // 怪獣マーチ(短調、16拍×4小節)
  const LEAD = [57, 0, 57, 60, 0, 0, 64, 0, 62, 0, 60, 0, 59, 0, 0, 0, 57, 0, 57, 60, 0, 0, 65, 0, 64, 0, 62, 0, 64, 0, 0, 0, 69, 0, 69, 67, 0, 0, 65, 0, 64, 0, 62, 0, 60, 0, 62, 0, 64, 0, 0, 59, 0, 0, 56, 0, 57, 0, 0, 0, 57, 0, 0, 0], BASS = [45, 45, 40, 40, 45, 45, 41, 40, 41, 41, 48, 43, 40, 40, 45, 45];
  function music() {
    if (!on || C.state !== 'running') return; if (next < C.currentTime) next = C.currentTime + .05;
    while (next < C.currentTime + .3) { const i = step++ % 64; if (LEAD[i]) tone(hz(LEAD[i] + 12), next, .16, 'square', .02); if (i % 4 === 0) tone(hz(BASS[i / 4]), next, .28, 'triangle', .1); if (i % 8 === 0) hiss(next, .12, .2, 220); if (i % 4 === 2) hiss(next, .03, .05, 7000); next += .155 }
  }
  function unlock() {
    if (!on) return;
    if (!C) {
      try { C = new (window.AudioContext || window.webkitAudioContext)() } catch { return }
      out = C.createDynamicsCompressor(); out.connect(C.destination); noise = C.createBuffer(1, C.sampleRate * 2.5, C.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++)d[i] = Math.random() * 2 - 1;
      timer = setInterval(music, 100);
    }
    if (C.state !== 'running') C.resume().catch(() => { });
  }
  document.addEventListener('visibilitychange', () => { if (C) document.hidden ? C.suspend() : on && C.resume().catch(() => { }) });
  return {
    get on() { return on }, unlock, play(k, a = 0) { if (on && C) try { FX[k](C.currentTime + .01, a) } catch (e) { console.error(e) } },
    toggle() { on = !on; try { localStorage.setItem('gabu-snd', on ? '1' : '0') } catch { } on ? unlock() : C && C.suspend() }
  };
})();
