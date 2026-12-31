// 効果音とBGM。すべてその場で合成(音声ファイルなし)。
const Snd = (() => {
  let C, out, noise, on = true;
  try { on = localStorage.getItem('tile-town-snd') !== '0' } catch { }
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
    tap: t => tone(720, t, .05, 'triangle', .14),
    pick: t => { hiss(t, .07, .25, 2600, 5200); run(t, [76, 81], .05, .12, 'triangle', .16) },
    turn: t => { hiss(t, .08, .3, 1800, 4200); tone(420, t, .09, 'triangle', .16, 640) },
    fly: t => hiss(t, .26, .22, 700, 3600, 'bandpass'),
    put: t => { drum(t, .6, 190); hiss(t, .07, .5, 3400, 700); hiss(t + .05, .05, .2, 5200, 2000) },
    gum: t => { tone(210, t, .16, 'sine', .4, 520); tone(560, t + .09, .14, 'triangle', .14, 420) },
    candy: (t, i) => run(t, [91 + i * 2, 96 + i * 2], .06, .2, 'triangle', .13),
    cell: (t, i) => { const n = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96][Math.min(i, 10)]; tone(hz(n), t, .3, 'triangle', .22); tone(hz(n + 12), t, .14, 'sine', .08) },
    done: t => { drum(t, .5, 140); run(t, [72, 76, 79, 84], .06, .5, 'triangle', .2); hiss(t, .4, .22, 6000, 9000, 'highpass') },
    pt: t => run(t, [84, 88], .06, .22, 'triangle', .18), miss: t => run(t, [67, 64], .1, .2, 'triangle', .14),
    mine: t => run(t, [79, 84], .09, .22, 'triangle', .22),
    end: t => { for (let i = 0; i < 12; i++) drum(t + i * .06, .12 + i * .03, 170) },
    win: t => { for (const i of [0, .15, .3, .6]) drum(t + i, .5, 140); run(t, [72, 76, 79, 84, 79, 84, 88], .13, .32, 'square', .09) },
    lose: t => run(t, [67, 65, 64, 60], .2, .35, 'triangle', .2)
  };
  function unlock() {
    if (!on) return;
    if (!C) {
      try { C = new (window.AudioContext || window.webkitAudioContext)() } catch { return }
      out = C.createDynamicsCompressor(); out.connect(C.destination); noise = C.createBuffer(1, C.sampleRate * 2, C.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++)d[i] = Math.random() * 2 - 1;
      Bgm.start(C, 'tile-town');
    }
    if (C.state !== 'running') C.resume().catch(() => { });
  }
  document.addEventListener('visibilitychange', () => { if (C) document.hidden ? C.suspend() : on && C.resume().catch(() => { }) });
  return {
    get on() { return on }, unlock, play(k, a = 0) { if (k === 'win' || k === 'lose') Bgm.duck(2800); if (on && C) try { FX[k](C.currentTime + .01, a) } catch (e) { console.error(e) } },
    toggle() { on = !on; try { localStorage.setItem('tile-town-snd', on ? '1' : '0') } catch { } on ? unlock() : C && C.suspend() }
  };
})();
