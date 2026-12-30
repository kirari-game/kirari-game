// 効果音とBGM。すべてその場で合成(音声ファイルなし)。
const Snd = (() => {
  let C, out, noise, on = true;
  try { on = localStorage.getItem('doron-snd') !== '0' } catch { }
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
    deal: t => { for (let i = 0; i < 8; i++) hiss(t + i * .075, .06, .32, 3600, 900) },
    slide: t => { hiss(t, .12, .35, 1200, 4200) },
    flip: (t, i) => { hiss(t, .06, .45, 5200, 1200); tone(300 + i * 40, t + .02, .06, 'triangle', .16) },
    hit: (t, i) => { drum(t, .4, 170); run(t, [72 + i * 3, 79 + i * 3], .05, .28, 'triangle', .22) },
    doron: t => { hiss(t, .5, .7, 700, 5200, 'bandpass'); hiss(t + .02, .35, .5, 3000, 300); run(t + .05, [67, 71, 74, 79, 83, 86], .035, .22, 'triangle', .16); drum(t, .5, 120) },
    say: t => { run(t, [69, 74], .07, .14, 'triangle', .22); drum(t, .25, 180) },
    lie: t => { drum(t, .9, 190); drum(t + .11, .9, 150); hiss(t, .25, .6, 6000, 800); tone(520, t, .3, 'sawtooth', .09, 260) },
    roll: t => { for (let i = 0; i < 16; i++) { drum(t + i * .055, .1 + i * .016, 170); } },
    yes: t => run(t, [76, 79, 84, 88], .08, .34, 'triangle', .24),
    no: t => { tone(330, t, .22, 'sawtooth', .1, 220); tone(262, t + .2, .5, 'sawtooth', .11, 130); drum(t + .2, .6, 90) },
    coin: t => { for (const [i, n] of [96, 101, 96, 103].entries()) tone(hz(n), t + i * .07, .22, 'triangle', .13) },
    mine: t => run(t, [79, 84], .09, .22, 'triangle', .22),
    win: t => { for (const i of [0, .15, .3, .6]) drum(t + i, .5, 140); run(t, [72, 72, 72, 76, 79, 76, 79, 84], .13, .3, 'square', .1) },
    lose: t => run(t, [67, 65, 64, 60], .2, .35, 'triangle', .2)
  };
  function unlock() {
    if (!on) return;
    if (!C) {
      try { C = new (window.AudioContext || window.webkitAudioContext)() } catch { return }
      out = C.createDynamicsCompressor(); out.connect(C.destination); noise = C.createBuffer(1, C.sampleRate * 2, C.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++)d[i] = Math.random() * 2 - 1;
      Bgm.start(C, 'doron-trump');
    }
    if (C.state !== 'running') C.resume().catch(() => { });
  }
  document.addEventListener('visibilitychange', () => { if (C) document.hidden ? C.suspend() : on && C.resume().catch(() => { }) });
  return {
    get on() { return on }, unlock, play(k, a = 0) { if (k === 'win' || k === 'lose') Bgm.duck(2800); if (on && C) try { FX[k](C.currentTime + .01, a) } catch (e) { console.error(e) } },
    toggle() { on = !on; try { localStorage.setItem('doron-snd', on ? '1' : '0') } catch { } on ? unlock() : C && C.suspend() }
  };
})();
