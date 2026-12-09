// A quiet ambient score, synthesised in the browser: slow chords in a long
// reverb, an occasional high bell, and faint room tone. No audio files.

const CHORDS = [
  [146.83, 220.0, 277.18, 329.63, 369.99], // Dmaj9
  [123.47, 185.0, 220.0, 293.66, 329.63], // Bm11
  [98.0, 146.83, 185.0, 246.94, 277.18], // Gmaj7
  [110.0, 164.81, 246.94, 277.18, 329.63], // Aadd9
];
const BELLS = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66];
const CHORD_SECONDS = 10;

export class Ambient {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private bus: GainNode | null = null;
  private timers: number[] = [];
  private chord = 0;
  playing = false;

  start() {
    if (!this.ctx) this.build();
    const ctx = this.ctx!;
    void ctx.resume();
    this.master!.gain.cancelScheduledValues(ctx.currentTime);
    this.master!.gain.setTargetAtTime(0.55, ctx.currentTime, 1.2);
    if (!this.playing) {
      this.playing = true;
      this.nextChord();
      this.nextBell();
    }
  }

  stop() {
    if (!this.ctx || !this.master) return;
    this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4);
    this.playing = false;
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }

  private build() {
    const ctx = new AudioContext();
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    const reverb = ctx.createConvolver();
    reverb.buffer = impulse(ctx, 6.5, 2.6);
    const wet = ctx.createGain();
    wet.gain.value = 0.6;
    const dry = ctx.createGain();
    dry.gain.value = 0.32;
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 2600;
    const bus = ctx.createGain();
    bus.connect(tone);
    tone.connect(dry).connect(master);
    tone.connect(reverb).connect(wet).connect(master);

    // room tone: brown noise, low-passed
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = last * 3.2;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;
    const nf = ctx.createBiquadFilter();
    nf.type = "lowpass";
    nf.frequency.value = 260;
    const ng = ctx.createGain();
    ng.gain.value = 0.06;
    noise.connect(nf).connect(ng).connect(master);
    noise.start();

    this.ctx = ctx;
    this.master = master;
    this.bus = bus;
  }

  private nextChord() {
    if (!this.playing) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime + 0.05;
    for (const f of CHORDS[this.chord % CHORDS.length]) {
      for (const [type, detune] of [["sine", 0], ["triangle", 5]] as const) {
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.value = f;
        o.detune.value = detune;
        const g = ctx.createGain();
        const peak = type === "sine" ? 0.05 : 0.018;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(peak, t + 3.5);
        g.gain.setValueAtTime(peak, t + CHORD_SECONDS - 1);
        g.gain.linearRampToValueAtTime(0, t + CHORD_SECONDS + 5);
        o.connect(g).connect(this.bus!);
        o.start(t);
        o.stop(t + CHORD_SECONDS + 5.5);
      }
    }
    this.chord++;
    this.timers.push(window.setTimeout(() => this.nextChord(), CHORD_SECONDS * 1000));
  }

  private nextBell() {
    if (!this.playing) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime + 0.02;
    const f = BELLS[Math.floor(Math.random() * BELLS.length)];
    for (const [mult, peak] of [[1, 0.035], [2.01, 0.01], [3.98, 0.004]]) {
      const o = ctx.createOscillator();
      o.frequency.value = f * mult;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 4.5);
      o.connect(g).connect(this.bus!);
      o.start(t);
      o.stop(t + 4.6);
    }
    this.timers.push(window.setTimeout(() => this.nextBell(), 3500 + Math.random() * 5000));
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
