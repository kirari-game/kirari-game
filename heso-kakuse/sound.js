// 効果音とBGM。すべてその場で合成(音声ファイルなし)。
const Snd = (() => {
  let C, out, noise, step = 0, next = 0, on = true;
  try { on = localStorage.getItem('heso-snd') !== '0' } catch { }
  const hz = n => 440 * 2 ** ((n - 69) / 12);
  function tone(f, t, len, type = 'square', v = .12, to) {
    const o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len);
  }
  function hiss(t, len, v, f, to, type = 'lowpass') {
    const s = C.createBufferSource(), q = C.createBiquadFilter(), g = C.createGain(); s.buffer = noise; q.type = type; q.frequency.setValueAtTime(f, t); if (to) q.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(q).connect(g).connect(out); s.start(t, Math.random() * .4, len);
  }
  const drum = (t, v = .5, f = 130) => { tone(f, t, .28, 'sine', v, f * .45); hiss(t, .05, v * .5, 1800) };
  const run = (t, a, gap, len, type, v) => a.forEach((n, i) => tone(hz(n), t + i * gap, len, type, v));
  const FX = {
    tap: t => tone(680, t, .05, 'triangle', .14),
    deal: t => { for (let i = 0; i < 7; i++) hiss(t + i * .07, .06, .3, 3500, 900) },
    card: t => { hiss(t, .09, .5, 4200, 900); drum(t + .05, .3, 190) },
    draw: t => { hiss(t, .12, .35, 1200, 4200) },
    step: (t, i) => { drum(t, .28, 110 + i * 14); hiss(t, .14, .08, 400, 900) },
    zap: t => { hiss(t, .12, 1.1, 9000, 2500, 'highpass'); hiss(t + .05, 1.3, 1.1, 2600, 80); tone(1800, t, .16, 'sawtooth', .16, 90); tone(95, t + .05, .9, 'sine', .7, 30) },
    block: t => { run(t, [88, 93, 100], .06, .4, 'triangle', .2); hiss(t, .1, .3, 5000) },
    dice: t => { let x = 0; for (let i = 0; i < 9; i++) { hiss(t + x, .05, .5, 2600 - i * 120); tone(180 + Math.random() * 120, t + x, .04, 'square', .06); x += .045 + i * .012 } },
    turn: t => { hiss(t, .5, .4, 500, 3500, 'bandpass'); tone(300, t, .4, 'triangle', .15, 900) },
    teru: t => run(t, [76, 79, 83, 88], .08, .3, 'triangle', .2),
    niji: t => run(t, [60, 64, 67, 72, 76, 79, 84], .055, .3, 'triangle', .16),
    mine: t => run(t, [79, 84], .09, .22, 'triangle', .22),
    alarm: t => { run(t, [84, 79, 84, 79, 84, 79], .1, .1, 'square', .1) },
    hide: t => { drum(t, .6, 150); drum(t + .12, .6, 190); run(t + .1, [79, 84], .08, .2, 'square', .08) },
    win: t => { for (const i of [0, .15, .3, .6]) drum(t + i, .5, 140); run(t, [72, 72, 72, 76, 79, 76, 79, 84], .13, .3, 'square', .1) },
    lose: t => run(t, [67, 65, 64, 60], .2, .35, 'triangle', .2)
  };
  // 夏まつりのおはやし風(ヨナ抜き、16拍×4小節)
  const LEAD = [74, 0, 76, 0, 79, 79, 76, 0, 74, 0, 72, 74, 76, 0, 0, 0, 81, 0, 79, 0, 76, 79, 76, 0, 74, 72, 69, 72, 74, 0, 0, 0, 74, 0, 76, 0, 79, 79, 81, 0, 84, 0, 81, 79, 81, 0, 0, 0, 79, 0, 76, 74, 76, 0, 74, 72, 69, 0, 67, 69, 72, 0, 0, 0], BASS = [48, 48, 55, 48, 45, 45, 52, 50, 48, 48, 53, 53, 55, 50, 45, 48];
  function music() {
    if (!on || C.state !== 'running') return; if (next < C.currentTime) next = C.currentTime + .05;
    while (next < C.currentTime + .3) {
      const i = step++ % 64; if (LEAD[i]) { tone(hz(LEAD[i] + 12), next, .16, 'triangle', .035); tone(hz(LEAD[i]), next, .12, 'square', .008) }
      if (i % 4 === 0) tone(hz(BASS[i / 4]), next, .26, 'triangle', .08); if ([0, 6, 8, 11].includes(i % 16)) drum(next, .1, 120); if (i % 4 === 2) hiss(next, .03, .035, 7000); next += .14;
    }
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
    toggle() { on = !on; try { localStorage.setItem('heso-snd', on ? '1' : '0') } catch { } on ? unlock() : C && C.suspend() }
  };
})();
