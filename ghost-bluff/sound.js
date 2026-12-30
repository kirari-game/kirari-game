// 効果音とBGM。すべてその場で合成(音声ファイルなし)。
const Snd = (() => {
  let C, out, noise, on = true;
  try { on = localStorage.getItem('ghost-snd') !== '0' } catch { }
  const hz = n => 440 * 2 ** ((n - 69) / 12);
  function tone(f, t, len, type = 'square', v = .12, to) {
    const o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len);
  }
  function hiss(t, len, v, f, to, type = 'lowpass') {
    const s = C.createBufferSource(), q = C.createBiquadFilter(), g = C.createGain(); s.buffer = noise; q.type = type; q.frequency.setValueAtTime(f, t); if (to) q.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(q).connect(g).connect(out); s.start(t, Math.random() * .4, len);
  }
  // オバケの声: ふるえる音
  function woo(t, a, b, len, v) { const o = C.createOscillator(), l = C.createOscillator(), d = C.createGain(), g = C.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + len); l.frequency.value = 8; d.gain.value = a * .04; l.connect(d).connect(o.frequency); g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(v, t + len * .3); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g).connect(out); for (const x of [o, l]) { x.start(t); x.stop(t + len) } }
  const thud = (t, v = .5, f = 130) => { tone(f, t, .22, 'sine', v, f * .45); hiss(t, .05, v * .4, 1800) }, run = (t, a, gap, len, type, v) => a.forEach((n, i) => tone(hz(n), t + i * gap, len, type, v));
  const FX = {
    tap: t => tone(720, t, .05, 'triangle', .15), pick: t => woo(t, 420, 620, .2, .2), swap: t => { woo(t, 380, 640, .22, .18); woo(t + .06, 640, 380, .22, .14) }, hop: t => { woo(t, 300, 520, .24, .2); thud(t + .24, .3, 170) },
    set: t => run(t, [76, 79, 83], .07, .2, 'triangle', .2), go: t => { woo(t, 260, 700, .6, .25); run(t + .35, [64, 71, 76], .1, .4, 'triangle', .2) }, mine: t => run(t, [79, 83], .09, .22, 'triangle', .2),
    open: t => tone(180, t, .3, 'triangle', .22, 560), bite: t => { hiss(t, .09, .9, 3800, 500); thud(t, .7, 210) }, drum: t => { for (let i = 0; i < 12; i++) thud(t + i * .055, .1 + i * .02, 150) },
    sweet: t => { run(t, [79, 83, 86, 91, 95], .07, .4, 'triangle', .22); run(t + .1, [91, 95, 98], .1, .5, 'sine', .1) },
    hot: t => { tone(240, t, .5, 'sawtooth', .13, 900); hiss(t + .1, .9, .8, 500, 3200, 'bandpass'); hiss(t + .15, .8, .5, 1400, 200) },
    door: t => { woo(t, 300, 1300, .9, .28); run(t + .1, [76, 80, 83, 88, 92, 95], .09, .4, 'triangle', .16) }, warn: t => { tone(440, t, .14, 'square', .07); tone(440, t + .2, .14, 'square', .07) },
    win: t => { for (const i of [0, .15, .3, .6]) thud(t + i, .5, 140); run(t, [71, 71, 71, 76, 80, 76, 80, 88], .13, .3, 'square', .09) }, lose: t => { run(t, [67, 66, 64, 59], .2, .35, 'triangle', .2); woo(t + .8, 400, 180, .8, .2) }
  };
  function unlock() {
    if (!on) return;
    if (!C) {
      try { C = new (window.AudioContext || window.webkitAudioContext)() } catch { return }
      out = C.createDynamicsCompressor(); out.connect(C.destination); noise = C.createBuffer(1, C.sampleRate * 2, C.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++)d[i] = Math.random() * 2 - 1;
      Bgm.start(C, 'ghost-bluff');
    }
    if (C.state !== 'running') C.resume().catch(() => { });
  }
  document.addEventListener('visibilitychange', () => { if (C) document.hidden ? C.suspend() : on && C.resume().catch(() => { }) });
  return {
    get on() { return on }, unlock, play(k) { if (k === 'win' || k === 'lose') Bgm.duck(2600); if (on && C) try { FX[k](C.currentTime + .01) } catch (e) { console.error(e) } },
    toggle() { on = !on; try { localStorage.setItem('ghost-snd', on ? '1' : '0') } catch { } on ? unlock() : C && C.suspend() }
  };
})();
