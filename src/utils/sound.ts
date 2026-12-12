let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export type ChessSoundType =
  | 'move'
  | 'capture'
  | 'check'
  | 'castle'
  | 'great'
  | 'brilliant'
  | 'win'
  | 'lose'
  | 'draw';

export function playChessSound(type: ChessSoundType, enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  const playTone = (
    freqStart: number,
    freqEnd: number,
    duration: number,
    gainVal: number,
    wave: OscillatorType = 'triangle',
    delay = 0
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freqStart, now + delay);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + delay + duration);

    gain.gain.setValueAtTime(0.001, now + delay);
    gain.gain.linearRampToValueAtTime(gainVal, now + delay + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + delay + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + delay);
    osc.stop(now + delay + duration + 0.02);
  };

  switch (type) {
    case 'move':
      playTone(210, 110, 0.065, 0.14, 'triangle');
      break;
    case 'capture':
      playTone(190, 82, 0.085, 0.14, 'triangle');
      playTone(280, 125, 0.055, 0.06, 'sine', 0.008);
      break;
    case 'castle':
      playTone(220, 120, 0.06, 0.14, 'triangle', 0);
      playTone(250, 130, 0.06, 0.14, 'triangle', 0.075);
      break;
    case 'check':
      playTone(540, 440, 0.14, 0.16, 'sine');
      playTone(820, 660, 0.12, 0.08, 'triangle', 0.02);
      break;
    case 'great':
      // Punchy, rewarding electric-blue chime
      playTone(165, 95, 0.09, 0.11, 'sine', 0);
      playTone(587.33, 587.33, 0.15, 0.11, 'triangle', 0.01);
      playTone(880, 880, 0.22, 0.12, 'sine', 0.07);
      playTone(1174.66, 1174.66, 0.28, 0.08, 'sine', 0.13);
      break;
    case 'brilliant':
      // Epic cinematic sub-impact + cascading crystalline E-major-9 shimmer chord
      playTone(125, 48, 0.26, 0.15, 'sine', 0);
      playTone(329.63, 329.63, 0.34, 0.08, 'triangle', 0.01);
      playTone(493.88, 493.88, 0.34, 0.08, 'sine', 0.04);
      playTone(659.25, 659.25, 0.32, 0.11, 'sine', 0.06);
      playTone(830.61, 830.61, 0.34, 0.1, 'triangle', 0.1);
      playTone(987.77, 987.77, 0.38, 0.11, 'sine', 0.14);
      playTone(1318.51, 1318.51, 0.44, 0.12, 'sine', 0.18);
      playTone(1661.22, 1661.22, 0.46, 0.08, 'triangle', 0.22);
      playTone(1975.53, 1975.53, 0.55, 0.09, 'sine', 0.26);
      playTone(2637.02, 2637.02, 0.5, 0.045, 'sine', 0.31);
      break;
    case 'win':
      playTone(392, 392, 0.12, 0.12, 'triangle', 0);
      playTone(493.88, 493.88, 0.12, 0.12, 'triangle', 0.09);
      playTone(587.33, 587.33, 0.24, 0.15, 'triangle', 0.18);
      break;
    case 'lose':
      playTone(311.13, 290, 0.16, 0.12, 'triangle', 0);
      playTone(261.63, 220, 0.28, 0.13, 'triangle', 0.14);
      break;
    case 'draw':
      playTone(349.23, 349.23, 0.14, 0.1, 'sine', 0);
      playTone(349.23, 349.23, 0.18, 0.1, 'sine', 0.16);
      break;
  }
}
