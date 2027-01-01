import React from 'react';
import { Award, CheckCircle2, Trophy, X } from 'lucide-react';
import { useGame } from '../context/GameContext';
import { formatWeight } from '../utils/progression';

const LOGO_SRC = '/assets/aistudio/db7037de7e594360eff498c1da97fcda_907c47d0.jpg';

export const ToastStack: React.FC = () => {
  const { toasts, dismissToast } = useGame();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-16 right-4 left-4 sm:left-auto sm:w-80 z-[60] flex flex-col gap-2 pointer-events-none">
      {toasts.map((t) => {
        const borderColor =
          t.tone === 'violet'
            ? 'border-[#8b5cf6]/50'
            : t.tone === 'emerald'
            ? 'border-emerald-400/50'
            : t.tone === 'amber'
            ? 'border-amber-400/50'
            : 'border-[#2b9cff]/50';
        const iconColor =
          t.tone === 'violet'
            ? 'text-[#a78bfa]'
            : t.tone === 'emerald'
            ? 'text-emerald-300'
            : t.tone === 'amber'
            ? 'text-amber-300'
            : 'text-[#5bb7ff]';

        return (
          <div
            key={t.id}
            className={`pointer-events-auto system-rim flex items-start gap-3 rounded-xl bg-[#071127]/94 border ${borderColor} p-3.5 shadow-[0_12px_36px_rgba(0,0,0,0.65),0_0_24px_rgba(43,156,255,0.14)] backdrop-blur-xl animate-modal-in`}
          >
            <CheckCircle2 className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`} />
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-semibold tracking-widest uppercase text-[#7eb8ff]">Notice</p>
              <p className="text-sm font-semibold text-white leading-tight mt-0.5">{t.title}</p>
              {t.subtitle && <p className="mt-0.5 text-xs text-[#9cb0d8]">{t.subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="text-[#6f82aa] hover:text-white p-0.5 cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

export const LevelUpModal: React.FC = () => {
  const { levelUpEvent, dismissLevelUp } = useGame();
  if (!levelUpEvent) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Level Up"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-[#2b9cff]/45 bg-[#080f22] p-6 text-center shadow-[0_0_80px_rgba(43,156,255,0.22)] animate-modal-in">
        <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-72 -translate-x-1/2 rounded-full bg-[#2b9cff]/25 blur-3xl animate-aura" />
        <div className="pointer-events-none absolute -bottom-24 right-0 h-44 w-44 rounded-full bg-[#8b5cf6]/25 blur-3xl" />

        <div className="relative flex flex-col items-center">
          <div className="h-20 w-20 overflow-hidden rounded-2xl border border-[#8b5cf6]/60 shadow-[0_0_32px_rgba(139,92,246,0.35)]">
            <img src={LOGO_SRC} alt="SOLO LEVELING emblem" referrerPolicy="no-referrer" className="h-full w-full object-cover object-top" />
          </div>

          <p className="mt-4 text-xs font-medium tracking-widest text-[#5bb7ff]">
            {levelUpEvent.rankedUp ? 'RANK PROMOTION' : 'LEVEL UP'}
          </p>

          <h2 className="mt-1 font-[var(--font-display)] text-5xl font-extrabold tracking-tight text-white">
            Level {levelUpEvent.newLevel}
          </h2>

          <p className="mt-1 text-sm text-[#a6b8db]">{levelUpEvent.source}</p>

          {levelUpEvent.rankedUp ? (
            <div className="mt-4 w-full rounded-xl border border-[#8b5cf6]/40 bg-[#121633]/80 p-3.5">
              <p className="text-xs text-[#a6b8db]">Promoted from {levelUpEvent.previousRank.label}</p>
              <p className="mt-0.5 text-lg font-bold text-[#c4b5fd]">
                {levelUpEvent.newRank.label} · {levelUpEvent.newRank.title}
              </p>
            </div>
          ) : (
            <div className="mt-4 flex items-center gap-3 text-sm text-[#cbd8f6] num-tabular">
              <span>Lv {levelUpEvent.previousLevel}</span>
              <span aria-hidden="true">→</span>
              <span className="font-bold text-[#5bb7ff]">Lv {levelUpEvent.newLevel}</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#c4b5fd]">+{levelUpEvent.xpGained} XP</span>
            </div>
          )}

          <button
            type="button"
            onClick={dismissLevelUp}
            className="mt-6 w-full min-h-[48px] rounded-xl bg-[#2b9cff] text-sm font-bold text-[#040a16] transition hover:bg-[#5bb7ff] active:scale-[0.98] cursor-pointer"
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
};

export const SessionSummaryModal: React.FC = () => {
  const { lastSessionSummary, dismissSessionSummary, state, switchTab } = useGame();
  if (!lastSessionSummary) return null;

  const mins = Math.max(1, Math.round(lastSessionSummary.durationSec / 60));
  const unit = state.profile.unit;
  const { xpEarned, statGains } = lastSessionSummary;

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Workout Complete Summary"
    >
      <div className="relative w-full max-w-md rounded-2xl system-panel-active p-6 animate-modal-in max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#5bb7ff]">Session Cleared</p>
            <h2 className="mt-1 font-[var(--font-display)] text-3xl font-bold tracking-tight text-white leading-none">
              {lastSessionSummary.name}
            </h2>
            <p className="mt-1.5 text-xs text-[#8ea0c4] num-tabular">
              {mins} min · {lastSessionSummary.completedSets} sets · {formatWeight(lastSessionSummary.totalVolumeKg, unit)}
            </p>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#8b5cf6]/20 text-[#c4b5fd]">
            <Trophy className="w-5 h-5" />
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2.5">
          <div className="rounded-xl bg-[#0c162e] border border-[#6e98e6]/15 p-3">
            <p className="text-[11px] text-[#8ea0c4]">Total XP</p>
            <p className="mt-1 text-lg font-bold text-[#5bb7ff] num-tabular">+{xpEarned.total}</p>
          </div>
          <div className="rounded-xl bg-[#0c162e] border border-[#6e98e6]/15 p-3">
            <p className="text-[11px] text-[#8ea0c4]">Volume</p>
            <p className="mt-1 text-base font-bold text-white num-tabular truncate">
              {formatWeight(lastSessionSummary.totalVolumeKg, unit, false)} {unit}
            </p>
          </div>
          <div className="rounded-xl bg-[#0c162e] border border-[#6e98e6]/15 p-3">
            <p className="text-[11px] text-[#8ea0c4]">New PRs</p>
            <p className="mt-1 text-lg font-bold text-[#c4b5fd] num-tabular">{lastSessionSummary.prCount}</p>
          </div>
        </div>

        <div className="mt-4 divide-y divide-[#6e98e6]/12 border-t border-b border-[#6e98e6]/12 text-xs">
          <div className="flex justify-between py-2 text-[#cbd8f6]">
            <span>Base session reward</span>
            <span className="num-tabular font-medium">+{xpEarned.baseWorkout} XP</span>
          </div>
          <div className="flex justify-between py-2 text-[#cbd8f6]">
            <span>Working sets ({lastSessionSummary.completedSets})</span>
            <span className="num-tabular font-medium">+{xpEarned.setsXP} XP</span>
          </div>
          <div className="flex justify-between py-2 text-[#cbd8f6]">
            <span>Training volume</span>
            <span className="num-tabular font-medium">+{xpEarned.volumeXP} XP</span>
          </div>
          {xpEarned.rirBonus > 0 && (
            <div className="flex justify-between py-2 text-[#cbd8f6]">
              <span>RIR effort tracking</span>
              <span className="num-tabular font-medium">+{xpEarned.rirBonus} XP</span>
            </div>
          )}
          {xpEarned.prBonus > 0 && (
            <div className="flex justify-between py-2 text-[#c4b5fd]">
              <span>Personal records ({lastSessionSummary.prCount})</span>
              <span className="num-tabular font-semibold">+{xpEarned.prBonus} XP</span>
            </div>
          )}
          {xpEarned.streakBonus > 0 && (
            <div className="flex justify-between py-2 text-[#5bb7ff]">
              <span>Streak multiplier</span>
              <span className="num-tabular font-semibold">+{xpEarned.streakBonus} XP</span>
            </div>
          )}
        </div>

        {Object.keys(statGains).length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
            <Award className="w-4 h-4 text-[#a78bfa] shrink-0" />
            {Object.entries(statGains).map(([key, val]) => (
              <span key={key} className="text-[#e6eeff] num-tabular">
                <span className="text-[#8ea0c4]">{key}</span> +{val}
              </span>
            ))}
          </div>
        )}

        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              dismissSessionSummary();
              switchTab('progress');
            }}
            className="min-h-[46px] rounded-xl border border-[#6e98e6]/25 bg-white/5 text-sm font-medium text-white hover:bg-white/10 transition cursor-pointer"
          >
            View Progress
          </button>
          <button
            type="button"
            onClick={() => {
              dismissSessionSummary();
              switchTab('status');
            }}
            className="min-h-[46px] rounded-xl bg-[#2b9cff] text-sm font-bold text-[#040a16] hover:bg-[#5bb7ff] transition cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
