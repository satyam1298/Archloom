import type { ViabilityScores } from '../../shared/types';

interface RadarChartProps {
  scores: ViabilityScores;
}

const AXES: Array<{ key: keyof ViabilityScores; label: string }> = [
  { key: 'novelty', label: 'Novelty' },
  { key: 'marketPull', label: 'Market Pull' },
  { key: 'feasibility', label: 'Feasibility' },
  { key: 'speedToMvp', label: 'Speed to MVP' },
  { key: 'defensibility', label: 'Defensibility' },
];

export function RadarChart({ scores }: RadarChartProps) {
  const size = 260;
  const cx = size / 2;
  const cy = size / 2;
  const maxRadius = 86;
  const levels = [25, 50, 75, 100];

  const pointAt = (index: number, value: number) => {
    const angle = (Math.PI * 2 * index) / AXES.length - Math.PI / 2;
    const r = (value / 100) * maxRadius;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const polygonPoints = AXES.map((axis, i) => {
    const pt = pointAt(i, scores[axis.key]);
    return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
  }).join(' ');

  const avg = Math.round(
    (scores.novelty +
      scores.feasibility +
      scores.marketPull +
      scores.defensibility +
      scores.speedToMvp) /
      5
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={`Viability radar chart, overall score ${avg} out of 100`}
        style={{ display: 'block', maxInlineSize: '100%' }}
      >
        {levels.map((lvl) => {
          const ringPts = AXES.map((_, i) => {
            const p = pointAt(i, lvl);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          }).join(' ');
          return (
            <polygon
              key={lvl}
              points={ringPts}
              fill="none"
              stroke="rgba(148, 163, 184, 0.16)"
              strokeWidth="1"
            />
          );
        })}

        {AXES.map((axis, i) => {
          const outer = pointAt(i, 100);
          const labelPos = pointAt(i, 121);
          return (
            <g key={axis.key}>
              <line
                x1={cx}
                y1={cy}
                x2={outer.x}
                y2={outer.y}
                stroke="rgba(148, 163, 184, 0.18)"
                strokeWidth="1"
              />
              <text
                x={labelPos.x}
                y={labelPos.y}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#cbd5e1"
                fontSize="10.5"
                fontWeight="600"
              >
                {axis.label}
              </text>
            </g>
          );
        })}

        <polygon
          points={polygonPoints}
          fill="rgba(124, 92, 255, 0.28)"
          stroke="#22d3ee"
          strokeWidth="2"
        />

        {AXES.map((axis, i) => {
          const pt = pointAt(i, scores[axis.key]);
          return (
            <circle
              key={axis.key}
              cx={pt.x}
              cy={pt.y}
              r="4"
              fill="#7c5cff"
              stroke="#67e8f9"
              strokeWidth="1.5"
            />
          );
        })}

        <text
          x={cx}
          y={cy - 4}
          textAnchor="middle"
          fill="#f8fafc"
          fontSize="18"
          fontWeight="700"
          fontFamily="Space Grotesk, sans-serif"
        >
          {avg}
        </text>
        <text
          x={cx}
          y={cy + 13}
          textAnchor="middle"
          fill="#94a3b8"
          fontSize="9.5"
          fontWeight="600"
        >
          INDEX
        </text>
      </svg>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', justifyContent: 'center' }}>
        {AXES.map((axis) => (
          <span key={axis.key} className="badge">
            {axis.label}: {scores[axis.key]}
          </span>
        ))}
      </div>
    </div>
  );
}
