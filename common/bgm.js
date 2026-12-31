// ゲームごとのBGM (全ゲーム共通)。曲はすべてオリジナルで、楽譜をその場で演奏する (音声ファイルなし)。
//   Bgm.start(AudioContext, 曲名)  鳴らし始める。音なし (contextが止まっている) の間は進まない
//   Bgm.heat(0〜1)  盛り上げる: 打楽器が増え、少し速くなる
//   Bgm.toggle()  BGMだけを消す/戻す。設定は全ゲーム共通で、広場の「♪」ボタンと連動する
//   Bgm.clack(強さ0〜1)  サイコロが当たる音
// 楽譜: 音名/長さ (16分音符いくつぶんか。省略は2)、r=休み、|=小節の区切り。BGMを足すときは SONGS に1つ足す。
const Bgm = (() => {
  const KEY = 'hiroba-bgm', get = () => { try { return localStorage.getItem(KEY) !== '0' } catch { return true } };
  let C = null, song = null, name = '', bus, wet, noise, pos = 0, next = 0, timer = 0, on = get(), heat = 0, cur = 0;
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, Q = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 10], m7: [0, 3, 10], M7: [0, 4, 11], 6: [0, 4, 9] };
  const midi = s => { const m = /^([A-G])([#b]?)(\d)$/.exec(s); return NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] ? -1 : 0) + 12 * (+m[3] + 1) }, hz = n => 440 * 2 ** ((n - 69) / 12);
  const chord = s => { const m = /^([A-G])([#b]?)(.*)$/.exec(s), r = NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] ? -1 : 0); return { r, q: Q[m[3]] } };

  const SONGS = {
    hiroba: {
      bpm: 112, vol: 1.15, swing: .1, lead: 'mallet', lead2: 'flute', comp: 'pluck', bass: '1..1..5.1..1.35.', stab: '..x..x....x..x..', order: 'AAB',
      drum: { k: 'x.....x.x.....x.', w: '..x..x....x..x..', s: '....r.......r...', h: 'x.x.x.x.x.x.x.x.' },
      A: ['C Am7 Dm7 G7 C Am7 Dm7,G7 C', 'E5/3 G5/3 E5 C5/4 D5 E5 | A4/3 C5/3 E5 D5/4 C5/4 | F5/3 A5/3 F5 D5/4 E5 F5 | G5/6 F5 D5/4 B4/4 | E5/3 G5/3 E5 C5/4 D5 E5 | A4/3 C5/3 E5 D5/4 C5/4 | F5/3 E5/3 D5 B4/4 D5 F5 | E5/3 D5/3 C5 C5/6 r'],
      B: ['F G Em Am Dm G C C', 'A5/4 F5 A5 C6/4 A5/4 | B5/3 A5/3 G5 D5/6 r | G5/3 F5/3 E5 B4/6 r | C5 D5 E5 A5/4 G5 E5/4 | F5/3 E5/3 F5 A5/4 F5/4 | G5/3 F5/3 D5 B4/4 D5/4 | C5/8 r/4 G4 B4 | C5/4 E5/4 G5/4 r/4']
    },
    'row-cards': { // 氷の上のペンギン行進
      bpm: 120, vol: 1.05, swing: .16, lead: 'mallet', lead2: 'flute', comp: 'pluck', bass: '1...5...1...5.3.', stab: '..x...x...x...x.', order: 'AAB',
      drum: { k: 'x.......x.......', r: '....x.......x...', h: '..x...x...x...x.', w: 'x..x......x..x..' },
      A: ['D Bm G A D Bm Em,A D', 'F#5/3 A5/1 F#5 D5 A4/4 D5/4 | B4 D5 F#5 D5 B4/4 r/4 | G5/3 B5/1 G5 D5 B4/4 D5/4 | E5 C#5 E5 A5 G5/4 E5/4 | F#5/3 A5/1 F#5 D5 A4/4 D5/4 | F#5 B5 A5 F#5 D5/4 B4/4 | E5 G5 B5 G5 A5 G5 E5 C#5 | D5/4 A4 D5 D5/4 r/4'],
      B: ['G A F#m Bm G A D A7', 'B5/6 A5 G5/4 D5/4 | A5/6 G5 E5/4 C#5/4 | F#5 A5 C#6/4 A5/4 F#5/4 | D5 F#5 B5/4 F#5/6 r | B5 r B5 A5 G5 A5 B5/4 | C#6 r C#6 B5 A5 B5 C#6/4 | D6/4 A5 F#5 D5/4 F#5/4 | E5/4 G5/4 A5/4 r/4']
    },
    'kaiju-gabugabu': { // 怪獣の行進
      bpm: 126, vol: 0.86, lead: 'brass', lead2: 'square', comp: 'brassy', bass: '1...5...1...5.3.', stab: '....x.......x...', order: 'AAB',
      drum: { t: 'X.......X.....x.', k: 'x.......x.......', s: '....x.......x.xx', h: '..x...x...x...x.' },
      A: ['Dm Dm Bb A7 Dm Gm A7 Dm', 'D4/3 D4/1 F4 A4 G#4/4 A4/4 | D5/3 C5/1 A4 F4 A4/6 r | Bb4/3 Bb4/1 D5 F5 E5/4 D5/4 | C#5/3 D5/1 C#5 Bb4 A4/6 r | D4/3 D4/1 F4 A4 G#4/4 A4/4 | G4/3 A4/1 Bb4 D5 F5/4 D5/4 | E5/3 D5/1 C#5 Bb4 A4/4 C#5/4 | D5/4 A4 F4 D4/4 r/4'],
      B: ['Bb C Dm Dm Gm A7 Dm A7', 'F5 F5 D5 Bb4 F5/4 D5/4 | G5 G5 E5 C5 G5/4 E5/4 | A5/3 G5/1 F5 E5 F5/4 D5/4 | A4 r A4 r D5/4 r/4 | Bb4 D5 G5 Bb5 A5/4 G5/4 | A5 G5 E5 C#5 A4/4 C#5/4 | D5/3 E5/1 F5 G5 A5/4 F5/4 | E5/4 C#5/4 A4/4 r/4']
    },
    'dodon-dice': { // 夏祭り
      bpm: 128, vol: 0.7, lead: 'flute', lead2: 'flute', comp: 'pluck', bass: '1...1...5...1...', stab: 'x..x..x.x..x..x.', order: 'AAB',
      drum: { t: 'X..xX.x.X..xx.xx', c: 'x.x.x.xxx.x.x.xx', w: '....x.......x...' },
      A: ['Am Em Am G C Dm7 F,G Am', 'A5 r/1 G5/1 A5 C6 A5/4 G5 E5 | G5 E5 D5 E5 G5/6 r | A5 r/1 G5/1 A5 C6 D6/4 C6 A5 | G5 A5 G5 E5 D5/4 E5/4 | E5 r/1 D5/1 E5 G5 A5/4 G5 E5 | D5 E5 D5 C5 A4/6 r | C5 D5 E5 G5 A5 G5 E5 D5 | A4/4 A4 C5 A4/4 r/4'],
      B: ['C G Am Em F C Dm7 G', 'C6/4 A5 G5 E5/4 G5/4 | D6/4 C6 A5 G5/6 r | C6 D6 C6 A5 G5 A5 C6/4 | G5/4 E5 D5 E5/6 r | A5 r A5 G5 A5 C6 A5/4 | G5 r G5 E5 G5 A5 G5/4 | D5 E5 G5 A5 C6 A5 G5 E5 | D5/4 E5/4 G5/4 r/4']
    },
    bakekurabe: { // しのび足
      bpm: 104, vol: 1.28, swing: .28, lead: 'reed', lead2: 'flute', comp: 'pluck', bass: '1...5...1...5...', stab: '....x.......x...', order: 'AAB',
      drum: { k: 'x.......x.......', r: '....x.......x...', h: '..x...x...x...x.', w: '..............x.' },
      A: ['Am E7 Am E7 Dm Am E7 Am', 'A4 r C5 r E5 D#5 E5/4 | D5 r B4 r G#4 A4 B4/4 | C5 r E5 r A5 G#5 A5/4 | G#5 E5 D5 B4 E4/4 r/4 | F5 r D5 r A4 G#4 A4/4 | E5 r C5 r A4 G#4 A4/4 | B4 C5 D5 F5 E5 D5 B4 G#4 | A4/4 E4 A4 A4/4 r/4'],
      B: ['F F C C Dm Am E7 E7', 'C5/6 A4 C5/4 F5/4 | E5/3 F5/1 E5 D5 C5/6 r | G4/6 C5 E5/4 G5/4 | F#5 G5 E5 C5 G4/6 r | D5/6 F5 A5/4 F5/4 | E5/6 C5 A4/6 r | G#4 B4 D5 E5 F5 E5 D5 B4 | E5/4 r/4 E4 r E4 r']
    },
    'heso-kakuse': { // どたばた
      bpm: 142, vol: 1.12, lead: 'mallet', lead2: 'square', comp: 'pluck', bass: '1...5...1...5...', stab: '..x...x...x...x.', order: 'AAB',
      drum: { k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.', w: 'x..x..x.x..x..x.' },
      A: ['G C G D7 G C D7 G', 'B4 D5 G5 D5 E5 D5 B4/4 | C5 E5 G5 E5 A5 G5 E5/4 | D5 r D5 G5 B5 A5 G5/4 | F#5 r F#5 E5 D5/6 r | B4 D5 G5 D5 E5 D5 B4/4 | C5 E5 G5 C6 B5 A5 G5/4 | F#5 G5 A5 F#5 D5 E5 F#5/4 | G5 r D5 r G5/4 r/4'],
      B: ['Em B7 Em A7 C G A7 D7', 'E5 G5 B5/4 B5 A5 G5/4 | F#5 A5 B5/4 D#5/4 F#5/4 | G5 F#5 E5 B4 E5 F#5 G5/4 | A5/4 C#6 B5 A5 G5 E5/4 | E5 G5 C6 G5 B5 A5 G5/4 | D5 G5 B5 G5 A5 G5 D5/4 | C#5 E5 A5 G5 F#5 E5 C#5/4 | D5 r F#5 r A5/4 r/4']
    },
    'job-dice-battle': { // 決闘
      bpm: 148, vol: 0.98, lead: 'square', lead2: 'brass', comp: 'chip', bass: '1.1.8.1.1.1.8.5.', stab: 'x..x..x...x.x...', order: 'AAB',
      drum: { k: 'x.....x.x.x.....', s: '....x.......x..x', h: 'x.x.x.x.x.x.x.x.' },
      A: ['Am F G Am Am F G E7', 'A4 C5 E5/3 D5/1 C5 B4 A4/4 | F5/3 E5/1 C5 A4 C5/6 r | G5/3 F5/1 D5 B4 D5/4 G5/4 | E5/4 C5 D5 E5/6 r | A5 r/1 A5/1 G5 E5 D5 E5 C5/4 | F5 r/1 F5/1 E5 C5 A4 C5 F5/4 | D5 E5 F5 G5 B5/4 A5 G5 | G#5/4 B5/4 E5/6 r'],
      B: ['Dm Em F G F G Am E7', 'F5/6 D5 A5/6 F5 | G5/6 E5 B5/6 G5 | A5 G5 F5 A5 C6/4 A5/4 | B5/3 A5/1 G5 B5 D6/6 r | C6/3 B5/1 A5 F5 C6 B5 A5/4 | D6/3 C6/1 B5 G5 D6 C6 B5/4 | E6/4 C6 A5 E5 A5 C6 A5 | B5/4 G#5/4 E5/4 r/4']
    },
    'kaitaku-jima': { // 船出 (8分の6拍子)
      bpm: 150, bar: 12, vol: 0.84, lead: 'flute', lead2: 'accordion', comp: 'pluck', bass: '1.....5.....', stab: '..x.x...x.x.', order: 'AAB',
      drum: { k: 'x.....x.....', h: '..x.x...x.x.', r: '......x.....', t: 'x...........' },
      A: ['G C G D G C D G', 'D5 G5 A5 B5/4 A5 | G5/4 E5 C5 E5 G5 | D5 G5 A5 B5 A5 G5 | A5/6 D5/6 | D5 G5 A5 B5/4 D6 | C6/4 B5 G5 A5 E5 | F#5 G5 A5 D5 E5 F#5 | G5/6 G5/4 r'],
      B: ['Em C G D Em C D D7', 'B5/4 G5 E5/4 G5 | C6/4 B5 G5/6 | B5 A5 G5 D5/4 G5 | A5/6 F#5/4 D5 | E5/4 G5 B5/4 E6 | D6 C6 B5 G5 E5 G5 | F#5 A5 D6 C6 B5 A5 | A5/6 D5/4 r']
    },
    'yokubari-doukutsu': { // 洞くつの奥へ
      bpm: 102, vol: 1.32, lead: 'bell', lead2: 'reed', comp: 'pluck', bass: '1.....1.5.......', stab: '....x.....x.....', order: 'AAB',
      drum: { t: 'x.........x.....', w: '......x.......x.', h: '....x.......x...' },
      A: ['Am Bb Am E7 Dm Am F E7', 'A5 E5 C5 E5 A5 G#5 A5/4 | Bb5 F5 D5 F5 Bb5/6 r | A5 E5 C5 E5 B5 C6 A5/4 | G#5/6 E5 B4/4 r/4 | F5/4 A5 F5 D5/4 r/4 | E5/4 A5 E5 C5/4 r/4 | A4 C5 F5 A5 G#5 A5 F5/4 | E5/8 r/8'],
      B: ['F G C E7 Am Bb Dm E7', 'C5/6 F5 A5/8 | B4/6 D5 G5/8 | E5/4 G5/4 C6/4 B5/4 | G#5/8 E5/4 r/4 | A5/3 G#5/3 A5 E5/8 | Bb5/3 A5/3 Bb5 F5/8 | D5 F5 A5 D6 C6 A5 F5/4 | E5/4 G#5/4 B5/4 r/4']
    },
    'doron-trump': { // 月夜のいかさま (ジャズ)
      bpm: 126, vol: 1, swing: .32, lead: 'mallet', lead2: 'reed', comp: 'pluck', bass: '1...3...5...8...', stab: '..x...x...x..x..', order: 'AAB',
      drum: { k: 'x.......x.....x.', h: 'x...x.x.x...x.x.', r: '....x.......x...', w: '..........x.....' },
      A: ['Cm Fm Cm G7 Ab Fm G7 Cm', 'G4 C5 Eb5/3 D5/1 C5 r G4 r | Ab4 C5 F5/3 Eb5/1 C5/4 Ab4/4 | G5 r F#5 G5 Eb5 C5 G4/4 | B4/3 D5/1 F5 Eb5 D5/4 r/4 | Eb5 r Ab5 G5 Eb5/4 C5/4 | F5/3 Eb5/1 D5 C5 Ab4/4 C5/4 | B4 D5 G5 F5 D5 B4 G4/4 | C5 r G4 r C5/4 r/4'],
      B: ['Fm Bb7 Eb Cm Ab Dm7 G7 G7', 'Ab5/6 G5 F5/4 C5/4 | D5 F5 Ab5/4 G5 F5 D5/4 | G5/6 F5 Eb5/4 Bb4/4 | C5 Eb5 G5 C6 Bb5/4 G5/4 | Ab5/3 G5/1 Eb5 C5 Ab4/6 r | A4 C5 F5 D5 A5/4 F5/4 | G5 F5 D5 B4 G4 B4 D5 F5 | G5/4 r/4 G4 r G4 r']
    },
    'ghost-bluff': { // 真夜中の台所のワルツ (4分の3拍子)
      bpm: 138, bar: 12, vol: 1.2, lead: 'bell', lead2: 'reed', comp: 'pluck', bass: '1.......5...', stab: '....x...x...', order: 'AAB',
      drum: { k: 'x...........', h: '....x...x...', w: '..........x.' },
      A: ['Em B7 Em Am Em C B7 Em', 'E5/4 G5/4 B5/4 | A5/3 G5/1 F#5/4 D#5/4 | E5/4 B4/4 G4/4 | C5/3 B4/1 A4/4 r/4 | G5/4 B5/4 E6/4 | D6/3 C6/1 G5/4 E5/4 | F#5/4 A5 G5 F#5 D#5 | E5/8 r/4'],
      B: ['C G Am Em C G B7 B7', 'C6/3 B5/1 G5/4 E5/4 | B5/3 A5/1 G5/4 D5/4 | A5/3 G5/1 E5/4 C5/4 | G5/8 F#5 E5 | C6/4 G5/4 C6/4 | D6/4 B5/4 G5/4 | D#5 F#5 A5 B5 A5 F#5 | B5/6 r B4/4']
    },
    'block-land': { // 手をつなぐ行進
      bpm: 118, vol: 1.2, swing: .16, lead: 'mallet', lead2: 'accordion', comp: 'pluck', bass: '1...5...1...5.3.', stab: '..x...x...x...x.', order: 'AAB',
      drum: { k: 'x.......x.......', w: '..x..x....x.x...', s: '....r.......r...', h: '..x...x...x...x.' },
      A: ['F C Dm Bb F C Bb,C F', 'F5 A5 C6 A5 F5/4 C5/4 | E5 G5 C6 G5 E5/4 C5/4 | D5 F5 A5 F5 D5/3 E5/1 F5/4 | D5/4 Bb4/4 D5/4 r/4 | F5 A5 C6 A5 D6/4 C6/4 | G5 r E5 r G5 A5 G5/4 | F5 D5 Bb4 D5 E5 G5 Bb5/4 | A5 r F5 r F5/4 r/4'],
      B: ['Bb F Gm7 C Bb Am Gm7 C7', 'D6/6 Bb5 F5/4 Bb5/4 | C6/6 A5 F5/8 | Bb5/4 G5/4 D5/4 G5/4 | G5/6 A5 C6/4 r/4 | D6/4 C6 Bb5 F5/4 Bb5/4 | C6/4 A5 E5 A5/8 | Bb5 A5 G5 F5 D5/4 F5/4 | E5/4 G5/4 C5/4 r/4']
    },
    'tile-town': { // お菓子の町のパレード
      bpm: 118, vol: 1.1, swing: .16, lead: 'bell', lead2: 'accordion', comp: 'pluck', bass: '1...5...1...5.3.', stab: '..x...x...x.x...', order: 'AAB',
      drum: { k: 'x.......x.......', r: '....x.......x...', h: '..x.x.x...x.x.x.', w: '..............x.' },
      A: ['C F C G7 Am Dm7 G7 C', 'E5 G5 C6/3 B5/1 A5 G5 E5/4 | F5/3 G5/1 A5 F5 C5/4 r/4 | E5 r E5 G5 D5 E5 C5/4 | D5/3 E5/1 F5 D5 B4/4 G4/4 | C6 r/1 B5/1 A5 E5 A5/4 C6/4 | A5 F5 D5 F5 A5 G5 F5/4 | G5/3 F5/1 D5 B4 D5 F5 A5 G5 | C6/4 G5 E5 C5/4 r/4'],
      B: ['F G Em Am Dm7 G7 C G7', 'A5/3 C6/1 A5 F5 A5/4 C6/4 | B5/3 D6/1 B5 G5 D5/4 r/4 | G5 B5 E6 B5 G5 F#5 G5/4 | E5/3 A5/1 C6 B5 A5/4 E5/4 | F5 A5 D6 C6 A5 F5 D5/4 | G5 r G5 A5 B5 C6 D6/4 | E6/4 C6 G5 E5/4 C5/4 | D5 r F5 r B5/4 r/4']
    },
    'keep-race': { // かけっこ (おんぶダービー)
      bpm: 150, vol: .9, lead: 'brass', lead2: 'flute', comp: 'pluck', bass: '1.115.111.115.35', stab: '..x...x...x...x.', order: 'AAB',
      drum: { k: 'x...x...x...x...', w: 'x.xxx.xxx.xxx.xx', s: '....x.......x...', h: '..x...x...x...x.' },
      A: ['C C F G C Am Dm,G7 C', 'G4 C5 E5/3 D5/1 E5 G5 E5/4 | C5 E5 G5/3 F5/1 E5/4 C5/4 | F5/3 E5/1 F5 A5 C6/4 A5/4 | B5/3 A5/1 G5 F5 D5/4 G4/4 | G4 C5 E5/3 D5/1 E5 G5 E5/4 | A5/3 G5/1 E5 C5 A4/4 C5/4 | D5 F5 A5 F5 G5 F5 D5 B4 | C5/4 E5 G5 C6/4 r/4'],
      B: ['F C G C F C D7 G7', 'A5/3 C6/1 A5 F5 A5/4 C6/4 | G5/3 A5/1 G5 E5 C5/4 E5/4 | D5/3 E5/1 F5 D5 B4/4 D5/4 | E5 G5 C6 G5 E5/4 G5/4 | A5 F5 A5 C6 A5/4 F5/4 | G5 E5 G5 C6 G5/4 E5/4 | F#5/3 G5/1 A5 F#5 D5/4 A5/4 | G5/4 B5/4 D6/4 r/4']
    },
    'dice-climb': { // 山の上のワルツ (4分の3拍子)
      bpm: 176, bar: 12, vol: 1, lead: 'accordion', lead2: 'flute', comp: 'pluck', bass: '1...........', stab: '....x...x...', order: 'AAB',
      drum: { k: 'x...........', h: '....x...x...', w: '........x.x.' },
      A: ['D D G D A7 A7 D A7 D D G D Em A7 D D', 'A4/4 D5/4 F#5/4 | A5/8 F#5/4 | B5/4 G5/4 B5/4 | A5/8 r/4 | G5/4 E5/4 C#5/4 | B5 A5 G5/4 E5/4 | F#5 G5 F#5 E5 D5/4 | E5/8 A4/4 | A4/4 D5/4 F#5/4 | A5/8 D6/4 | B5/4 G5/4 D6/4 | A5/8 r/4 | G5 F#5 E5/4 B5/4 | A5 G5 E5/4 C#5/4 | D5/4 F#5/4 D5/4 | D5/8 r/4'],
      B: ['G G D D A7 A7 D D7 G G D D Em A7 D D', 'B5/4 D5/4 D6/4 | B5/8 G5/4 | A5/4 D5/4 D6/4 | A5/8 F#5/4 | G5/4 A4/4 E6/4 | C#6/8 A5/4 | D6 C#6 D6 A5 F#5/4 | D5/8 r/4 | B5/4 D5/4 D6/4 | B5/8 G5/4 | A5/4 D5/4 D6/4 | A5/8 F#5/4 | E5 F#5 G5/4 B5/4 | C#6 B5 A5/4 G5/4 | F#5 A5 D6/4 A5/4 | D6/8 r/4']
    },
    'one-card': { // おばけたちのワルツ (4分の3拍子)
      bpm: 144, bar: 12, vol: 1.1, lead: 'mallet', lead2: 'reed', comp: 'pluck', bass: '1...........', stab: '....x...x...', order: 'AAB',
      drum: { k: 'x...........', r: '....x...x...', w: '..........x.', h: '......x.....' },
      A: ['Dm Dm Gm A7 Dm Bb A7 Dm', 'D5/4 A4 D5 F5 A5 | G#5/4 A5/4 F5/4 | Bb5/4 A5 G5 D5/4 | C#5/4 E5 G5 A4/4 | D5/4 A4 D5 F5 A5 | Bb5/4 F5/4 D5/4 | C#5 E5 G5 Bb5 A5/4 | D5/4 A4/4 D4/4'],
      B: ['F C Gm Dm Bb Gm A7 A7', 'A5/8 F5/4 | G5/8 E5/4 | F5/4 D5/4 Bb4/4 | A4/8 r/4 | D5/4 F5/4 Bb5/4 | A5/4 G5/4 D5/4 | C#5/4 E5/4 G5/4 | A5/4 A4/4 r/4']
    },
    'yukemuri-dice-town': { // 湯の町さんぽ
      bpm: 92, vol: 1.1, swing: .12, lead: 'koto', lead2: 'flute', comp: 'pluck', bass: '1.....5.1...5...', stab: '..x.x.x...x.x.x.', order: 'AAB',
      drum: { t: 'x.........x.....', w: '....x.......x...', h: '..x...x...x...x.', c: 'x...............' },
      A: ['F Dm Bb C F Dm Gm7,C F', 'C5 D5 F5/4 A5/4 G5 F5 | D5/6 F5 D5 C5 A4/4 | D5 F5 G5/4 A5 G5 F5/4 | G5/8 C5/4 r/4 | C5 D5 F5/4 A5/4 C6 A5 | G5 A5 F5/4 D5/6 r | G5 A5 G5 F5 D5 F5 G5/4 | F5/8 r/4 C5 D5'],
      B: ['Bb C Am Dm Bb C F F', 'D6/4 C6 A5 F5/4 G5/4 | G5 A5 C6/4 G5/6 r | C6/4 A5 G5 A5/8 | F5 G5 A5 C6 D6/4 A5/4 | D6 C6 A5 G5 F5/4 D5/4 | C5 D5 F5 G5 A5/4 G5/4 | F5/6 G5 A5/4 C6/4 | F5/8 r/8']
    }
  };
  function compile(k) {
    const s = SONGS[k], bar = s.bar || 16, ev = []; if (s.ev) return s; let at = 0;
    [...s.order].forEach((sec, si) => {
      const [cs, ms] = s[sec], ch = cs.split(' ').map(c => c.split(',').map(chord)), mel = ms.split('|').map(b => b.trim().split(/\s+/));
      if (ch.length !== mel.length) throw Error(`${k} ${sec}: 小節の数`);
      mel.forEach((b, i) => {
        let t = 0; for (const x of b) { const [n, l = 2] = x.split('/'); if (n !== 'r') ev.push([at + t, 'm', midi(n), +l, sec === 'B', si]); t += +l } if (t !== bar) throw Error(`${k} ${sec} ${i + 1}小節目: ${t}`);
        for (let j = 0; j < bar; j++) {
          const c = ch[i][Math.floor(j / bar * ch[i].length)], b = s.bass[j]; if (b !== '.') ev.push([at + j, 'b', 36 + ((c.r + 8) % 12) - 8 + ({ 1: 0, 3: c.q[1], 5: 7, 8: 12 })[b] , 2]);
          if (s.stab[j] === 'x') ev.push([at + j, 'c', c, 2]);
          for (const d in s.drum) { const x = s.drum[d][j]; if (x !== '.') ev.push([at + j, 'd', d, x === 'X' ? 1.25 : x === 'r' ? .5 : 1, si === 0]) }
        }
        if (i === mel.length - 1) for (let j = bar - 4; j < bar; j++) ev.push([at + j, 'd', s.drum.t ? 't' : s.drum.s ? 's' : 'w', .5 + (j - bar + 4) * .15]); // 区切りのおかず
        at += bar;
      });
    });
    s.ev = Array.from({ length: at }, () => []); ev.forEach(e => s.ev[e[0]].push(e)); s.len = at; return s;
  }

  // ---- 楽器 ----
  const env = (t, a, v, d, end = .0006) => { const g = C.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(end, t + a + d); return g };
  function osc(type, f, t, len, det = 0) { const o = C.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.start(t); o.stop(t + len); return o }
  const lp = (f, q = .7) => { const b = C.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; b.Q.value = q; return b };
  const out = (n, send = .25) => { n.connect(bus); const s = C.createGain(); s.gain.value = send; n.connect(s); s.connect(wet) };
  function sus(t, a, v, len, rel) { const g = C.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v * .85, Math.max(t + a, t + len - .02)); g.gain.linearRampToValueAtTime(.0001, t + len + rel); return g }
  function vib(o, t, f, d, len) { const l = osc('sine', 5.4, t, len), g = C.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(f * d, t + Math.min(.35, len)); l.connect(g); g.connect(o.frequency) }
  const I = {
    mallet(n, t, len, v) { const f = hz(n), g = env(t, .003, .3 * v, .5), h = env(t, .002, .09 * v, .08); osc('sine', f, t, .6).connect(g); osc('sine', f * 4, t, .15).connect(h); out(g, .3); out(h, .2) },
    bell(n, t, len, v) { const f = hz(n), g = env(t, .003, .2 * v, 1.5), h = env(t, .002, .05 * v, .7), k = env(t, .002, .025 * v, .25); osc('sine', f, t, 1.6).connect(g); osc('sine', f * 3, t, .8).connect(h); osc('sine', f * 6.2, t, .3).connect(k); out(g, .6); out(h, .6); out(k, .4) },
    koto(n, t, len, v) { const f = hz(n), g = env(t, .003, .26 * v, 1), q = lp(f * 7); q.frequency.setValueAtTime(f * 7, t); q.frequency.exponentialRampToValueAtTime(f * 1.4, t + .4); const o = osc('sawtooth', f, t, 1.1), p = osc('triangle', f, t, 1.1); o.frequency.setValueAtTime(f * 1.02, t); o.frequency.exponentialRampToValueAtTime(f, t + .05); o.connect(q); p.connect(q); q.connect(g); out(g, .35) },
    pluck(n, t, len, v) { const f = hz(n), g = env(t, .003, .14 * v, .26), q = lp(f * 4); osc('triangle', f, t, .35).connect(q); osc('sawtooth', f, t, .35).connect(q); q.connect(g); out(g, .25) },
    chip(n, t, len, v) { const g = env(t, .003, .035 * v, .16), q = lp(2600); osc('square', hz(n), t, .2).connect(q); q.connect(g); out(g, .15) },
    brassy(n, t, len, v) { const g = env(t, .012, .075 * v, .2), q = lp(1500); osc('sawtooth', hz(n), t, .25).connect(q); q.connect(g); out(g, .25) },
    flute(n, t, len, v) { const f = hz(n), g = sus(t, .035, .2 * v, len, .09), o = osc('triangle', f, t, len + .12), b = C.createBufferSource(), q = C.createBiquadFilter(), h = env(t, .01, .05 * v, .12); vib(o, t, f, .007, len + .12); o.connect(g); osc('sine', f * 2, t, len + .12).connect(g); b.buffer = noise; q.type = 'bandpass'; q.frequency.value = f * 2; b.connect(q); q.connect(h); b.start(t, Math.random(), .16); out(g, .35); out(h, .2) },
    reed(n, t, len, v) { const f = hz(n), g = sus(t, .025, .13 * v, len * .85, .06), o = osc('square', f, t, len + .1), q = lp(Math.min(3200, f * 3.2)); vib(o, t, f, .005, len + .1); o.connect(q); q.connect(g); out(g, .3) },
    square(n, t, len, v) { const f = hz(n), g = sus(t, .006, .075 * v, len * .82, .04), o = osc('square', f, t, len + .1), p = osc('square', f, t, len + .1, 9), q = lp(4200); vib(o, t, f, .006, len + .1); o.connect(q); p.connect(q); q.connect(g); out(g, .22) },
    brass(n, t, len, v) { const f = hz(n), g = sus(t, .02, .13 * v, len * .85, .07), q = lp(700, 1.2); q.frequency.setValueAtTime(f * 1.6, t); q.frequency.linearRampToValueAtTime(f * 5, t + .06); q.frequency.linearRampToValueAtTime(f * 2.8, t + len + .05); for (const d of [-7, 6]) osc('sawtooth', f, t, len + .15, d).connect(q); osc('square', f / 2, t, len + .15).connect(q); q.connect(g); out(g, .3) },
    accordion(n, t, len, v) { const f = hz(n), g = sus(t, .04, .07 * v, len, .06), q = lp(2800); for (const d of [-9, 0, 9]) osc('sawtooth', f, t, len + .1, d).connect(q); q.connect(g); out(g, .3) },
    bass(n, t, len, v) { const f = hz(n), g = env(t, .006, .42 * v, .34), q = lp(420); osc('triangle', f, t, .42).connect(g); osc('sawtooth', f, t, .42).connect(q); const h = C.createGain(); h.gain.value = .45; q.connect(h); h.connect(g); g.connect(bus) }
  };
  function hiss(t, len, v, type, f, q = .8, send = .1) { const s = C.createBufferSource(), b = C.createBiquadFilter(), g = env(t, .001, v, len); s.buffer = noise; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b); b.connect(g); s.start(t, Math.random(), len + .05); out(g, send) }
  function thump(t, f0, f1, len, v, send = .08) { const o = osc('sine', f0, t, len + .05), g = env(t, .002, v, len); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len * .7); o.connect(g); out(g, send) }
  const D = {
    k: (t, v) => thump(t, 130, 46, .2, .5 * v), t: (t, v) => { thump(t, 128, 58, .38, .5 * v, .3); hiss(t, .05, .12 * v, 'lowpass', 900) },
    s: (t, v) => { hiss(t, .13, .2 * v, 'bandpass', 2100, .5, .25); thump(t, 210, 150, .08, .16 * v) }, h: (t, v) => hiss(t, .035, .06 * v, 'highpass', 7500),
    r: (t, v) => { hiss(t, .06, .2 * v, 'bandpass', 1500, 1.4, .35) }, w: (t, v) => { const g = env(t, .001, .13 * v, .07); osc('sine', 880, t, .1).connect(g); osc('triangle', 1320, t, .1).connect(g); out(g, .25) },
    c: (t, v) => { const g = env(t, .001, .028 * v, .14); osc('square', 2350, t, .2).connect(g); osc('square', 3480, t, .2).connect(g); out(g, .25) }
  };
  const hum = () => 1 + (Math.random() - .5) * .14; // 強さに少しゆらぎ
  function step(i, t) {
    const s = song, l = 60 / s.bpm / 4; for (const e of s.ev[i]) {
      if (e[1] === 'm') { const k = e[4] ? s.lead2 : s.lead, len = e[3] * l; I[k](e[2], t, len, hum()); if (e[5] === 1 && e[3] >= 3) I.pluck(e[2] - 12, t, len, .55) }
      else if (e[1] === 'b') I.bass(e[2], t, l * 2, hum()); else if (e[1] === 'c') e[2].q.forEach(q => { let n = 60 + e[2].r + q; if (n > 69) n -= 12; I[s.comp](n, t, l * 2, .62 * hum()) });
      else D[e[2]](t, e[3] * hum() * (e[4] ? .72 : 1));
    }
    if (heat > .15) { if (i % 4 === 0) D.t(t, .3 + heat * .6); if (i % 2) D.h(t, heat) }
  }
  function tick() {
    if (!on || !C || C.state !== 'running') return; if (next < C.currentTime) next = C.currentTime + .06;
    while (next < C.currentTime + .35) { const s = song, l = 60 / s.bpm / 4 * (1 - .13 * heat); step(pos, next + (pos % 2 ? (s.swing || 0) * l : 0)); pos = (pos + 1) % s.len; next += l }
  }
  function rig(c, dest) {
    C = c; const comp = C.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; bus = C.createGain(); bus.gain.value = (song.vol || 1) * .5; wet = C.createConvolver(); const N = C.sampleRate * 1.3, ir = C.createBuffer(2, N, C.sampleRate);
    for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < N; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / N) ** 3.2 } wet.buffer = ir; const w = C.createGain(); w.gain.value = .5; wet.connect(w); w.connect(bus); bus.connect(comp); comp.connect(dest);
    noise = C.createBuffer(1, C.sampleRate * 2, C.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const apply = () => { if (C && C.state !== 'closed') bus.gain.setTargetAtTime(on ? (song.vol || 1) * .5 : 0, C.currentTime, .08) }, subs = [];
  addEventListener('storage', e => { if (e.key === KEY) { on = get(); apply(); subs.forEach(f => f(on)) } });
  let clicks = null, last = 0;
  return {
    get on() { return on }, SONGS, compile, watch: f => subs.push(f),
    start(c, k) { if (timer || !SONGS[k]) return; try { song = compile(name = k); rig(c, c.destination); timer = setInterval(tick, 90); apply() } catch (e) { console.error(e) } },
    heat(x) { heat = Math.max(0, Math.min(1, x)) },
    duck(ms = 1800) { if (!C || !on) return; const v = (song.vol || 1) * .5, t = C.currentTime; bus.gain.cancelScheduledValues(t); bus.gain.setTargetAtTime(v * .18, t, .05); bus.gain.setTargetAtTime(v, t + ms / 1000, .4) }, // 勝ち負けの曲などのあいだ小さくする
    toggle() { on = !on; try { localStorage.setItem(KEY, on ? '1' : '0') } catch { } apply(); subs.forEach(f => f(on)) },
    clack(v) { // 木の盤に当たるサイコロの音。効果音なのでBGMを消していても鳴る
      if (!C || C.state !== 'running' || C.currentTime - last < .012) return; const t = last = C.currentTime; if (!clicks) { clicks = C.createGain(); clicks.gain.value = .8; clicks.connect(C.destination) }
      const s = C.createBufferSource(), b = C.createBiquadFilter(), g = env(t, .001, .5 * v, .045), o = osc('triangle', 330 + Math.random() * 260, t, .07), h = env(t, .001, .3 * v, .05); s.buffer = noise; b.type = 'bandpass'; b.frequency.value = 1900 + Math.random() * 1500; b.Q.value = 1.2; s.connect(b); b.connect(g); g.connect(clicks); s.start(t, Math.random(), .06); o.connect(h); h.connect(clicks);
    },
    async render(k, sec = 55, h = 0) { const c = new OfflineAudioContext(1, 32000 * sec, 32000); song = compile(k); rig(c, c.destination); heat = h; const l = 60 / song.bpm / 4; for (let i = 0, t = .05; t < sec - 1; i++, t += l) step(i % song.len, t + (i % 2 ? (song.swing || 0) * l : 0)); return c.startRendering() } // 音量の点検用
  };
})();
