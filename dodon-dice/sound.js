// 効果音とお祭りの曲。すべてその場で合成(音声ファイルなし)。
const Snd = (() => {
  let C, out, noise, step = 0, next = 0, on = true;
  try { on = localStorage.getItem('dodon-snd') !== '0' } catch { }
  const hz = n => 440 * 2 ** ((n - 69) / 12);
  function tone(f, t, len, type = 'square', v = .12, to) {
    const o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len);
  }
  function hiss(t, len, v, f, to, type = 'lowpass') {
    const s = C.createBufferSource(), q = C.createBiquadFilter(), g = C.createGain(); s.buffer = noise; q.type = type; q.frequency.setValueAtTime(f, t); if (to) q.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(q).connect(g).connect(out); s.start(t, Math.random() * .4, len);
  }
  const run = (t, a, gap, len, type, v) => a.forEach((n, i) => tone(hz(n), t + i * gap, len, type, v));
  const taiko = (t, v = .5) => { tone(150, t, .3, 'sine', v, 48); hiss(t, .06, v * .5, 900) };
  const FX = {
    tap: t => tone(640, t, .06, 'square', .06),
    keep: t => run(t, [76, 83], .05, .09, 'triangle', .22), free: t => run(t, [76, 69], .05, .09, 'triangle', .18),
    dice: (t, n) => { let x = 0; for (let i = 0; i < 6 + n; i++) { hiss(t + x, .05, .5, 2800 - i * 120); tone(190 + Math.random() * 140, t + x, .04, 'square', .06); x += .04 + i * .011 } },
    lock: t => { taiko(t); taiko(t + .14, .7) },
    rise: t => tone(500, t, .55, 'sine', .07, 2100),
    boom: (t, p) => { hiss(t, .5 + p * .9, .5 + p * .7, 1800, 80); tone(120, t, .5 + p * .5, 'sine', .4 + p * .5, 32); for (let i = 0; i < 6 + p * 16; i++) hiss(t + .25 + Math.random() * (.4 + p), .03, .1, 4000, 0, 'highpass') },
    fizz: t => { hiss(t, .35, .25, 900, 200); tone(300, t, .3, 'triangle', .1, 120) },
    step: (t, i) => tone(hz([60, 62, 65, 67, 69][i % 5] + 12), t, .08, 'triangle', .2),
    prize: t => run(t, [79, 84, 88, 91], .07, .3, 'square', .1),
    yacht: t => { run(t, [72, 76, 79, 84, 88, 91, 96], .08, .5, 'square', .1); for (let i = 0; i < 6; i++) taiko(t + i * .1, .6) },
    warn: t => run(t, [76, 76], .15, .1, 'square', .09),
    win: t => { run(t, [72, 72, 74, 76, 0, 76, 79, 81, 84], .13, .3, 'square', .11); for (let i = 0; i < 9; i++) taiko(t + i * .13, .45) }, lose: t => run(t, [69, 67, 64, 62, 60], .18, .35, 'triangle', .2)
  };
  // 祭りばやし風(ヨナ抜き音階、16拍×4小節)
  const LEAD = [81, 0, 79, 81, 84, 0, 81, 0, 79, 0, 76, 79, 81, 0, 0, 0, 76, 0, 74, 76, 79, 0, 76, 0, 74, 0, 72, 74, 76, 0, 0, 0, 81, 0, 84, 86, 88, 0, 86, 84, 81, 0, 79, 81, 84, 0, 0, 0, 79, 81, 79, 76, 74, 0, 76, 0, 72, 0, 74, 72, 69, 0, 0, 0];
  const DRUM = 'D..dD.d.D..dD.dd';
  function music() {
    if (!on || C.state !== 'running') return; if (next < C.currentTime) next = C.currentTime + .05;
    while (next < C.currentTime + .3) {
      const i = step++ % 128, n = i < 64 ? LEAD[i] : 0; if (n) { tone(hz(n), next, .16, 'triangle', .05); tone(hz(n) * 2.005, next, .1, 'sine', .015) }
      const d = DRUM[i % 16]; if (d === 'D') taiko(next, .11); if (d === 'd') tone(900, next, .03, 'square', .012); if (i % 8 === 4) tone(2600, next, .12, 'sine', .015); next += .15;
    }
  }
  function unlock() {
    if (!on) return;
    if (!C) {
      try { C = new (window.AudioContext || window.webkitAudioContext)() } catch { return }
      out = C.createDynamicsCompressor(); out.connect(C.destination); noise = C.createBuffer(1, C.sampleRate * 2.5, C.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++)d[i] = Math.random() * 2 - 1;
      setInterval(music, 100);
    }
    if (C.state !== 'running') C.resume().catch(() => { });
  }
  document.addEventListener('visibilitychange', () => { if (C) document.hidden ? C.suspend() : on && C.resume().catch(() => { }) });
  return {
    get on() { return on }, unlock, play(k, a = 0) { if (on && C) try { FX[k](C.currentTime + .01, a) } catch (e) { console.error(e) } },
    toggle() { on = !on; try { localStorage.setItem('dodon-snd', on ? '1' : '0') } catch { } on ? unlock() : C && C.suspend() }
  };
})();
