// audio.js — every sound is synthesised with WebAudio, so the game needs no
// audio files at all. Nothing here runs until the player first interacts,
// because browsers only allow audio after a gesture.

export function createAudio() {
  let context = null;
  let master = null;
  let enabled = true;

  function ensureContext() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  // Call from any user gesture (key, click) so later sounds are allowed.
  function unlock() {
    ensureContext();
  }

  function tone(freqStart, freqEnd, seconds, type, volume, when = 0) {
    if (!enabled || !ensureContext()) return;
    const t0 = context.currentTime + when;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  function noise(seconds, volume, filterFreq, when = 0) {
    if (!enabled || !ensureContext()) return;
    const t0 = context.currentTime + when;
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.6;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t0);
    source.stop(t0 + seconds + 0.02);
  }

  return {
    unlock,
    toggle() {
      enabled = !enabled;
      return enabled;
    },
    isEnabled() {
      return enabled;
    },
    // A boot kick: low thump that drops in pitch.
    kick(power = 1) {
      tone(150, 55, 0.12, 'sine', 0.5 * power);
      noise(0.05, 0.2 * power, 900);
    },
    // A harder strike for shots.
    shoot() {
      tone(180, 45, 0.18, 'sine', 0.65);
      noise(0.09, 0.3, 1400);
    },
    // Short referee whistle: two peeps.
    whistle(peeps = 2) {
      for (let i = 0; i < peeps; i++) {
        tone(2350, 2250, 0.22, 'square', 0.12, i * 0.28);
        tone(2480, 2400, 0.22, 'square', 0.06, i * 0.28);
      }
    },
    // Crowd roar that swells and fades over about two seconds.
    cheer() {
      noise(2.2, 0.55, 700);
      noise(1.6, 0.35, 1100, 0.15);
    },
    // A low murmur of disappointment when a shot is saved or goes wide.
    groan() {
      noise(0.9, 0.25, 420);
    },
    // Goal horn: three rising brass-ish notes.
    horn() {
      tone(220, 220, 0.35, 'sawtooth', 0.16);
      tone(277, 277, 0.35, 'sawtooth', 0.16, 0.12);
      tone(330, 330, 0.6, 'sawtooth', 0.2, 0.24);
    },
    // Soft click for menu actions.
    click() {
      tone(700, 500, 0.06, 'sine', 0.2);
    },
  };
}
