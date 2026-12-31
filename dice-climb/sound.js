// 効果音とBGM。音声ファイルは使わず、その場で合成する。
const Snd = (() => {
  let C, out, noise, on = true;
  try { on = localStorage.getItem('yagi-snd') !== '0' } catch { }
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
  const bell = (t, n = 88, v = .1) => { tone(hz(n), t, .5, 'sine', v); tone(hz(n) * 2.76, t, .22, 'sine', v * .45) };
  const FX = {
    tap: t => tone(740, t, .06, 'square', .05),
    hop: (t, i) => { hiss(t, .04, .35, 1500 + i * 60); tone(hz(64 + Math.min(i, 13) * 1.5), t, .13, 'triangle', .2, hz(70 + Math.min(i, 13) * 1.5)); bell(t + .05, 90 + i % 3, .035) },
    leap: t => { tone(300, t, .28, 'triangle', .2, 1100); bell(t + .24, 95, .07) },
    pick: t => run(t, [76, 81], .06, .14, 'square', .06),
    save: t => { tone(900, t, .3, 'sawtooth', .06, 260); [0, .09, .18].forEach(d => hiss(t + .32 + d, .06, .5, 3200, 1600, 'bandpass')); run(t + .6, [76, 80, 83, 88], .07, .3, 'triangle', .2) },
    crack: t => { hiss(t, .25, .8, 900, 200); [0, .1, .17, .27].forEach(d => tone(110 + Math.random() * 50, t + d, .1, 'square', .09, 60)) },
    fall: t => { tone(880, t, .95, 'triangle', .2, 110); tone(700, t + .06, .95, 'sine', .12, 90); [.2, .45, .7].forEach((d, i) => tone(520 - i * 80, t + d, .12, 'sawtooth', .05, 400 - i * 60)) },
    thud: t => { tone(120, t, .25, 'sine', .55, 45); hiss(t, .16, .6, 700) },
    camp: t => { [0, .12, .24].forEach(d => hiss(t + d, .06, .28, 3000, 1500, 'bandpass')); run(t + .1, [71, 74, 78, 83], .1, .45, 'triangle', .17); bell(t + .5, 86, .09) },
    flag: t => { [0, .1, .2, .3].forEach((d, i) => tone(130 + i * 12, t + d, .1, 'sine', .4, 90)); run(t + .4, [69, 74, 78, 81, 86], .1, .5, 'triangle', .22); run(t + .9, [81, 86], .16, .6, 'square', .05); bell(t + 1.1, 93, .13); hiss(t + .9, .8, .14, 6000, 9000, 'highpass') },
    turn: t => { bell(t, 83, .1); bell(t + .13, 88, .1) },
    win: t => run(t, [69, 74, 78, 81, 78, 81, 86, 90], .15, .5, 'triangle', .24) || [0, .3, .6, .9, 1.05].forEach(d => bell(t + d, 86, .12)),
    lose: t => run(t, [78, 76, 73, 69], .2, .4, 'triangle', .2)
  };
  function unlock() {
    if (!on) return;
    if (!C) {
      try { C = new (window.AudioContext || window.webkitAudioContext)() } catch { return }
      out = C.createDynamicsCompressor(); out.connect(C.destination); noise = C.createBuffer(1, C.sampleRate * 2, C.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++)d[i] = Math.random() * 2 - 1;
      Bgm.start(C, 'dice-climb');
    }
    if (C.state !== 'running') C.resume().catch(() => { });
  }
  document.addEventListener('visibilitychange', () => { if (C) document.hidden ? C.suspend() : on && C.resume().catch(() => { }) });
  return {
    get on() { return on }, unlock, play(k, a = 0) { if (k === 'win' || k === 'lose') Bgm.duck(2800); if (on && C) try { FX[k](C.currentTime + .01, a) } catch (e) { console.error(e) } },
    toggle() { on = !on; try { localStorage.setItem('yagi-snd', on ? '1' : '0') } catch { } on ? unlock() : C && C.suspend() }
  };
})();
