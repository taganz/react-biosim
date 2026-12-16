"use client";

import type { AulaPoint } from "@/simulation/aula/AulaWorld";
import type { AulaCounts } from "@/simulation/aula/aulaScenario";

/*
Three small line charts stacked on the same time axis, one per kind, each with its own scale:
with a thousand plants and ten carnivores in one chart, the carnivores would be a flat line.
*/

export type AulaSeries = { key: keyof AulaCounts; label: string; color: string };

const WIDTH = 600;
const ROW = 90;
const LEFT = 44;
const RIGHT = 12;
const GAP = 14;
const BOTTOM = 34;

/** a round maximum for the axis: 1, 2 or 5 times a power of ten */
function niceMax(value: number): number {
  if (value <= 5) return 5;
  const power = 10 ** Math.floor(Math.log10(value));
  for (const factor of [1, 2, 5, 10]) if (factor * power >= value) return factor * power;
  return 10 * power;
}

export default function AulaChart({ history, series, label, timeLabel }: {
  history: readonly AulaPoint[]; series: AulaSeries[];
  /** what the charts show, for screen readers */
  label: string;
  /** the title of the time axis */
  timeLabel: string;
}) {
  const height = series.length * (ROW + GAP) + BOTTOM;
  const plotWidth = WIDTH - LEFT - RIGHT;
  const lastStep = history.length ? history[history.length - 1].step : 0;
  const maxStep = Math.max(100, niceMax(lastStep));
  const x = (step: number) => LEFT + (step / maxStep) * plotWidth;

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${height}`}
      className="w-full"
      role="img"
      aria-label={label}
    >
      {series.map(({ key, label, color }, row) => {
        const top = row * (ROW + GAP);
        const max = niceMax(Math.max(...history.map((point) => point[key]), 1));
        const y = (value: number) => top + ROW - (value / max) * ROW;
        const points = history.map((point) => `${x(point.step).toFixed(1)},${y(point[key]).toFixed(1)}`).join(" ");
        return (
          <g key={key}>
            <rect x={LEFT} y={top} width={plotWidth} height={ROW} fill="#f6f6f6" stroke="#cfcfcf" />
            <line x1={LEFT} x2={LEFT + plotWidth} y1={top + ROW / 2} y2={top + ROW / 2} stroke="#e2e2e2" />
            <text x={LEFT - 6} y={top + 10} textAnchor="end" fontSize="11" fill="#555">{max}</text>
            <text x={LEFT - 6} y={top + ROW / 2 + 4} textAnchor="end" fontSize="11" fill="#555">{max / 2}</text>
            <text x={LEFT - 6} y={top + ROW} textAnchor="end" fontSize="11" fill="#555">0</text>
            <text x={LEFT + 8} y={top + 16} fontSize="13" fontWeight="bold" fill={color}>{label}</text>
            {history.length > 1 && (
              <polyline points={points} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" />
            )}
          </g>
        );
      })}
      <text x={LEFT} y={height - 14} fontSize="11" fill="#555">0</text>
      <text x={LEFT + plotWidth} y={height - 14} textAnchor="end" fontSize="11" fill="#555">{maxStep}</text>
      <text x={LEFT + plotWidth / 2} y={height - 4} textAnchor="middle" fontSize="12" fill="#333">{timeLabel}</text>
    </svg>
  );
}
