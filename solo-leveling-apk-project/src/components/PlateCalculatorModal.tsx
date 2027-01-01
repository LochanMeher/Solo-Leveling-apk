import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useGame } from '../context/GameContext';
import { calculateBarbellPlates, toDisplayWeight } from '../utils/progression';

interface Props {
  initialWeightKg?: number;
  onClose: () => void;
}

const PLATE_COLORS: Record<number, string> = {
  25: 'bg-rose-500',
  45: 'bg-[#2b9cff]',
  20: 'bg-[#2b9cff]',
  35: 'bg-amber-400',
  15: 'bg-amber-400',
  10: 'bg-emerald-500',
  5: 'bg-slate-200 text-slate-900',
  2.5: 'bg-slate-500',
  1.25: 'bg-violet-400',
};

export const PlateCalculatorModal: React.FC<Props> = ({ initialWeightKg = 60, onClose }) => {
  const { state, updateProfile } = useGame();
  const unit = state.profile.unit;
  const defaultBar = unit === 'lb' ? 45 : state.profile.barWeightKg || 20;

  const [target, setTarget] = useState(
    String(Math.max(defaultBar, toDisplayWeight(initialWeightKg, unit) || (unit === 'lb' ? 135 : 60)))
  );
  const [barWeight, setBarWeight] = useState(String(defaultBar));

  const targetNum = Math.max(0, Number(target) || 0);
  const barNum = Math.max(0, Number(barWeight) || 0);
  const calc = calculateBarbellPlates(targetNum, barNum, unit);

  const flatPlates: number[] = [];
  calc.platesPerSide.forEach((p) => {
    for (let i = 0; i < p.count; i++) flatPlates.push(p.weight);
  });

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl system-panel p-5 animate-sheet-up space-y-4">
        <div className="w-10 h-1 rounded-full bg-[#6e98e6]/30 mx-auto sm:hidden" />
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-[var(--font-heading)] text-lg font-bold text-white">Plate Calculator</h3>
            <p className="text-xs text-[#8ea0c4]">Symmetric load per side ({unit})</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#8ea0c4] hover:text-white cursor-pointer"
            aria-label="Close plate calculator"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-[#8ea0c4] mb-1">Target Total ({unit})</label>
            <input
              type="number"
              step={unit === 'lb' ? 5 : 2.5}
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#6e98e6]/25 bg-[#091224] px-3 text-base font-bold text-white num-tabular focus:border-[#2b9cff] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-[#8ea0c4] mb-1">Barbell ({unit})</label>
            <input
              type="number"
              step={2.5}
              value={barWeight}
              onChange={(e) => {
                setBarWeight(e.target.value);
                if (unit === 'kg' && Number(e.target.value) > 0) {
                  updateProfile({ barWeightKg: Number(e.target.value) });
                }
              }}
              className="w-full min-h-[44px] rounded-xl border border-[#6e98e6]/25 bg-[#091224] px-3 text-base font-bold text-white num-tabular focus:border-[#2b9cff] focus:outline-none"
            />
          </div>
        </div>

        {/* Visual Sleeve Bar */}
        <div className="rounded-xl bg-[#070d1c] border border-[#6e98e6]/14 p-5 flex items-center justify-center min-h-[116px] overflow-x-auto">
          {flatPlates.length === 0 ? (
            <span className="text-xs text-[#8ea0c4]">Empty barbell ({barNum} {unit})</span>
          ) : (
            <div className="flex items-center">
              <div className="h-3 w-12 rounded-l bg-slate-400/70" />
              <div className="h-10 w-2.5 bg-slate-300 rounded-sm mr-0.5" />
              <div className="flex items-center gap-1">
                {flatPlates.map((w, idx) => {
                  const hClass = w >= 20 ? 'h-20' : w >= 10 ? 'h-16' : w >= 5 ? 'h-12' : 'h-10';
                  const colorClass = PLATE_COLORS[w] || 'bg-[#8b5cf6]';
                  return (
                    <div
                      key={idx}
                      className={`${hClass} min-w-[26px] px-1 rounded flex items-center justify-center text-[10px] font-bold num-tabular text-white shadow ${colorClass}`}
                    >
                      {w}
                    </div>
                  );
                })}
              </div>
              <div className="h-3 w-8 rounded-r bg-slate-400/60 ml-0.5" />
            </div>
          )}
        </div>

        <div className="space-y-1.5 text-xs">
          <div className="flex justify-between text-[#cbd8f6] num-tabular">
            <span>Achieved total</span>
            <span className="font-bold text-white">{calc.achievedTotal} {unit}</span>
          </div>
          {calc.platesPerSide.length > 0 && (
            <div className="text-[#8ea0c4] num-tabular">
              Each side:{' '}
              {calc.platesPerSide.map((p) => `${p.count}×${p.weight}`).join(' + ')} {unit}
            </div>
          )}
          {calc.remainder > 0 && (
            <div className="text-amber-300 num-tabular">
              Remainder: {calc.remainder} {unit} (smaller plates needed)
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] rounded-xl bg-[#2b9cff] text-[#040a16] text-sm font-bold cursor-pointer"
        >
          Done
        </button>
      </div>
    </div>
  );
};
