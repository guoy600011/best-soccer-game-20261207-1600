// Synthesized sound for Street Strikers — no audio files, no network.
// One job: WebAudio bleeps and noise that make a kick, a whistle, a crowd
// and a goal horn. Everything is generated; nothing is loaded.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let crowdNodes = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  // The first user gesture unlocks audio; call from any key/click handler.
  function unlock() {
    if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noiseBurst(dur, vol, filterFreq, when = 0) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + when;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
    src.stop(t0 + dur);
  }

  function startCrowdBed() {
    if (!ensure() || crowdNodes) return;
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = muted ? 0 : 0.035;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start();
    crowdNodes = { src, gain };
  }

  return {
    unlock,
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted() { return muted; },
    startCrowdBed,
    kick(power = 0.5) {
      noiseBurst(0.09, 0.25 + power * 0.35, 300);
      tone(120, 0.12, 'sine', 0.4, 0, 55);
    },
    pass() {
      noiseBurst(0.06, 0.16, 700);
      tone(240, 0.08, 'triangle', 0.18, 0, 320);
    },
    bounce() { noiseBurst(0.05, 0.1, 500); },
    click() { tone(660, 0.05, 'square', 0.08); },
    whistle(times = 1) {
      for (let i = 0; i < times; i += 1) {
        // A pea whistle is two close tones beating against each other.
        tone(2350, 0.28, 'square', 0.1, i * 0.36);
        tone(2480, 0.28, 'square', 0.08, i * 0.36);
      }
    },
    goalCheer() {
      // The crowd rises, then the horn answers it.
      noiseBurst(1.6, 0.5, 900);
      noiseBurst(1.2, 0.35, 1600, 0.15);
      tone(392, 0.9, 'sawtooth', 0.12, 0.1);
      tone(494, 0.9, 'sawtooth', 0.12, 0.1);
      tone(587, 0.9, 'sawtooth', 0.1, 0.1);
      startCrowdBed();
      if (crowdNodes) {
        crowdNodes.gain.gain.setValueAtTime(0.09, ctx.currentTime);
        crowdNodes.gain.gain.exponentialRampToValueAtTime(0.035, ctx.currentTime + 2.5);
      }
    },
    fullTime() {
      this.whistle(3);
    },
  };
}
