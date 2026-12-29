// 効果音とBGM。音声ファイルは使わず、その場で合成する。
const Snd = (() => {
  let C, out, noise, step = 0, next = 0, on = true;
  try { on = localStorage.getItem('yukemuri-snd') !== '0' } catch { }
  const hz = n => 440 * 2 ** ((n - 69) / 12);
  function tone(f, t, len, type = 'triangle', v = .15, to) {
    const o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len);
  }
  function hiss(t, len, v, f, to, type = 'lowpass') {
    const s = C.createBufferSource(), q = C.createBiquadFilter(), g = C.createGain(); s.buffer = noise; q.type = type; q.frequency.setValueAtTime(f, t); if (to) q.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(q).connect(g).connect(out); s.start(t, Math.random() * .4, len);
  }
  const run = (t, a, gap, len, type, v) => a.forEach((n, i) => tone(hz(n), t + i * gap, len, type, v));
  const pluck = (n, t, v) => { tone(hz(n), t, .5, 'triangle', v); tone(hz(n + 12), t, .16, 'sine', v * .5) };
  const drum = (t, v = .5) => { tone(130, t, .3, 'sine', v, 55); hiss(t, .06, v * .5, 900) };
  const FX = {
    tap: t => tone(740, t, .06, 'square', .05),
    dice: t => { let x = 0; for (let i = 0; i < 6; i++) { hiss(t + x, .05, .5, 2800 - i * 150); tone(220 + Math.random() * 140, t + x, .04, 'square', .06); x += .05 + i * .012 } },
    splash: t => { hiss(t, .5, .5, 3200, 400); run(t + .05, [84, 79, 88], .06, .12, 'sine', .12) },
    coin: (t, i) => run(t, [83 + i % 5, 88 + i % 5], .06, .25, 'square', .06),
    steal: t => { tone(260, t, .25, 'sawtooth', .09, 900); run(t + .2, [69, 64], .1, .18, 'square', .07) },
    miss: t => run(t, [67, 64], .14, .2, 'triangle', .14),
    drum: t => { drum(t, .8); drum(t + .16, .6); drum(t + .32, .9) },
    build: t => { [0, .14, .28].forEach(d => { hiss(t + d, .05, .7, 2400); tone(420, t + d, .05, 'square', .07) }); run(t + .42, [76, 81, 83], .06, .25, 'triangle', .2) },
    mark: t => { drum(t, .9); run(t + .1, [69, 74, 76, 81, 86], .1, .5, 'triangle', .2); hiss(t + .5, .8, .15, 6000, 9000, 'highpass') },
    turn: t => pluck(81, t, .14), again: t => run(t, [76, 81, 76, 88], .08, .2, 'square', .07),
    win: t => { [0, .3, .6, .75].forEach(d => drum(t + d, .8)); run(t, [69, 74, 76, 81, 76, 81, 86, 88], .15, .5, 'triangle', .22) },
    lose: t => run(t, [76, 74, 69, 64], .2, .4, 'triangle', .2), fire: t => { tone(500, t, .4, 'sine', .06, 1500); hiss(t + .42, .9, .5, 2600, 200) }
  };
  // 湯の町の曲。ヨナ抜き音階、8分音符×64
  const A = [69, 0, 72, 74, 76, 0, 74, 72, 69, 0, 67, 0, 64, 0, 0, 0, 67, 0, 69, 72, 74, 0, 72, 69, 72, 0, 74, 0, 76, 0, 0, 0, 81, 0, 79, 76, 74, 0, 76, 0, 79, 0, 76, 74, 72, 0, 69, 0, 67, 69, 72, 0, 74, 72, 69, 0, 67, 0, 64, 67, 69, 0, 0, 0], D = [45, 52, 48, 55, 43, 50, 45, 52, 41, 48, 43, 50, 45, 52, 40, 45];
  function music() {
    if (!on || C.state !== 'running') return; if (next < C.currentTime) next = C.currentTime + .05;
    while (next < C.currentTime + .3) { const i = step++ % 64; if (A[i]) pluck(A[i], next, .05); if (i % 4 === 0) tone(hz(D[i / 4]), next, .45, 'triangle', .1); if (i % 8 === 4) drum(next, .1); if (i % 4 === 2) hiss(next, .03, .035, 7000); next += .2 }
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
    toggle() { on = !on; try { localStorage.setItem('yukemuri-snd', on ? '1' : '0') } catch { } on ? unlock() : C && C.suspend() }
  };
})();
