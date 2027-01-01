import React from 'react';
import { AttributeKey } from '../types';

interface Props {
  attributes: Record<AttributeKey, number>;
}

const AXES: { key: AttributeKey; label: string }[] = [
  { key: 'STR', label: 'Strength' },
  { key: 'VIT', label: 'Vitality' },
  { key: 'AGI', label: 'Agility' },
  { key: 'INT', label: 'Discipline' },
  { key: 'PER', label: 'Precision' },
];

export const StatRadar: React.FC<Props> = ({ attributes }) => {
  const size = 240;
  const center = size / 2;
  const radius = 78;
  const maxVal = Math.max(30, ...Object.values(attributes));

  const pointAt = (index: number, factor: number) => {
    const angle = (-Math.PI / 2) + (index * 2 * Math.PI) / AXES.length;
    return {
      x: center + Math.cos(angle) * radius * factor,
      y: center + Math.sin(angle) * radius * factor,
    };
  };

  const rings = [0.25, 0.5, 0.75, 1];
  const dataPoints = AXES.map((a, i) => pointAt(i, Math.max(0.18, attributes[a.key] / maxVal)));
  const dataPolygon = dataPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <div className="flex flex-col items-center">
      <svg viewBox={`0 0 ${size} ${size}`} className="w-full max-w-[230px] h-auto" role="img" aria-label="Hunter attribute radar">
        <defs>
          <linearGradient id="slRadarFill" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#2b9cff" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.34" />
          </linearGradient>
        </defs>

        {rings.map((ring) => {
          const pts = AXES.map((_, i) => pointAt(i, ring))
            .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
            .join(' ');
          return (
            <polygon
              key={ring}
              points={pts}
              fill="none"
              stroke="rgba(110,152,230,0.18)"
              strokeWidth="1"
            />
          );
        })}

        {AXES.map((axis, i) => {
          const outer = pointAt(i, 1);
          const labelPos = pointAt(i, 1.24);
          return (
            <g key={axis.key}>
              <line x1={center} y1={center} x2={outer.x} y2={outer.y} stroke="rgba(110,152,230,0.16)" strokeWidth="1" />
              <text
                x={labelPos.x}
                y={labelPos.y - 3}
                textAnchor="middle"
                fill="#8ea0c4"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="600"
              >
                {axis.key}
              </text>
              <text
                x={labelPos.x}
                y={labelPos.y + 10}
                textAnchor="middle"
                fill="#e6eeff"
                fontSize="11"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="700"
              >
                {attributes[axis.key]}
              </text>
            </g>
          );
        })}

        <polygon points={dataPolygon} fill="url(#slRadarFill)" stroke="#38bdf8" strokeWidth="2" />
        {dataPoints.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r="3.5" fill="#e6eeff" stroke="#2b9cff" strokeWidth="1.5" />
        ))}
      </svg>

      <div className="mt-2 grid grid-cols-5 gap-2 w-full text-center border-t border-[#6e98e6]/12 pt-3">
        {AXES.map((a) => (
          <div key={a.key}>
            <div className="text-[10px] text-[#7e93bd] truncate">{a.label}</div>
            <div className="text-sm font-bold text-white num-tabular">{attributes[a.key]}</div>
          </div>
        ))}
      </div>
    </div>
  );
};
