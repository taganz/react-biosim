"use client";

import { MouseEvent } from "react";
import type { AulaPoint } from "@/simulation/aula/AulaWorld";
import type { AulaCounts } from "@/simulation/aula/aulaScenario";

/*
Small line charts stacked on the same time axis, one per kind, each with its own scale: with a
thousand plants and ten carnivores in one chart, the carnivores would be a flat line.

Optionally (/aula/poblaciones):
- the previous run, in grey under each line, on the same scale, to compare two options;
- a fixed time axis (maxTime) and taller charts (rowHeight);
- a mark per kind, a dashed horizontal line with its value, that the student places by clicking the
  chart (onMark): the carrying capacity K they read from the curve;
- events (/aula/oasis): a dashed vertical line across every chart on the day something happened,
  with its name over the first chart (the drought).
*/

export type AulaSeries = { key: keyof AulaCounts; label: string; color: string };

const WIDTH = 600;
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

/** a value read from the chart, rounded to a hundredth of the axis, so that it reads as an estimate */
const roundMark = (value: number, max: number) => {
  const step = max / 100;
  return Math.max(0, Math.round(value / step) * step);
};

export default function AulaChart({
  history, series, label, timeLabel, previous, marks, onMark, markLabel, rowHeight = 90, maxTime, events,
}: {
  history: readonly AulaPoint[]; series: AulaSeries[];
  /** what the charts show, for screen readers */
  label: string;
  /** the title of the time axis */
  timeLabel: string;
  /** the previous run, in grey */
  previous?: readonly AulaPoint[] | null;
  /** a horizontal line per kind */
  marks?: Partial<Record<keyof AulaCounts, number>>;
  /** clicking a chart places its mark there */
  onMark?: (key: keyof AulaCounts, value: number) => void;
  /** the text next to a mark */
  markLabel?: (value: number) => string;
  /** the height of each chart */
  rowHeight?: number;
  /** a fixed end of the time axis; without it, the axis grows with the run */
  maxTime?: number;
  /** days marked with a vertical line, and their names */
  events?: { step: number; label: string }[];
}) {
  const ROW = rowHeight;
  const height = series.length * (ROW + GAP) + BOTTOM;
  const plotWidth = WIDTH - LEFT - RIGHT;
  const lastStep = (points: readonly AulaPoint[] | null | undefined) => (points?.length ? points[points.length - 1].step : 0);
  const maxStep = maxTime ?? Math.max(100, niceMax(Math.max(lastStep(history), lastStep(previous))));
  const x = (step: number) => LEFT + (step / maxStep) * plotWidth;
  const rows = series.map((item, row) => {
    const top = row * (ROW + GAP);
    const values = [...history, ...(previous ?? [])].map((point) => point[item.key]);
    const max = niceMax(Math.max(...values, marks?.[item.key] ?? 0, 1));
    return { ...item, top, max };
  });

  const click = (event: MouseEvent<SVGSVGElement>) => {
    if (!onMark) return;
    const svg = event.currentTarget;
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const row = rows.find(({ top }) => point.y >= top && point.y <= top + ROW);
    if (!row || point.x < LEFT || point.x > LEFT + plotWidth) return;
    onMark(row.key, roundMark(((row.top + ROW - point.y) / ROW) * row.max, row.max));
  };

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${height}`}
      className={`w-full ${onMark ? "cursor-crosshair" : ""}`}
      role="img"
      aria-label={label}
      onClick={click}
    >
      {rows.map(({ key, label, color, top, max }) => {
        const y = (value: number) => top + ROW - (value / max) * ROW;
        const line = (points: readonly AulaPoint[]) =>
          points.map((point) => `${x(point.step).toFixed(1)},${y(point[key]).toFixed(1)}`).join(" ");
        const mark = marks?.[key];
        return (
          <g key={key}>
            <rect x={LEFT} y={top} width={plotWidth} height={ROW} fill="#f6f6f6" stroke="#cfcfcf" />
            <line x1={LEFT} x2={LEFT + plotWidth} y1={top + ROW / 2} y2={top + ROW / 2} stroke="#e2e2e2" />
            <text x={LEFT - 6} y={top + 10} textAnchor="end" fontSize="11" fill="#555">{max}</text>
            <text x={LEFT - 6} y={top + ROW / 2 + 4} textAnchor="end" fontSize="11" fill="#555">{max / 2}</text>
            <text x={LEFT - 6} y={top + ROW} textAnchor="end" fontSize="11" fill="#555">0</text>
            <text x={LEFT + 8} y={top + 16} fontSize="13" fontWeight="bold" fill={color}>{label}</text>
            {previous && previous.length > 1 && (
              <polyline points={line(previous)} fill="none" stroke="#a8a8a8" strokeWidth="2" strokeDasharray="5 3" strokeLinejoin="round" />
            )}
            {history.length > 1 && (
              <polyline points={line(history)} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" />
            )}
            {mark !== undefined && (
              <g>
                <line x1={LEFT} x2={LEFT + plotWidth} y1={y(mark)} y2={y(mark)} stroke={color} strokeWidth="1.5" strokeDasharray="8 4" />
                <text
                  x={LEFT + plotWidth - 4}
                  y={y(mark) > top + 14 ? y(mark) - 4 : y(mark) + 13}
                  textAnchor="end"
                  fontSize="13"
                  fontWeight="bold"
                  fill={color}
                  stroke="#f6f6f6"
                  strokeWidth="3"
                  paintOrder="stroke"
                >
                  {markLabel ? markLabel(mark) : mark}
                </text>
              </g>
            )}
          </g>
        );
      })}
      {events?.map(({ step, label: name }) => (
        <g key={`${step}-${name}`}>
          <line x1={x(step)} x2={x(step)} y1={0} y2={height - BOTTOM} stroke="#8a5a00" strokeWidth="1.5" strokeDasharray="4 3" />
          <text
            x={x(step) + 4}
            y={rows.length ? rows[0].top + 30 : 12}
            fontSize="12"
            fontWeight="bold"
            fill="#8a5a00"
            stroke="#f6f6f6"
            strokeWidth="3"
            paintOrder="stroke"
          >
            {name}
          </text>
        </g>
      ))}
      <text x={LEFT} y={height - 14} fontSize="11" fill="#555">0</text>
      <text x={LEFT + plotWidth} y={height - 14} textAnchor="end" fontSize="11" fill="#555">{maxStep}</text>
      <text x={LEFT + plotWidth / 2} y={height - 4} textAnchor="middle" fontSize="12" fill="#333">{timeLabel}</text>
    </svg>
  );
}
