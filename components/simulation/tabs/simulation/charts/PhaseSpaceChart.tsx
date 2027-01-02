"use client";

import { MouseEvent, useEffect, useMemo, useRef, useState } from "react";
import { PopulationSample, populationSampleInterval } from "@/simulation/world/stats/GenerationRegistry";
import useWorldValue from "@/hooks/useWorldValue";
import { useT } from "@/components/i18n/useLang";
import { NamedSeries, PLANTS_ANIMALS_SERIES, TROPHIC_SERIES } from "./populationSeries";
import { formatStep } from "./useStepFormatter";

const NO_SAMPLES: PopulationSample[] = [];

// every trophic level, and all the animals together
const GROUPS: NamedSeries[] = [
  ...TROPHIC_SERIES.filter((group) => group.key !== "unknown"),
  ...PLANTS_ANIMALS_SERIES.filter((group) => group.key === "animals"),
];

/** the last counts to draw; 0 draws the whole run */
const RANGES = [0, 500, 100];

const MARGINS = { top: 16, bottom: 36, left: 48, right: 16 };
// the line is drawn in this many shades, from the oldest counts (pale) to the latest (dark)
const SHADES = 24;
const LAST_COLOR = "hsl(358, 80%, 48%)";

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

// One population against another: each count is a point, joined in order
export default function PhaseSpaceChart() {
  const t = useT();
  // samples are pushed into the same array, so use their number to trigger redraws
  const samples = useWorldValue((world) => world.generationRegistry.populationSamples, NO_SAMPLES);
  const sampleCount = useWorldValue((world) => world.generationRegistry.populationSamples.length, 0);
  const sampleInterval = useWorldValue(
    (world) => populationSampleInterval(world.generations.maxAge, world.stepsPerGen),
    1
  );
  const stepsPerGen = useWorldValue((world) => world.stepsPerGen, 1);

  // viewer options, not saved
  const [xKey, setXKey] = useState("plants");
  const [yKey, setYKey] = useState("small animals");
  const [range, setRange] = useState(0);

  const last = sampleCount > 0 ? samples[sampleCount - 1] : undefined;
  // files saved before the genera were counted only have plants and animals
  const hasGenera = last?.genera !== undefined;
  const groups = hasGenera ? GROUPS : PLANTS_ANIMALS_SERIES;
  const xGroup = groups.find((group) => group.key === xKey) ?? groups[0];
  const yGroup = groups.find((group) => group.key === yKey) ?? groups[1];

  const shown = useMemo(
    () => samples.slice(range === 0 ? 0 : -range).filter((sample) => !hasGenera || sample.genera !== undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- samples grows in place: sampleCount tracks it
    [samples, sampleCount, range, hasGenera]
  );

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [mouse, setMouse] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new ResizeObserver(() => setSize({ width: canvas.clientWidth, height: canvas.clientHeight }));
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  // both axes start at 0, so reaching an axis is an extinction
  const { points, maxX, maxY } = useMemo(() => {
    let maxX = 1;
    let maxY = 1;
    for (const sample of shown) {
      maxX = Math.max(maxX, xGroup.count(sample));
      maxY = Math.max(maxY, yGroup.count(sample));
    }
    const width = size.width - MARGINS.left - MARGINS.right;
    const height = size.height - MARGINS.top - MARGINS.bottom;
    const points = shown.map((sample) => ({
      x: MARGINS.left + (xGroup.count(sample) / maxX) * width,
      y: MARGINS.top + (1 - yGroup.count(sample) / maxY) * height,
    }));
    return { points, maxX, maxY };
  }, [shown, xGroup, yGroup, size]);

  // the count closest to the mouse
  const hovered = useMemo(() => {
    if (!mouse) return -1;
    let closest = -1;
    let closestDistance = Infinity;
    points.forEach((point, i) => {
      const distance = (point.x - mouse.x) ** 2 + (point.y - mouse.y) ** 2;
      // the latest one when several are in the same place
      if (distance <= closestDistance) {
        closest = i;
        closestDistance = distance;
      }
    });
    return closest;
  }, [mouse, points]);

  const xLabel = capitalize(t(xGroup.label));
  const yLabel = capitalize(t(yGroup.label));

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context || size.width === 0) return;
    // sharp lines on screens with more than one pixel per CSS pixel
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(size.width * ratio);
    canvas.height = Math.round(size.height * ratio);
    context.scale(ratio, ratio);

    const left = MARGINS.left;
    const right = size.width - MARGINS.right;
    const top = MARGINS.top;
    const bottom = size.height - MARGINS.bottom;

    context.strokeStyle = "#999";
    context.beginPath();
    context.moveTo(left, top);
    context.lineTo(left, bottom);
    context.lineTo(right, bottom);
    context.stroke();

    context.font = "11px arial";
    context.fillStyle = "#555";
    context.textBaseline = "top";
    context.textAlign = "left";
    context.fillText("0", left, bottom + 4);
    context.textAlign = "right";
    context.fillText(maxX.toString(), right, bottom + 4);
    context.textBaseline = "middle";
    context.fillText(maxY.toString(), left - 4, top);
    context.fillText("0", left - 4, bottom);

    context.font = "bold 12px arial";
    context.textAlign = "center";
    context.fillStyle = xGroup.color;
    context.fillText(xLabel, (left + right) / 2, bottom + 20);
    context.save();
    context.translate(16, (top + bottom) / 2);
    context.rotate(-Math.PI / 2);
    context.fillStyle = yGroup.color;
    context.fillText(yLabel, 0, 0);
    context.restore();

    if (points.length === 0) return;

    context.lineWidth = 1.5;
    context.lineJoin = "round";
    const segments = points.length - 1;
    for (let shade = 0; shade < SHADES; shade++) {
      const from = Math.floor((shade * segments) / SHADES);
      const to = Math.floor(((shade + 1) * segments) / SHADES);
      if (from === to) continue;
      context.strokeStyle = `hsl(220, 70%, ${Math.round(82 - (shade / (SHADES - 1)) * 57)}%)`;
      context.beginPath();
      context.moveTo(points[from].x, points[from].y);
      for (let i = from + 1; i <= to; i++) context.lineTo(points[i].x, points[i].y);
      context.stroke();
    }

    const circle = (point: { x: number; y: number }, radius: number) => {
      context.beginPath();
      context.arc(point.x, point.y, radius, 0, Math.PI * 2);
    };
    context.strokeStyle = "#555";
    context.fillStyle = "white";
    circle(points[0], 4);
    context.fill();
    context.stroke();
    context.fillStyle = LAST_COLOR;
    circle(points[points.length - 1], 4);
    context.fill();

    if (hovered >= 0) {
      const point = points[hovered];
      context.strokeStyle = "rgba(0,0,0,0.3)";
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(left, point.y);
      context.lineTo(point.x, point.y);
      context.lineTo(point.x, bottom);
      context.stroke();
      context.strokeStyle = "black";
      context.lineWidth = 2;
      circle(point, 5);
      context.stroke();
    }
  }, [points, maxX, maxY, hovered, size, xLabel, yLabel, xGroup, yGroup]);

  const handleMouseMove = (e: MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setMouse({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  // above the chart, the count under the mouse, or the last one
  const read = hovered >= 0 ? shown[hovered] : last;

  const groupSelect = (id: string, label: string, value: string, onChange: (key: string) => void) => (
    <span className="flex items-center gap-2">
      <label htmlFor={id} className="text-sm">{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="min-w-0 bg-grey-mid p-1 text-sm">
        {groups.map((group) => (
          <option key={group.key} value={group.key}>{capitalize(t(group.label))}</option>
        ))}
      </select>
    </span>
  );

  return (
    <>
      <p className="text-sm">
        {read
          ? <>
              {t({ en: "At {step}: ", es: "En {step}: ", ca: "A {step}: " }, { step: formatStep(read.step, stepsPerGen, t) })}
              <span style={{ color: xGroup.color }}>{xGroup.count(read)} {t(xGroup.label)}</span>{", "}
              <span style={{ color: yGroup.color }}>{yGroup.count(read)} {t(yGroup.label)}</span>.
            </>
          : t({ en: "Plants and animals are counted every {n} steps.", es: "Las plantas y los animales se cuentan cada {n} pasos.", ca: "Les plantes i els animals es compten cada {n} passos." }, { n: sampleInterval })}
      </p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {groupSelect("phase-chart-x", t({ en: "Horizontal", es: "Horizontal", ca: "Horitzontal" }), xGroup.key, setXKey)}
        {groupSelect("phase-chart-y", t({ en: "Vertical", es: "Vertical", ca: "Vertical" }), yGroup.key, setYKey)}
        <span className="flex items-center gap-2">
          <label htmlFor="phase-chart-range" className="text-sm">{t({ en: "Counts", es: "Recuentos", ca: "Recomptes" })}</label>
          <select
            id="phase-chart-range"
            value={range}
            onChange={(e) => setRange(Number(e.target.value))}
            className="min-w-0 bg-grey-mid p-1 text-sm"
          >
            {RANGES.map((count) => (
              <option key={count} value={count}>
                {count === 0
                  ? t({ en: "Whole run", es: "Toda la ejecución", ca: "Tota l'execució" })
                  : t({ en: "Last {n}", es: "Últimos {n}", ca: "Últims {n}" }, { n: count })}
              </option>
            ))}
          </select>
        </span>
      </div>
      <canvas
        ref={canvasRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setMouse(null)}
        className="aspect-[4/3] w-full bg-white"
      />
      <p className="text-sm">
        {t({
          en: "The line goes from pale (the oldest counts) to dark (the latest). Hollow circle: the first count shown; red dot: the last one.",
          es: "La línea va de clara (los recuentos más antiguos) a oscura (los últimos). Círculo hueco: el primer recuento mostrado; punto rojo: el último.",
          ca: "La línia va de clara (els recomptes més antics) a fosca (els últims). Cercle buit: el primer recompte mostrat; punt vermell: l'últim.",
        })}
      </p>
    </>
  );
}
