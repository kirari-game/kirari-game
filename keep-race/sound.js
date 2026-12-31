// 効果音とBGM。すべてその場で合成(音声ファイルなし)。
const Snd = (() => {
  let C, out, noise, on = true;
  try { on = localStorage.getItem('keeprace-snd') !== '0' } catch { }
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
    tick: (t, i) => tone(520 + i * 45, t, .05, 'triangle', .16),
    pick: t => run(t, [76, 83], .06, .2, 'triangle', .24),
    hop: (t, i) => { tone(230 + i * 46, t, .12, 'triangle', .26, 480 + i * 60); hiss(t + .13, .05, .3, 1500, 400) },
    stack: t => { tone(420, t, .1, 'sine', .4, 190); tone(700, t + .07, .14, 'sine', .2, 1100) },
    nap: t => { tone(300, t, .5, 'sine', .22, 170); tone(280, t + .6, .5, 'sine', .18, 150) },
    boing: t => { tone(180, t, .34, 'triangle', .4, 760); tone(360, t + .05, .3, 'sine', .2, 1300) },
    splat: t => { hiss(t, .3, .8, 900, 180); tone(190, t, .28, 'sine', .4, 70) },
    paper: t => { hiss(t, .1, .4, 2200, 5200); tone(620, t + .05, .08, 'triangle', .14) },
    put: t => { drum(t, .45, 160); tone(500, t + .05, .12, 'triangle', .16) },
    coin: (t, i) => { for (const [k, n] of [96, 103].entries()) tone(hz(n + i), t + k * .06, .22, 'triangle', .14) },
    miss: t => tone(240, t, .24, 'sawtooth', .08, 150),
    bell: t => { for (const i of [0, .16, .32]) { tone(1250, t + i, .5, 'triangle', .13); tone(1876, t + i, .4, 'sine', .08) } },
    start: t => { run(t, [67, 72, 76, 79, 76, 79, 84], .11, .24, 'sawtooth', .07); drum(t + .66, .5, 140) },
    roll: t => { for (let i = 0; i < 16; i++) drum(t + i * .055, .1 + i * .016, 170) },
    goal: t => { drum(t, .8, 150); hiss(t, 1.6, .5, 900, 2600, 'bandpass'); run(t, [72, 76, 79, 84, 79, 84, 88], .1, .3, 'square', .1) },
    mine: t => run(t, [79, 84], .09, .22, 'triangle', .22),
    win: t => { for (const i of [0, .15, .3, .6]) drum(t + i, .5, 140); run(t, [72, 72, 72, 76, 79, 76, 79, 84], .13, .3, 'square', .1) },
    lose: t => run(t, [67, 65, 64, 60], .2, .35, 'triangle', .2)
  };
  function unlock() {
    if (!on) return;
    if (!C) {
      try { C = new (window.AudioContext || window.webkitAudioContext)() } catch { return }
      out = C.createDynamicsCompressor(); out.connect(C.destination); noise = C.createBuffer(1, C.sampleRate * 2, C.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++)d[i] = Math.random() * 2 - 1;
      Bgm.start(C, 'keep-race');
    }
    if (C.state !== 'running') C.resume().catch(() => { });
  }
  document.addEventListener('visibilitychange', () => { if (C) document.hidden ? C.suspend() : on && C.resume().catch(() => { }) });
  return {
    get on() { return on }, unlock, play(k, a = 0) { if (k === 'win' || k === 'lose') Bgm.duck(2800); if (on && C) try { FX[k](C.currentTime + .01, a) } catch (e) { console.error(e) } },
    toggle() { on = !on; try { localStorage.setItem('keeprace-snd', on ? '1' : '0') } catch { } on ? unlock() : C && C.suspend() }
  };
})();
