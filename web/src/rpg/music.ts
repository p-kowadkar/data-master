let context: AudioContext | undefined;

export function chime(sound: 'clear' | 'miss' | 'find' | 'cast') {
  if (!window.AudioContext) return;
  try {
    context ??= new AudioContext();
    const ctx = context;
    if (ctx.state === 'suspended') void ctx.resume();
    const notes = {
      clear: [523, 659, 784, 1047], miss: [294, 220], find: [659, 988, 1319], cast: [440, 880],
    }[sound];
    notes.forEach((frequency, i) => {
      const tone = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = ctx.currentTime + i * 0.095;
      tone.type = 'triangle';
      tone.frequency.value = frequency;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.075, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
      tone.connect(gain).connect(ctx.destination);
      tone.start(t);
      tone.stop(t + 0.37);
    });
  } catch { /* Playing without audio is fine. */ }
}
