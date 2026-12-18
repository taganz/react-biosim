"use client";

/*
Line charts of one value per generation for the classroom pages about evolution, all on a 0-100 %
scale and on the same generation axis, which goes to the last generation of the run from the start,
so the line grows from left to right. Under each line, in grey, the same value of the previous run,
to compare two options without writing numbers down. Optional markers: a vertical line at a
generation, such as a climate change. With together, all the lines share one chart, with their
names above it, for shares that add up to 100 % (the lineages of /aula/deriva and the species of /aula/competencia).
*/

export type GenerationSeries<K extends string> = { key: K; label: string; color: string };

export type GenerationValues<K extends string> = { generation: number } & Record<K, number>;

const WIDTH = 520;
const ROW = 120;
const LEFT = 48;
const RIGHT = 12;
/** room for the title of each chart, above it */
const TITLE = 24;
const GAP = 14;
const BOTTOM = 38;

/** a generation marked with a vertical dashed line, such as a climate change; previous ones in grey */
export type GenerationMarker = { generation: number; label: string; previous?: boolean };

export default function GenerationChart<K extends string>({ history, previous, series, maxGenerations, label, axisLabel, markers, together = false, title }: {
  history: readonly GenerationValues<K>[];
  /** the previous run, drawn in grey; null when there is none */
  previous: readonly GenerationValues<K>[] | null;
  series: GenerationSeries<K>[];
  maxGenerations: number;
  /** what the chart shows, for screen readers */
  label: string;
  /** the title of the generation axis */
  axisLabel: string;
  markers?: GenerationMarker[];
  /** every line in one chart */
  together?: boolean;
  /** the title of the chart when together */
  title?: string;
}) {
  if (together) {
    return <TogetherChart history={history} previous={previous} series={series} maxGenerations={maxGenerations} label={label} axisLabel={axisLabel} title={title} />;
  }
  const height = series.length * (TITLE + ROW + GAP) + BOTTOM;
  const plotWidth = WIDTH - LEFT - RIGHT;
  // generation 1 at the left edge
  const x = (generation: number) => LEFT + ((generation - 1) / Math.max(1, maxGenerations - 1)) * plotWidth;
  const line = (points: readonly GenerationValues<K>[], key: K, top: number) =>
    points.map((point) => `${x(point.generation).toFixed(1)},${(top + ROW - (Math.min(100, point[key]) / 100) * ROW).toFixed(1)}`).join(" ");
  const ticks = [1, Math.round(maxGenerations / 2), maxGenerations];

  return (
    <svg viewBox={`0 0 ${WIDTH} ${height}`} className="w-full" role="img" aria-label={label}>
      {series.map(({ key, label: title, color }, row) => {
        const top = row * (TITLE + ROW + GAP) + TITLE;
        return (
          <g key={key}>
            <rect x={LEFT} y={top} width={plotWidth} height={ROW} fill="#f6f6f6" stroke="#cfcfcf" />
            <line x1={LEFT} x2={LEFT + plotWidth} y1={top + ROW / 2} y2={top + ROW / 2} stroke="#e2e2e2" />
            <text x={LEFT - 6} y={top + 10} textAnchor="end" fontSize="13" fill="#555">100 %</text>
            <text x={LEFT - 6} y={top + ROW / 2 + 5} textAnchor="end" fontSize="13" fill="#555">50 %</text>
            <text x={LEFT - 6} y={top + ROW} textAnchor="end" fontSize="13" fill="#555">0</text>
            <text x={LEFT} y={top - 8} fontSize="15" fontWeight="bold" fill={color}>{title}</text>
            {previous && previous.length > 0 && (
              previous.length === 1
                ? <circle cx={x(previous[0].generation)} cy={top + ROW - (previous[0][key] / 100) * ROW} r="3" fill="#9a9a9a" />
                : <polyline points={line(previous, key, top)} fill="none" stroke="#a8a8a8" strokeWidth="2" strokeDasharray="5 3" strokeLinejoin="round" />
            )}
            {markers?.map((marker, index) => {
              const color = marker.previous ? "#a8a8a8" : "#c06000";
              // between the generation before the change and the one it happened in
              const at = x(marker.generation - 0.5);
              return (
                <g key={index}>
                  <line x1={at} x2={at} y1={top} y2={top + ROW} stroke={color} strokeWidth="1.5" strokeDasharray="6 3" />
                  {row === 0 && !marker.previous && (
                    <text
                      x={at > LEFT + plotWidth * 0.6 ? at - 4 : at + 4}
                      y={top + ROW - 6}
                      textAnchor={at > LEFT + plotWidth * 0.6 ? "end" : "start"}
                      fontSize="13" fill={color} stroke="#f6f6f6" strokeWidth="3" paintOrder="stroke"
                    >
                      {marker.label}
                    </text>
                  )}
                </g>
              );
            })}
            {history.length === 1 && (
              <circle cx={x(history[0].generation)} cy={top + ROW - (Math.min(100, history[0][key]) / 100) * ROW} r="3.5" fill={color} />
            )}
            {history.length > 1 && (
              <polyline points={line(history, key, top)} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" />
            )}
          </g>
        );
      })}
      {ticks.map((tick) => (
        <text key={tick} x={x(tick)} y={height - 20} textAnchor={tick === 1 ? "start" : tick === maxGenerations ? "end" : "middle"} fontSize="13" fill="#555">
          {tick}
        </text>
      ))}
      <text x={LEFT + plotWidth / 2} y={height - 3} textAnchor="middle" fontSize="14" fill="#333">{axisLabel}</text>
    </svg>
  );
}

