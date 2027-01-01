const SOUND_PREF_KEY = 'thuli_sound_enabled_v1';

let sharedCtx: AudioContext | null = null;
let ringInterval: number | null = null;
let ringbackInterval: number | null = null;

export function getSoundEnabled(): boolean {
  try {
    return localStorage.getItem(SOUND_PREF_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(SOUND_PREF_KEY, enabled ? 'on' : 'off');
  } catch {
    // Ignore storage errors
  }
  if (!enabled) {
    stopAllRingSounds();
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  try {
    if (!sharedCtx) {
      sharedCtx = new Ctx();
    }
    if (sharedCtx.state === 'suspended') {
      void sharedCtx.resume().catch(() => {
        // Browser may still require a user gesture
      });
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

/**
 * Unlocks Web Audio on the first user tap/click so incoming call ringtones
 * and message chimes can play immediately when events arrive later.
 */
export function unlockAudio(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {
        // Ignore
      });
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.02);
  } catch {
    // Ignore audio unlock errors
  }
}

function playTone(
  freq: number,
  startOffset: number,
  duration: number,
  volume: number,
  type: OscillatorType = 'sine',
): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.04);
  } catch {
    // Ignore playback failures
  }
}

export function vibratePattern(pattern: number | number[]): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Vibration unavailable (e.g. iOS Safari or desktop)
  }
}

function playRingBurst(): void {
  if (!getSoundEnabled()) return;
  // Warm, clear 3-note melodic chime repeated twice so she unmistakably hears it
  playTone(659.25, 0.0, 0.24, 0.22, 'sine'); // E5
  playTone(880.0, 0.14, 0.26, 0.22, 'sine'); // A5
  playTone(1046.5, 0.28, 0.34, 0.2, 'sine'); // C6

  playTone(659.25, 0.85, 0.24, 0.22, 'sine'); // E5
  playTone(880.0, 0.99, 0.26, 0.22, 'sine'); // A5
  playTone(1046.5, 1.13, 0.36, 0.2, 'sine'); // C6

  vibratePattern([450, 180, 450, 180]);
}

function playRingbackBurst(): void {
  if (!getSoundEnabled()) return;
  // Soft distant caller ringback tone (classic dual-tone cadence, gentle volume)
  playTone(440, 0.0, 0.85, 0.055, 'sine');
  playTone(480, 0.0, 0.85, 0.055, 'sine');
}

export function stopAllRingSounds(): void {
  if (ringInterval !== null) {
    window.clearInterval(ringInterval);
    ringInterval = null;
  }
  if (ringbackInterval !== null) {
    window.clearInterval(ringbackInterval);
    ringbackInterval = null;
  }
  vibratePattern(0);
}

export function startIncomingRingtone(): () => void {
  stopAllRingSounds();
  if (!getSoundEnabled()) return () => {};
  playRingBurst();
  ringInterval = window.setInterval(playRingBurst, 2600);
  return () => {
    stopAllRingSounds();
  };
}

export function startRingbackTone(): () => void {
  stopAllRingSounds();
  if (!getSoundEnabled()) return () => {};
  playRingbackBurst();
  ringbackInterval = window.setInterval(playRingbackBurst, 3000);
  return () => {
    stopAllRingSounds();
  };
}

export function playMessageChime(): void {
  if (!getSoundEnabled()) return;
  playTone(587.33, 0.0, 0.16, 0.11, 'sine'); // D5
  playTone(880.0, 0.1, 0.24, 0.1, 'sine'); // A5
  vibratePattern([100, 60, 100]);
}

export function playCareAlertChime(): void {
  if (!getSoundEnabled()) return;
  playTone(523.25, 0.0, 0.2, 0.14, 'sine'); // C5
  playTone(659.25, 0.13, 0.22, 0.14, 'sine'); // E5
  playTone(783.99, 0.26, 0.34, 0.14, 'sine'); // G5
  vibratePattern([220, 100, 220, 100, 220]);
}

export function playTestAlert(): void {
  unlockAudio();
  if (!getSoundEnabled()) return;
  playRingBurst();
}

export function vibrateHeartbeat(): void {
  vibratePattern([90, 80, 150, 260, 90, 80, 150]);
}

export function playHeartbeatPulseTone(): void {
  unlockAudio();
  vibrateHeartbeat();
  if (!getSoundEnabled()) return;
  // Soft warm lub-dub double heartbeat chime
  playTone(174.61, 0.0, 0.14, 0.16, 'sine'); // F3 lub
  playTone(220.0, 0.12, 0.2, 0.14, 'sine'); // A3 dub
  playTone(174.61, 0.55, 0.14, 0.15, 'sine');
  playTone(220.0, 0.67, 0.22, 0.13, 'sine');
}
