// 効果音と洞くつの曲。すべてその場で合成(音声ファイルなし)。危険度が上がると曲が速くなり、鼓動が入る。
const Snd = (() => {
  let C, out, noise, step = 0, next = 0, on = true, heat = 0;
  try { on = localStorage.getItem('yokubari-snd') !== '0' } catch { }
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
  const FX = {
    tap: t => tone(520, t, .06, 'triangle', .2), step: t => { for (let i = 0; i < 3; i++) { hiss(t + i * .11, .06, .4, 900); tone(170 + i * 20, t + i * .11, .06, 'triangle', .2) } },
    flip: t => { hiss(t, .12, .35, 4000, 800); hiss(t + .16, .07, .7, 1500) },
    gem: (t, v) => run(t, [76, 79, 83, 88, 91, 95, 100].slice(0, 3 + Math.min(4, v / 4 | 0)), .06, .3, 'triangle', .24),
    crown: t => { run(t, [67, 71, 74, 79, 83, 86], .08, .35, 'square', .09); run(t + .5, [91, 95], .1, .6, 'triangle', .2) },
    mon: t => { tone(150, t, .5, 'sawtooth', .22, 62); hiss(t, .35, .4, 900, 200); run(t + .28, [51, 50], .16, .2, 'square', .1) },
    drum: t => { for (let i = 0; i < 9; i++) hiss(t + i * .055, .06, .15 + i * .04, 700 + i * 90) },
    leave: t => run(t, [72, 76, 79, 84], .07, .2, 'triangle', .24), cash: t => { run(t, [84, 88, 91, 96], .05, .22, 'square', .08); hiss(t, .06, .3, 6000) },
    bust: t => { hiss(t, 1.6, 1.2, 2400, 70); tone(210, t, .9, 'sawtooth', .35, 38); tone(120, t, 1.3, 'sine', .7, 28); run(t + .8, [60, 57, 54, 48], .15, .28, 'square', .1) },
    start: t => run(t, [60, 64, 67, 72], .1, .25, 'square', .1),
    win: t => run(t, [72, 72, 72, 76, 79, 76, 79, 84], .13, .32, 'square', .12), lose: t => run(t, [67, 65, 64, 60], .2, .35, 'triangle', .22)
  };
  const BASS = [45, 0, 0, 45, 0, 0, 48, 0, 43, 0, 0, 43, 0, 0, 47, 0, 41, 0, 0, 41, 0, 0, 45, 0, 40, 0, 0, 40, 0, 44, 47, 0], TOP = [0, 0, 76, 0, 0, 72, 0, 0, 0, 0, 74, 0, 71, 0, 0, 0, 0, 0, 72, 0, 0, 69, 0, 0, 0, 0, 71, 0, 68, 0, 64, 0];
  function music() {
    if (!on || C.state !== 'running') return; if (next < C.currentTime) next = C.currentTime + .05;
    while (next < C.currentTime + .3) {
      const i = step++ % 32; if (BASS[i]) tone(hz(BASS[i]), next, .3, 'triangle', .15); if (TOP[i]) { tone(hz(TOP[i]), next, .4, 'sine', .07); tone(hz(TOP[i]), next + .3, .3, 'sine', .025) }
      if (i % 4 === 2) hiss(next, .03, .06, 6000); if (heat > .08 && i % 8 < 2) tone(68, next, .14, 'sine', .3 + heat, 45);
      next += .19 - Math.min(.07, heat * .22);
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
    get on() { return on }, unlock, heat(x) { heat = x }, play(k, a = 0) { if (on && C) try { FX[k](C.currentTime + .01, a) } catch (e) { console.error(e) } },
    toggle() { on = !on; try { localStorage.setItem('yokubari-snd', on ? '1' : '0') } catch { } on ? unlock() : C && C.suspend() }
  };
})();
