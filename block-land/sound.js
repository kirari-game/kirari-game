// 効果音とBGM。すべてその場で合成(音声ファイルなし)。
const Snd = (() => {
  let C, out, noise, on = true;
  try { on = localStorage.getItem('block-snd') !== '0' } catch { }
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
  const boing = (t, f, v = .2) => { const o = C.createOscillator(), g = C.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f * .7, t); o.frequency.exponentialRampToValueAtTime(f * 1.5, t + .07); o.frequency.exponentialRampToValueAtTime(f, t + .2); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + .24); o.connect(g).connect(out); o.start(t); o.stop(t + .25) };
  const FX = {
    tap: t => tone(680, t, .05, 'triangle', .14),
    pick: (t, n) => boing(t, 620 - n * 55, .2),
    turn: t => { hiss(t, .07, .2, 1500, 4000); tone(440, t, .07, 'triangle', .13, 660) },
    snap: t => { tone(1180, t, .045, 'triangle', .2); tone(1770, t + .035, .06, 'triangle', .16) },
    bad: t => { tone(210, t, .1, 'triangle', .2, 160); tone(180, t + .1, .13, 'triangle', .2, 130) },
    put: (t, n) => { drum(t, .3 + n * .1, 210 - n * 18); hiss(t, .05, .4, 2600, 500); boing(t + .05, 520 - n * 50, .2) },
    link: (t, n) => { for (let i = 0; i < n; i++) tone(hz(76 + i * 4), t + i * .07, .13, 'triangle', .16) },
    star: (t, n) => run(t, [84, 88, 91, 96, 100].map(x => x + n), .055, .26, 'triangle', .17),
    out: t => { tone(330, t, .16, 'triangle', .2, 262); tone(247, t + .16, .32, 'triangle', .2, 165) },
    full: t => { run(t, [72, 76, 79, 84, 88, 91], .07, .3, 'square', .08); drum(t, .5) },
    mine: t => run(t, [79, 84], .09, .22, 'triangle', .22),
    count: (t, i) => tone(hz(72 + i * 2), t, .09, 'triangle', .18),
    win: t => { for (const i of [0, .15, .3, .6]) drum(t + i, .5, 140); run(t, [72, 76, 79, 76, 79, 84, 88, 91], .13, .3, 'square', .1) },
    lose: t => run(t, [67, 65, 64, 60], .2, .35, 'triangle', .2)
  };
  function unlock() {
    if (!on) return;
    if (!C) {
      try { C = new (window.AudioContext || window.webkitAudioContext)() } catch { return }
      out = C.createDynamicsCompressor(); out.connect(C.destination); noise = C.createBuffer(1, C.sampleRate * 2, C.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++)d[i] = Math.random() * 2 - 1;
      Bgm.start(C, 'block-land');
    }
    if (C.state !== 'running') C.resume().catch(() => { });
  }
  document.addEventListener('visibilitychange', () => { if (C) document.hidden ? C.suspend() : on && C.resume().catch(() => { }) });
  return {
    get on() { return on }, unlock, play(k, a = 0) { if (k === 'win' || k === 'lose') Bgm.duck(2800); if (on && C) try { FX[k](C.currentTime + .01, a) } catch (e) { console.error(e) } },
    toggle() { on = !on; try { localStorage.setItem('block-snd', on ? '1' : '0') } catch { } on ? unlock() : C && C.suspend() }
  };
})();
