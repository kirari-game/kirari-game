// 効果音とBGM。すべてその場で合成(音声ファイルなし)。
const Snd = (() => {
  let C, out, noise, timer, step = 0, next = 0, on = true;
  try { on = localStorage.getItem('bakekurabe-snd') !== '0' } catch { }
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
    tap: t => tone(520, t, .06, 'triangle', .2),
    shake: t => { for (let i = 0; i < 11; i++) { const x = i * .085; hiss(t + x, .05, .5, 2400 + Math.random() * 1500); tone(240 + Math.random() * 200, t + x, .04, 'triangle', .2) } },
    cup: t => { hiss(t, .1, .7, 900); tone(170, t, .14, 'triangle', .4, 90) },
    hop: (t, i) => tone(330 + i * 30, t, .11, 'triangle', .26, 520 + i * 30), stone: t => { tone(880, t, .07, 'triangle', .3, 600); hiss(t, .04, .4, 3000) },
    say: (t, i) => run(t, [62 + i % 5, 67 + i % 5], .07, .08, 'triangle', .22), turn: t => run(t, [74, 81], .11, .3, 'triangle', .22),
    lie: t => { hiss(t, .25, .7, 3200, 300); run(t, [58, 57], .13, .28, 'sawtooth', .17); tone(90, t, .5, 'sine', .6, 45) },
    fit: t => { hiss(t, .2, .4, 6000); run(t, [70, 74, 79], .08, .25, 'triangle', .25) },
    lift: t => tone(260, t, .2, 'triangle', .2, 720), count: (t, i) => { tone(hz(62 + i), t, .16, 'triangle', .3); hiss(t, .03, .25, 5000) },
    good: t => run(t, [74, 79, 81, 86], .09, .3, 'triangle', .26), bad: t => run(t, [67, 63, 62, 55], .14, .3, 'triangle', .26),
    puff: t => { hiss(t, .5, .5, 4200, 250); tone(420, t, .4, 'sine', .15, 110) }, out: t => { hiss(t, .9, .8, 1200, 80); run(t, [62, 57, 51, 45], .13, .3, 'sawtooth', .1) },
    win: t => run(t, [74, 74, 79, 81, 82, 81, 86], .14, .4, 'triangle', .28), lose: t => run(t, [70, 69, 67, 62], .22, .45, 'triangle', .22)
  };
  // 夕暮れの曲(都節音階、16拍×4小節)
  const LEAD = [74, 0, 0, 75, 74, 0, 70, 0, 69, 0, 0, 0, 67, 0, 69, 0, 70, 0, 69, 0, 67, 0, 63, 0, 62, 0, 0, 0, 0, 0, 0, 0, 62, 0, 67, 0, 69, 0, 70, 0, 74, 0, 0, 0, 75, 0, 74, 0, 70, 0, 74, 70, 69, 0, 67, 0, 69, 0, 0, 0, 0, 0, 0, 0], BASS = [43, 50, 43, 50, 39, 46, 38, 45, 43, 50, 46, 53, 39, 46, 38, 38];
  function music() {
    if (!on || C.state !== 'running') return; if (next < C.currentTime) next = C.currentTime + .05;
    while (next < C.currentTime + .3) { const i = step++ % 64; if (LEAD[i]) tone(hz(LEAD[i]), next, .5, 'triangle', .05); if (i % 4 === 0) tone(hz(BASS[i / 4]), next, .6, 'sine', .11); if (i % 4 === 2) hiss(next, .03, .035, 7000); next += .19 }
  }
  function unlock() {
    if (!on) return;
    if (!C) {
      try { C = new (window.AudioContext || window.webkitAudioContext)() } catch { return }
      out = C.createDynamicsCompressor(); out.connect(C.destination); noise = C.createBuffer(1, C.sampleRate * 2.5, C.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++)d[i] = Math.random() * 2 - 1;
      timer = setInterval(music, 100);
    }
    if (C.state !== 'running') C.resume().catch(() => { });
  }
  document.addEventListener('visibilitychange', () => { if (C) document.hidden ? C.suspend() : on && C.resume().catch(() => { }) });
  return {
    get on() { return on }, unlock, play(k, a = 0) { if (on && C) try { FX[k](C.currentTime + .01, a) } catch (e) { console.error(e) } },
    toggle() { on = !on; try { localStorage.setItem('bakekurabe-snd', on ? '1' : '0') } catch { } on ? unlock() : C && C.suspend() }
  };
})();
