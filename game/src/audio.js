// Garden Keeper — tiny WebAudio synth: soft plucks for planting, water noise for
// watering, a happy arpeggio for harvest, and a gentle pentatonic music loop.
// No audio files: everything is synthesized, and it only starts after the first
// interaction (browsers block audio before that).

export function createAudio() {
  let ctx = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freq, when, dur, type, vol, slideTo) {
    const ac = ensure();
    if (!ac || muted) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime + when);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + when + dur);
    gain.gain.setValueAtTime(0, ac.currentTime + when);
    gain.gain.linearRampToValueAtTime(vol, ac.currentTime + when + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + when + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(ac.currentTime + when);
    osc.stop(ac.currentTime + when + dur + 0.05);
  }

  function noise(when, dur, vol, lowpass) {
    const ac = ensure();
    if (!ac || muted) return;
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(vol, ac.currentTime + when);
    gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + when + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(ac.currentTime + when);
  }

  const sfx = {
    plant() { tone(180, 0, 0.16, 'sine', 0.22, 110); noise(0, 0.1, 0.08, 900); },
    water() { noise(0, 0.5, 0.16, 2400); tone(520, 0.05, 0.3, 'sine', 0.06, 700); },
    harvest() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.07, 0.22, 'triangle', 0.16)); },
    buy() { tone(880, 0, 0.12, 'triangle', 0.14); tone(1175, 0.08, 0.16, 'triangle', 0.12); },
    fail() { tone(160, 0, 0.18, 'sawtooth', 0.07, 120); },
    day() { tone(392, 0, 0.25, 'sine', 0.12); tone(523, 0.12, 0.3, 'sine', 0.1); },
    season() { [392, 494, 587, 784].forEach((f, i) => tone(f, i * 0.1, 0.3, 'sine', 0.12)); },
    rain() { noise(0, 0.9, 0.1, 1600); },
    milestone() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.08, 0.3, 'triangle', 0.14)); },
    click() { tone(660, 0, 0.07, 'triangle', 0.1); },
    weed() { noise(0, 0.18, 0.12, 1200); tone(320, 0.02, 0.12, 'sine', 0.1, 420); },
    fertilize() { [392, 523, 659].forEach((f, i) => tone(f, i * 0.06, 0.2, 'sine', 0.12)); noise(0, 0.15, 0.05, 2000); },
    quest() { [659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, i * 0.09, 0.35, 'triangle', 0.15)); },
    golden() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.08, 0.3, 'sine', 0.13)); },
    bird() { tone(1250, 0, 0.09, 'sine', 0.1, 1800); tone(1500, 0.12, 0.09, 'sine', 0.09, 1900); },
    shoo() { noise(0, 0.22, 0.14, 3200); tone(900, 0.05, 0.18, 'sine', 0.08, 400); },
    sell() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.06, 0.2, 'triangle', 0.14)); },
    level() { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, i * 0.09, 0.35, 'triangle', 0.15)); },
    compost() { tone(220, 0, 0.18, 'sine', 0.12, 330); noise(0, 0.15, 0.07, 1000); },
    scarecrow() { tone(130, 0, 0.2, 'sine', 0.16, 90); tone(1250, 0.18, 0.08, 'sine', 0.07, 1600); },
    achievement() { [523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => tone(f, i * 0.09, 0.35, 'triangle', 0.15)); },
    greenhouse() { tone(1200, 0, 0.15, 'sine', 0.1, 1800); tone(1600, 0.12, 0.15, 'sine', 0.09, 2200); },
    goldenCan() { noise(0, 0.25, 0.16, 4200); [784, 988, 1175].forEach((f, i) => tone(f, i * 0.05, 0.18, 'sine', 0.1)); },
  };

  // Gentle music: a slow pentatonic pluck loop (C major pentatonic), one note per beat.
  const MELODY = [523, 587, 659, 784, 880, 784, 659, 587, 523, 587, 659, 587, 440, 523, 587, 659];
  const BASS = [131, 131, 175, 196, 131, 175, 196, 220];
  function startMusic() {
    if (!ensure() || musicTimer) return;
    musicTimer = window.setInterval(() => {
      if (muted) return;
      const note = MELODY[musicStep % MELODY.length];
      tone(note, 0, 0.5, 'sine', 0.05);
      if (musicStep % 4 === 0) tone(BASS[(musicStep / 4) % BASS.length], 0, 1.1, 'sine', 0.05);
      musicStep += 1;
    }, 420);
  }

  function setMuted(value) {
    muted = value;
  }

  function isMuted() {
    return muted;
  }

  return { ensure, sfx, startMusic, setMuted, isMuted };
}
