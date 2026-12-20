// Background music: "Soft - Soft Music" by leberch, from Pixabay
// (https://pixabay.com/music/soft-house-soft-soft-music-580538/),
// used under the Pixabay Content License. Re-encoded to 112 kbps AAC.
// The file only loads once the visitor first clicks, taps or presses a key.

export const MUSIC_CREDIT = "Music: “Soft – Soft Music” by leberch (Pixabay)";
const SRC = "/audio/soft-music-leberch.m4a";
const VOLUME = 0.55;

export class Ambient {
  private audio: HTMLAudioElement | null = null;
  private raf = 0;
  playing = false;

  start() {
    if (!this.audio) {
      this.audio = new Audio(SRC);
      this.audio.loop = true;
      this.audio.volume = 0;
    }
    this.playing = true;
    void this.audio.play().catch(() => {
      this.playing = false;
    });
    this.fade(VOLUME, 1.6);
  }

  stop() {
    if (!this.audio) return;
    this.playing = false;
    this.fade(0, 0.5, () => this.audio?.pause());
  }

  // HTMLAudioElement volume has no ramp of its own, so step it each frame
  private fade(to: number, seconds: number, done?: () => void) {
    cancelAnimationFrame(this.raf);
    const a = this.audio!;
    const from = a.volume;
    const t0 = performance.now();
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / (seconds * 1000));
      a.volume = from + (to - from) * k * k * (3 - 2 * k);
      if (k < 1) this.raf = requestAnimationFrame(tick);
      else done?.();
    };
    this.raf = requestAnimationFrame(tick);
  }
}
