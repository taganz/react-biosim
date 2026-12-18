"use client";

import { useT } from "@/components/i18n/useLang";

/** One line per seed: the metric of each generation of its last run (after an extinction, the new one) */
export type ChartLine = { label: string; color: string; points: [number, number][] };

interface Props {
  lines: ChartLine[];
  /** a dashed horizontal line, such as the target */
  target?: number;
  yLabel: string;
}

const WIDTH = 640;
const HEIGHT = 240;
const MARGIN = { top: 10, right: 12, bottom: 26, left: 44 };

const format = (value: number) => Number.isInteger(value) ? String(value) : value.toFixed(1);

export default function MetricChart({ lines, target, yLabel }: Props) {
  const t = useT();
  const all = lines.flatMap((line) => line.points);
  if (all.length === 0) return null;
  const xMax = Math.max(2, ...all.map(([x]) => x));
  const yValues = all.map(([, y]) => y).concat(target !== undefined ? [target] : []);
  const yMin = Math.min(0, ...yValues);
  const yMax = Math.max(yMin + 1, ...yValues);
  const plotW = WIDTH - MARGIN.left - MARGIN.right;
  const plotH = HEIGHT - MARGIN.top - MARGIN.bottom;
  const sx = (x: number) => MARGIN.left + (x - 1) / (xMax - 1) * plotW;
  const sy = (y: number) => MARGIN.top + (1 - (y - yMin) / (yMax - yMin)) * plotH;

  return (
    <figure className="flex flex-col gap-2">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="w-full" role="img"
        aria-label={t({ en: "{label} by generation, one line per seed", es: "{label} por generación, una línea por semilla", ca: "{label} per generació, una línia per llavor" }, { label: yLabel })}>
        <line x1={MARGIN.left} x2={MARGIN.left} y1={MARGIN.top} y2={MARGIN.top + plotH} stroke="#696969" />
        <line x1={MARGIN.left} x2={MARGIN.left + plotW} y1={MARGIN.top + plotH} y2={MARGIN.top + plotH} stroke="#696969" />
        <text x={MARGIN.left - 6} y={sy(yMax) + 4} textAnchor="end" fontSize="11" fill="#d1d1d1">{format(yMax)}</text>
        <text x={MARGIN.left - 6} y={sy(yMin)} textAnchor="end" fontSize="11" fill="#d1d1d1">{format(yMin)}</text>
        <text x={MARGIN.left} y={HEIGHT - 6} fontSize="11" fill="#d1d1d1">1</text>
        <text x={MARGIN.left + plotW} y={HEIGHT - 6} textAnchor="end" fontSize="11" fill="#d1d1d1">{xMax}</text>
        <text x={MARGIN.left + plotW / 2} y={HEIGHT - 6} textAnchor="middle" fontSize="11" fill="#d1d1d1">{t({ en: "generation", es: "generación", ca: "generació" })}</text>
        {target !== undefined && (
          <line x1={MARGIN.left} x2={MARGIN.left + plotW} y1={sy(target)} y2={sy(target)}
            stroke="#ffffff" strokeDasharray="4 4" opacity={0.6} />
        )}
        {lines.map((line) => line.points.length > 0 && (
          <polyline key={line.label} fill="none" stroke={line.color} strokeWidth={1.5}
            points={line.points.map(([x, y]) => `${sx(x).toFixed(1)},${sy(y).toFixed(1)}`).join(" ")} />
        ))}
      </svg>
      <figcaption className="flex flex-wrap gap-3 text-sm">
        {lines.map((line) => (
          <span key={line.label} className="flex items-center gap-1">
            <span className="inline-block h-0.5 w-4" style={{ background: line.color }} />
            {line.label}
          </span>
        ))}
        {target !== undefined && <span className="opacity-70">{t({ en: "dashed: target", es: "discontinua: objetivo", ca: "discontínua: objectiu" })}</span>}
      </figcaption>
    </figure>
  );
}
