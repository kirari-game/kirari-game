// 効果音とBGM。すべてその場で合成(音声ファイルなし)。
const Snd = (() => {
  let C, out, noise, on = true;
  try { on = localStorage.getItem('dobon-snd') !== '0' } catch { }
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
    deal: t => { for (let i = 0; i < 10; i++) { tone(420 + i * 45, t + i * .05, .07, 'sine', .16, 620 + i * 45); hiss(t + i * .05, .04, .14, 3200, 900) } },
    pick: t => { tone(360, t, .12, 'sine', .28, 820); hiss(t, .08, .18, 900, 2600) },
    flip: (t, i) => { tone(520 + i * 70, t, .09, 'triangle', .22, 700 + i * 70); hiss(t, .05, .25, 4200, 1200) },
    jump: t => tone(300, t, .2, 'sine', .2, 900),
    land: (t, i) => { drum(t, .4, 190); tone(hz(72 + [0, 2, 4, 7, 9][i % 5]), t, .2, 'triangle', .2); hiss(t, .09, .22, 5200, 2200, 'highpass') },
    mine: t => run(t, [79, 84], .09, .22, 'triangle', .22),
    low: t => { tone(392, t, .16, 'triangle', .24, 330); tone(330, t + .17, .3, 'triangle', .24, 240) },
    crack: t => { for (const i of [0, .09, .15, .3, .34]) { hiss(t + i, .06, .75, 6500, 1800, 'highpass'); tone(1500 - i * 1800, t + i, .05, 'square', .07, 500) } drum(t + .34, .8, 110) },
    splash: (t, i) => { hiss(t, .55, .55, 1200 + i * 120, 300); hiss(t + .05, .4, .3, 5200, 1500, 'bandpass'); tone(260 + i * 30, t, .16, 'sine', .3, 80); tone(500 + i * 60, t + .12, .1, 'sine', .14, 1000) },
    drip: (t, i) => tone(760 + i % 6 * 70, t, .08, 'sine', .2, 1500 + i % 6 * 70),
    brr: t => { for (let i = 0; i < 7; i++) tone(i % 2 ? 230 : 262, t + i * .045, .05, 'square', .07) },
    rise: t => { tone(150, t, .4, 'sine', .3, 420); hiss(t, .35, .3, 500, 2400) },
    win: t => { for (const i of [0, .15, .3, .6]) drum(t + i, .5, 140); run(t, [74, 74, 74, 78, 81, 78, 81, 86], .13, .3, 'square', .1) },
    lose: t => run(t, [69, 67, 66, 62], .2, .35, 'triangle', .2)
  };
  function unlock() {
    if (!on) return;
    if (!C) {
      try { C = new (window.AudioContext || window.webkitAudioContext)() } catch { return }
      out = C.createDynamicsCompressor(); out.connect(C.destination); noise = C.createBuffer(1, C.sampleRate * 2, C.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++)d[i] = Math.random() * 2 - 1;
      Bgm.start(C, 'row-cards');
    }
    if (C.state !== 'running') C.resume().catch(() => { });
  }
  document.addEventListener('visibilitychange', () => { if (C) document.hidden ? C.suspend() : on && C.resume().catch(() => { }) });
  return {
    get on() { return on }, unlock, play(k, a = 0) { if (k === 'win' || k === 'lose') Bgm.duck(2800); if (on && C) try { FX[k](C.currentTime + .01, a) } catch (e) { console.error(e) } },
    toggle() { on = !on; try { localStorage.setItem('dobon-snd', on ? '1' : '0') } catch { } on ? unlock() : C && C.suspend() }
  };
})();
