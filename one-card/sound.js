// 効果音とBGM。すべてその場で合成(音声ファイルなし)。
const Snd = (() => {
  let C, out, noise, on = true;
  try { on = localStorage.getItem('onecard-snd') !== '0' } catch { }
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
    deal: t => { for (let i = 0; i < 5; i++) hiss(t + i * .09, .06, .32, 3600, 900) },
    draw: t => { hiss(t, .1, .34, 1400, 4600); tone(520, t + .05, .07, 'triangle', .1, 700) },
    flip: (t, i) => { hiss(t, .06, .45, 5200, 1200); tone(300 + i * 60, t + .02, .06, 'triangle', .16) },
    put: t => { hiss(t, .05, .4, 2600, 700); drum(t, .3, 170) },
    say: t => { run(t, [67, 71, 74], .06, .14, 'triangle', .2); drum(t, .25, 180) },
    wob: t => { for (let i = 0; i < 5; i++) tone(230 + (i % 2) * 70, t + i * .13, .12, 'triangle', .16) },
    miss: t => { tone(420, t, .16, 'triangle', .2, 300); tone(300, t + .17, .3, 'triangle', .2, 170) },
    whip: t => { hiss(t, .32, .75, 500, 6000, 'bandpass'); drum(t + .02, .8, 200); tone(300, t, .35, 'sawtooth', .07, 1200) },
    out: t => { run(t, [72, 70, 67, 60], .11, .24, 'square', .07); drum(t + .33, .5, 90) },
    peek: t => { tone(500, t, .5, 'sine', .2, 1250); run(t + .45, [88, 91], .09, .2, 'triangle', .16) },
    clash: t => { drum(t, .9, 190); hiss(t, .22, .6, 6000, 900); run(t, [55, 62], .02, .3, 'sawtooth', .07) },
    roll: t => { for (let i = 0; i < 16; i++) drum(t + i * .055, .1 + i * .016, 170) },
    safe: t => run(t, [72, 76, 79, 84], .06, .3, 'sine', .22),
    boom: t => { drum(t, 1, 120); hiss(t, .5, .9, 2600, 120); tone(140, t, .4, 'sawtooth', .13, 40) },
    swap: t => { tone(400, t, .28, 'sine', .22, 900); tone(900, t + .16, .28, 'sine', .22, 400); hiss(t, .4, .3, 900, 4000, 'bandpass') },
    spin: t => { for (let i = 0; i < 6; i++) tone(360 + i * 90, t + i * .09, .12, 'triangle', .18, 520 + i * 90); hiss(t, .6, .35, 700, 4600, 'bandpass') },
    flag: t => run(t, [79, 79, 84], .09, .15, 'triangle', .2),
    coin: t => { for (const [i, n] of [96, 101, 96, 103].entries()) tone(hz(n), t + i * .07, .22, 'triangle', .13) },
    mine: t => run(t, [79, 84], .09, .22, 'triangle', .22),
    round: t => { drum(t, .5, 140); run(t, [72, 76, 79, 84], .09, .3, 'triangle', .24) },
    win: t => { for (const i of [0, .15, .3, .6]) drum(t + i, .5, 140); run(t, [72, 72, 72, 76, 79, 76, 79, 84], .13, .3, 'square', .1) },
    lose: t => run(t, [67, 65, 64, 60], .2, .35, 'triangle', .2)
  };
  function unlock() {
    if (!on) return;
    if (!C) {
      try { C = new (window.AudioContext || window.webkitAudioContext)() } catch { return }
      out = C.createDynamicsCompressor(); out.connect(C.destination); noise = C.createBuffer(1, C.sampleRate * 2, C.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++)d[i] = Math.random() * 2 - 1;
      Bgm.start(C, 'one-card');
    }
    if (C.state !== 'running') C.resume().catch(() => { });
  }
  document.addEventListener('visibilitychange', () => { if (C) document.hidden ? C.suspend() : on && C.resume().catch(() => { }) });
  return {
    get on() { return on }, unlock, play(k, a = 0) { if (k === 'win' || k === 'lose') Bgm.duck(2800); if (on && C) try { FX[k](C.currentTime + .01, a) } catch (e) { console.error(e) } },
    toggle() { on = !on; try { localStorage.setItem('onecard-snd', on ? '1' : '0') } catch { } on ? unlock() : C && C.suspend() }
  };
})();
