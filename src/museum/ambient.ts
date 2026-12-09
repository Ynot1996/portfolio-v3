// A light, unhurried score, synthesised in the browser: a soft electric-piano
// arpeggio in F major at a slow walking pace, a round bass note, and a small
// melody now and then. Short, airy reverb. No audio files.

const BPM = 72;
const EIGHTH = 60 / BPM / 2;
// Fmaj7 – Am7 – B♭maj7 – C6, two bars each
const CHORDS = [
  { bass: 41, tones: [53, 57, 60, 64] },
  { bass: 45, tones: [57, 60, 64, 67] },
  { bass: 46, tones: [58, 62, 65, 69] },
  { bass: 48, tones: [60, 64, 67, 69] },
];
const ARPS = [
  [0, 1, 2, 3, 4, 3, 2, 1],
  [0, 2, 1, 3, 4, 2, 3, null],
];
const MELODY = [72, 74, 76, 79, 81, 84]; // F major pentatonic, upper octave
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export class Ambient {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private bus: GainNode | null = null;
  private timer = 0;
  private step = 0; // eighth notes since start
  private next = 0; // audio time of the next eighth
  private lastMelody = 2;
  playing = false;

  start() {
    if (!this.ctx) this.build();
    const ctx = this.ctx!;
    void ctx.resume();
    this.master!.gain.cancelScheduledValues(ctx.currentTime);
    this.master!.gain.setTargetAtTime(0.6, ctx.currentTime, 0.8);
    if (!this.playing) {
      this.playing = true;
      this.next = ctx.currentTime + 0.1;
      this.timer = window.setInterval(() => this.schedule(), 100);
    }
  }

  stop() {
    if (!this.ctx || !this.master) return;
    this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.35);
    this.playing = false;
    clearInterval(this.timer);
  }

  private build() {
    const ctx = new AudioContext();
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    const reverb = ctx.createConvolver();
    reverb.buffer = impulse(ctx, 2.8, 3.2);
    const wet = ctx.createGain();
    wet.gain.value = 0.3;
    const dry = ctx.createGain();
    dry.gain.value = 0.78;
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 4200;
    const bus = ctx.createGain();
    bus.connect(tone);
    tone.connect(dry).connect(master);
    tone.connect(reverb).connect(wet).connect(master);

    this.ctx = ctx;
    this.master = master;
    this.bus = bus;
  }

  /** Look ahead and queue every eighth note due in the next 0.35 s. */
  private schedule() {
    const ctx = this.ctx!;
    while (this.next < ctx.currentTime + 0.35) {
      this.playStep(this.step, this.next);
      this.step++;
      this.next += EIGHTH;
    }
  }

  private playStep(step: number, t: number) {
    const inBar = step % 8;
    const bar = Math.floor(step / 8);
    const chord = CHORDS[Math.floor(bar / 2) % CHORDS.length];
    const human = (Math.random() - 0.5) * 0.02;

    if (inBar === 0) this.bass(t, chord.bass, 0.11);
    if (inBar === 4 && bar % 2 === 1) this.bass(t, chord.bass + 7, 0.06);

    const idx = ARPS[bar % 2][inBar];
    if (idx !== null) {
      const tones = [...chord.tones, chord.tones[0] + 12];
      const vel = (inBar % 4 === 0 ? 1 : 0.72) * (0.85 + Math.random() * 0.15);
      this.keys(t + human, tones[idx], vel * 0.6, 2.6);
    }

    // a short phrase every other bar, on beat three
    if (inBar === 4 && bar % 2 === 0 && Math.random() < 0.65) {
      let i = this.lastMelody;
      const notes = 2 + Math.floor(Math.random() * 2);
      for (let n = 0; n < notes; n++) {
        i = Math.max(0, Math.min(MELODY.length - 1, i + (Math.random() < 0.5 ? -1 : 1)));
        this.keys(t + n * EIGHTH * 2 + human, MELODY[i], 0.42, 3.2);
      }
      this.lastMelody = i;
    }
  }

  /** Soft electric piano: two-operator FM with a quickly fading brightness. */
  private keys(t: number, midi: number, vel: number, dur: number) {
    const ctx = this.ctx!;
    const f = hz(midi);
    const car = ctx.createOscillator();
    car.frequency.value = f;
    const mod = ctx.createOscillator();
    mod.frequency.value = f;
    const depth = ctx.createGain();
    depth.gain.setValueAtTime(f * 1.4 * vel, t);
    depth.gain.exponentialRampToValueAtTime(f * 0.12, t + 0.9);
    mod.connect(depth).connect(car.frequency);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(0.11 * vel, t + 0.006);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    car.connect(amp).connect(this.bus!);
    car.start(t);
    mod.start(t);
    car.stop(t + dur + 0.05);
    mod.stop(t + dur + 0.05);
  }

  private bass(t: number, midi: number, gain: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.frequency.value = hz(midi);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(gain, t + 0.03);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
    o.connect(amp).connect(this.bus!);
    o.start(t);
    o.stop(t + 2.3);
  }
}

function impulse(ctx: AudioContext, seconds: number, decay: number) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}