const TOGETHER_ROW = 200;
const LEGEND = 24;

/** every series in one chart, with its name in its colour above; the previous run dashed in grey */
function TogetherChart<K extends string>({ history, previous, series, maxGenerations, label, axisLabel, title }: {
  history: readonly GenerationValues<K>[];
  previous: readonly GenerationValues<K>[] | null;
  series: GenerationSeries<K>[];
  maxGenerations: number;
  label: string;
  axisLabel: string;
  title?: string;
}) {
  const top = TITLE + LEGEND;
  const height = top + TOGETHER_ROW + BOTTOM;
  const plotWidth = WIDTH - LEFT - RIGHT;
  const x = (generation: number) => LEFT + ((generation - 1) / Math.max(1, maxGenerations - 1)) * plotWidth;
  const y = (value: number) => top + TOGETHER_ROW - (Math.min(100, Math.max(0, value)) / 100) * TOGETHER_ROW;
  const line = (points: readonly GenerationValues<K>[], key: K) =>
    points.map((point) => `${x(point.generation).toFixed(1)},${y(point[key]).toFixed(1)}`).join(" ");
  const ticks = [1, Math.round(maxGenerations / 2), maxGenerations];
  const slot = plotWidth / Math.max(1, series.length);
  return (
    <svg viewBox={`0 0 ${WIDTH} ${height}`} className="w-full" role="img" aria-label={label}>
      {title && <text x={LEFT} y={16} fontSize="15" fontWeight="bold" fill="#333">{title}</text>}
      {series.map(({ key, label: name, color }, index) => (
        <g key={key}>
          <rect x={LEFT + index * slot} y={TITLE + 4} width={14} height={10} fill={color} />
          <text x={LEFT + index * slot + 18} y={TITLE + 14} fontSize="14" fill={color} fontWeight="bold">{name}</text>
        </g>
      ))}
      <rect x={LEFT} y={top} width={plotWidth} height={TOGETHER_ROW} fill="#f6f6f6" stroke="#cfcfcf" />
      {[25, 50, 75].map((value) => (
        <line key={value} x1={LEFT} x2={LEFT + plotWidth} y1={y(value)} y2={y(value)} stroke="#e2e2e2" />
      ))}
      {[100, 75, 50, 25, 0].map((value) => (
        <text key={value} x={LEFT - 6} y={y(value) + (value === 100 ? 10 : value === 0 ? 0 : 5)} textAnchor="end" fontSize="13" fill="#555">
          {value === 0 ? "0" : `${value} %`}
        </text>
      ))}
      {previous && previous.length > 1 && series.map(({ key }) => (
        <polyline key={key} points={line(previous, key)} fill="none" stroke="#a8a8a8" strokeWidth="1.5" strokeDasharray="5 3" strokeLinejoin="round" />
      ))}
      {series.map(({ key, color }) => (
        history.length === 1
          ? <circle key={key} cx={x(history[0].generation)} cy={y(history[0][key])} r="3.5" fill={color} />
          : history.length > 1 && <polyline key={key} points={line(history, key)} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" />
      ))}
      {ticks.map((tick) => (
        <text key={tick} x={x(tick)} y={height - 20} textAnchor={tick === 1 ? "start" : tick === maxGenerations ? "end" : "middle"} fontSize="13" fill="#555">
          {tick}
        </text>
      ))}
      <text x={LEFT + plotWidth / 2} y={height - 3} textAnchor="middle" fontSize="14" fill="#333">{axisLabel}</text>
    </svg>
  );
}
