// Synthesized sound effects with WebAudio only: no audio files, nothing fetched.
// The context is created lazily on the first user gesture, so a headless screenshot run
// (which never gestures) never touches audio at all.
export function createAudio() {
  let ctx = null;
  let master = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.22;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure()) return;
    try {
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // Sound is decoration; a failure must never break the game.
    }
  }

  function noise(dur, vol, lowpass) {
    if (!ensure()) return;
    try {
      const t0 = ctx.currentTime;
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start(t0);
    } catch {
      // See above.
    }
  }

  return {
    unlock() {
      ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    flipper() {
      tone(180, 0.07, 'square', 0.5, 90);
      noise(0.05, 0.25, 3000);
    },
    bumper() {
      tone(220, 0.12, 'sine', 0.8, 90);
      noise(0.06, 0.35, 2500);
    },
    sling() {
      tone(620, 0.08, 'triangle', 0.6, 300);
    },
    lane() {
      tone(880, 0.1, 'sine', 0.5, 1320);
    },
    spinner() {
      tone(1400, 0.05, 'square', 0.3, 1800);
    },
    ramp() {
      tone(300, 0.35, 'sawtooth', 0.4, 1200);
      noise(0.3, 0.15, 4000);
    },
    target() {
      tone(520, 0.09, 'square', 0.5, 260);
    },
    launch() {
      noise(0.25, 0.3, 5000);
      tone(160, 0.25, 'sine', 0.5, 480);
    },
    skill() {
      tone(660, 0.1, 'sine', 0.6);
      setTimeout(() => tone(990, 0.12, 'sine', 0.6), 90);
      setTimeout(() => tone(1320, 0.18, 'sine', 0.6), 180);
    },
    drain() {
      tone(220, 0.5, 'sawtooth', 0.5, 55);
    },
    save() {
      tone(523, 0.12, 'sine', 0.6);
      setTimeout(() => tone(784, 0.2, 'sine', 0.6), 110);
    },
    multiball() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.16, 'square', 0.5), i * 110));
    },
    jackpot() {
      [784, 988, 1175, 1568].forEach((f, i) => setTimeout(() => tone(f, 0.2, 'triangle', 0.6), i * 90));
    },
    gameOver() {
      [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.28, 'triangle', 0.5), i * 180));
    },
  };
}
