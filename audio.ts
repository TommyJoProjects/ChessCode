let audio: AudioContext | undefined;
export function unlock() {
  if (!window.AudioContext) return;
  audio ??= new AudioContext();
  if (audio.state === "suspended") void audio.resume();
}
export function sound(san: string) {
  unlock();
  const c = audio;
  if (!c) return;
  function strike(freq: number, delay: number, length: number, level: number) {
    if (!c) return;
    const t = c.currentTime + delay,
      o = c.createOscillator(),
      g = c.createGain();
    o.frequency.setValueAtTime(freq * 1.18, t);
    o.frequency.exponentialRampToValueAtTime(freq, t + 0.009);
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + length);
  }
  const capture = san.includes("x");
  if (capture) {
    strike(260, 0, 0.14, 0.36);
    strike(1350, 0, 0.06, 0.12);
  }
  const d = capture ? 0.065 : 0;
  strike(480, d, 0.095, 0.28);
  strike(840, d, 0.055, 0.16);
  strike(2160, d, 0.025, 0.07);
  if (/[+#]/.test(san)) {
    strike(880, d + 0.07, 0.28, 0.12);
    strike(1175, d + 0.15, 0.36, 0.11);
  }
}
