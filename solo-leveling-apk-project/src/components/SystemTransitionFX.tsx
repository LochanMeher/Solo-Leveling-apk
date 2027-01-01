import React, { useEffect, useState } from 'react';
import { useGame } from '../context/GameContext';
import { playSystemClickSound } from '../utils/audio';

interface TapRipple {
  id: number;
  x: number;
  y: number;
  tone: 'blue' | 'violet';
}

/**
 * Full-screen compositor-only holographic FX layer inspired by the
 * Solo Leveling movie System UI:
 * - Center horizontal aperture slit flash + scanline sweep on transitions.
 * - Radial energy burst on quest/gate/achievement/workout completion.
 * - Electric-blue/violet tap ripple flare + glassy System click audio on taps.
 */
export const SystemTransitionFX: React.FC = () => {
  const { state, transitionSeq, clearBurst } = useGame();
  const [showSweep, setShowSweep] = useState(false);
  const [ripples, setRipples] = useState<TapRipple[]>([]);

  useEffect(() => {
    if (transitionSeq === 0) return;
    setShowSweep(true);
    const t = window.setTimeout(() => setShowSweep(false), 540);
    return () => window.clearTimeout(t);
  }, [transitionSeq]);

  useEffect(() => {
    let rippleCounter = 0;

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const interactive = target.closest('button, a, [role="button"], select, input[type="range"]') as HTMLElement | null;
      if (!interactive) return;
      if ((interactive as HTMLButtonElement).disabled) return;

      rippleCounter += 1;
      const id = Date.now() + rippleCounter;
      const tone: 'blue' | 'violet' = rippleCounter % 3 === 0 ? 'violet' : 'blue';
      setRipples((prev) => [...prev.slice(-4), { id, x: e.clientX, y: e.clientY, tone }]);
      window.setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== id));
      }, 420);

      if (!interactive.dataset.majorSound) {
        window.setTimeout(() => {
          playSystemClickSound(state.profile.soundEnabled);
        }, 12);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown, { passive: true });
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [state.profile.soundEnabled]);

  return (
    <div className="pointer-events-none fixed inset-0 z-[80] overflow-hidden" aria-hidden="true">
      {/* Interactive Holographic Tap Ripples */}
      {ripples.map((r) => (
        <span
          key={r.id}
          className="animate-tap-ripple absolute -translate-x-1/2 -translate-y-1/2 rounded-full border"
          style={{
            left: `${r.x}px`,
            top: `${r.y}px`,
            width: '44px',
            height: '44px',
            borderColor: r.tone === 'violet' ? 'rgba(167,139,250,0.88)' : 'rgba(115,204,255,0.9)',
            boxShadow:
              r.tone === 'violet'
                ? '0 0 22px rgba(139,92,246,0.5), inset 0 0 10px rgba(167,139,250,0.3)'
                : '0 0 22px rgba(43,156,255,0.5), inset 0 0 10px rgba(115,204,255,0.3)',
          }}
        />
      ))}

      {/* Movie-Style Holographic Window Aperture Slit + Scanline Sweep */}
      {showSweep && (
        <div key={`sweep-${transitionSeq}`} className="absolute inset-0">
          {/* Center horizontal aperture light line */}
          <div
            className="animate-edge-flash absolute left-6 right-6 top-1/2 -translate-y-1/2 h-[1.5px]"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(43,156,255,0.65) 22%, rgba(230,244,255,0.92) 50%, rgba(139,92,246,0.65) 78%, transparent 100%)',
              boxShadow: '0 0 26px rgba(64,176,255,0.75)',
            }}
          />

          {/* Vertical hologram scan wave */}
          <div
            className="animate-scan-sweep absolute left-0 right-0 top-0 h-32"
            style={{
              background:
                'linear-gradient(180deg, transparent 0%, rgba(43,156,255,0.05) 35%, rgba(115,204,255,0.2) 72%, rgba(139,92,246,0.28) 92%, transparent 100%)',
            }}
          />

          {/* Crisp top & bottom luminous frame lines */}
          <div
            className="animate-edge-flash absolute top-0 left-0 right-0 h-[2px]"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, #2b9cff 25%, #e6f4ff 50%, #8b5cf6 75%, transparent 100%)',
              boxShadow: '0 0 20px rgba(64,176,255,0.85)',
            }}
          />
          <div
            className="animate-edge-flash absolute bottom-0 left-0 right-0 h-[2px]"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, #8b5cf6 25%, #e6f4ff 50%, #2b9cff 75%, transparent 100%)',
              boxShadow: '0 0 20px rgba(139,92,246,0.8)',
            }}
          />

          {/* Side glass rail beams */}
          <div
            className="animate-side-beam absolute top-6 bottom-6 left-0 w-[2px]"
            style={{
              background: 'linear-gradient(180deg, transparent 0%, rgba(91,183,255,0.8) 50%, transparent 100%)',
            }}
          />
          <div
            className="animate-side-beam absolute top-6 bottom-6 right-0 w-[2px]"
            style={{
              background: 'linear-gradient(180deg, transparent 0%, rgba(167,139,250,0.8) 50%, transparent 100%)',
            }}
          />
        </div>
      )}

      {/* Quest Clear / Gate Clear / Achievement / Workout Finish Energy Burst */}
      {clearBurst && (
        <div key={`burst-${clearBurst.seq}`} className="absolute inset-0 flex items-center justify-center">
          <div
            className="animate-clear-vignette absolute inset-0"
            style={{
              background:
                clearBurst.tone === 'violet'
                  ? 'radial-gradient(circle at center, rgba(139,92,246,0.26) 0%, rgba(43,156,255,0.1) 44%, transparent 78%)'
                  : 'radial-gradient(circle at center, rgba(43,156,255,0.28) 0%, rgba(139,92,246,0.1) 44%, transparent 78%)',
            }}
          />
          <div
            className="animate-burst-ring h-52 w-52 rounded-full border-2"
            style={{
              borderColor: clearBurst.tone === 'violet' ? 'rgba(184,158,255,0.9)' : 'rgba(115,204,255,0.92)',
              boxShadow:
                clearBurst.tone === 'violet'
                  ? '0 0 46px rgba(139,92,246,0.6), inset 0 0 32px rgba(167,139,250,0.34)'
                  : '0 0 46px rgba(43,156,255,0.6), inset 0 0 32px rgba(115,204,255,0.34)',
            }}
          />
        </div>
      )}
    </div>
  );
};
