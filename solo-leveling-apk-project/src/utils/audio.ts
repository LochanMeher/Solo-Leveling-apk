const SYSTEM_SOUND_SRC = '/assets/aistudio/solo_leveling_system_b7dd3a9a.mp3';

let sharedAudio: HTMLAudioElement | null = null;
let sharedCtx: AudioContext | null = null;
let lastMajorPlayedAt = 0;
let lastClickPlayedAt = 0;
let unlocked = false;

function getAudio(): HTMLAudioElement | null {
  if (typeof window === 'undefined') return null;
  if (!sharedAudio) {
    sharedAudio = new Audio(SYSTEM_SOUND_SRC);
    sharedAudio.preload = 'auto';
    sharedAudio.volume = 0.72;
  }
  return sharedAudio;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    sharedCtx = new AudioCtx();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

export function unlockSystemAudio() {
  if (unlocked || typeof window === 'undefined') return;
  const audio = getAudio();
  if (audio) {
    try {
      audio.load();
    } catch {
      // ignore preload errors
    }
  }
  try {
    getAudioContext();
  } catch {
    // ignore ctx errors
  }
  unlocked = true;
}

/**
 * User's uploaded SOLO LEVELING system sound.
 * Reserved exclusively for major events: opening a workout, opening quests,
 * finishing a quest/gate/workout/level-up, or saving data.
 */
export function playTransitionSound(enabled: boolean, options?: { force?: boolean; volume?: number }) {
  if (!enabled || typeof window === 'undefined') return;
  const now = Date.now();
  if (!options?.force && now - lastMajorPlayedAt < 220) return;
  lastMajorPlayedAt = now;

  try {
    const audio = getAudio();
    if (!audio) return;
    audio.pause();
    audio.currentTime = 0;
    audio.volume = options?.volume ?? 0.68;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Autoplay blocked before first gesture
      });
    }
  } catch {
    // Ignore audio errors on constrained devices
  }
}

/**
 * Movie-inspired translucent hologram HUD click:
 * crisp glassy crystal transient + delicate resonant sine echo + soft low weight.
 */
export function playSystemClickSound(enabled: boolean, options?: { force?: boolean }) {
  if (!enabled || typeof window === 'undefined') return;
  const now = Date.now();
  if (!options?.force && now - lastMajorPlayedAt < 280) return;
  if (!options?.force && now - lastClickPlayedAt < 45) return;
  lastClickPlayedAt = now;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    // 1. Glassy crystal edge transient
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(1920, t);
    osc1.frequency.exponentialRampToValueAtTime(980, t + 0.042);
    gain1.gain.setValueAtTime(0.001, t);
    gain1.gain.exponentialRampToValueAtTime(0.072, t + 0.003);
    gain1.gain.exponentialRampToValueAtTime(0.001, t + 0.068);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(t);
    osc1.stop(t + 0.072);

    // 2. Subtle harmonic shimmer overtone (hologram pane resonance)
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(2880, t + 0.006);
    osc2.frequency.exponentialRampToValueAtTime(2200, t + 0.055);
    gain2.gain.setValueAtTime(0.001, t + 0.006);
    gain2.gain.exponentialRampToValueAtTime(0.025, t + 0.01);
    gain2.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(t + 0.006);
    osc2.stop(t + 0.07);

    // 3. Soft midnight sub-thump for tactile depth
    const osc3 = ctx.createOscillator();
    const gain3 = ctx.createGain();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(210, t);
    osc3.frequency.exponentialRampToValueAtTime(92, t + 0.04);
    gain3.gain.setValueAtTime(0.001, t);
    gain3.gain.exponentialRampToValueAtTime(0.048, t + 0.003);
    gain3.gain.exponentialRampToValueAtTime(0.001, t + 0.046);
    osc3.connect(gain3);
    gain3.connect(ctx.destination);
    osc3.start(t);
    osc3.stop(t + 0.05);
  } catch {
    // Ignore Web Audio errors on restricted browsers
  }
}

/**
 * Brief holographic slit-open sound when expanding System windows/modals.
 */
export function playWindowOpenSound(enabled: boolean) {
  if (!enabled || typeof window === 'undefined') return;
  const now = Date.now();
  if (now - lastMajorPlayedAt < 260) return;
  lastClickPlayedAt = now;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, t);
    osc.frequency.exponentialRampToValueAtTime(1180, t + 0.095);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(0.065, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.15);

    const bell = ctx.createOscillator();
    const bellGain = ctx.createGain();
    bell.type = 'triangle';
    bell.frequency.setValueAtTime(1760, t + 0.055);
    bellGain.gain.setValueAtTime(0.001, t + 0.055);
    bellGain.gain.exponentialRampToValueAtTime(0.04, t + 0.065);
    bellGain.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
    bell.connect(bellGain);
    bellGain.connect(ctx.destination);
    bell.start(t + 0.055);
    bell.stop(t + 0.2);
  } catch {
    // ignore
  }
}

/**
 * Subtle descending glass retract when dismissing a System window/modal.
 */
export function playWindowCloseSound(enabled: boolean) {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(920, t);
    osc.frequency.exponentialRampToValueAtTime(320, t + 0.08);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(0.045, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.095);
  } catch {
    // ignore
  }
}

/**
 * Crisp ascending blue-crystal chime when checking off a gym set.
 */
export function playSetCheckSound(enabled: boolean) {
  if (!enabled || typeof window === 'undefined') return;
  const now = Date.now();
  if (now - lastMajorPlayedAt < 240) return;
  lastClickPlayedAt = now;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const notes = [698.46, 1046.5, 1396.91];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 2 ? 'sine' : 'triangle';
      const start = t + idx * 0.045;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(idx === 2 ? 0.055 : 0.075, start + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.17);
    });
  } catch {
    // ignore
  }
}

/**
 * Optional crisp chime when the gym rest timer reaches zero.
 */
export function playRestCompleteChime(enabled: boolean) {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = [587.33, 880, 1174.66];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.11);
      gain.gain.setValueAtTime(0.001, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.11 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.38);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.4);
    });
  } catch {
    // ignore
  }
}
