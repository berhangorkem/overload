/** Shared Web Audio context for the 3-minute rest alert. All failures are silent. */
let ctx: AudioContext | null = null;

type AudioCtor = typeof AudioContext;

/** Create/resume the shared context. Call inside a user gesture (the ✓ tap) so iOS allows later beeps. */
export function unlockAudio(): void {
  try {
    const nav = navigator as unknown as { audioSession?: { type?: string } };
    if (nav.audioSession) nav.audioSession.type = 'playback'; // iOS: ignore the silent switch
  } catch {
    /* ignore */
  }
  try {
    if (!ctx || ctx.state === 'closed') {
      const w = window as unknown as { AudioContext?: AudioCtor; webkitAudioContext?: AudioCtor };
      const Ctor = w.AudioContext ?? w.webkitAudioContext;
      if (!Ctor) return;
      ctx = new Ctor();
    }
    // covers 'suspended' and iOS 'interrupted'
    if (ctx.state !== 'running') void ctx.resume().catch(() => undefined);
  } catch {
    /* ignore */
  }
}

/** Two short pulses (~0.25 s total) plus a vibration where supported. */
export function playRestAlert(): void {
  try {
    navigator.vibrate?.(200);
  } catch {
    /* ignore */
  }
  try {
    if (!ctx || ctx.state !== 'running') return;
    const c = ctx;
    const t0 = c.currentTime;
    for (const offset of [0, 0.15]) {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sine';
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, t0 + offset);
      gain.gain.exponentialRampToValueAtTime(0.3, t0 + offset + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + offset + 0.1);
      osc.connect(gain).connect(c.destination);
      osc.start(t0 + offset);
      osc.stop(t0 + offset + 0.11);
    }
  } catch {
    /* ignore */
  }
}
