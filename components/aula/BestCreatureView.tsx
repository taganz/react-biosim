"use client";

import { ReactNode, useEffect, useRef, useState } from "react";
import type WorldController from "@/simulation/world/WorldController";
import type { SimulationOverrides } from "@/simulation/headless/runHeadless";
import GenerationsWorld, { GenerationsState } from "@/simulation/aula/GenerationsWorld";
import type { BestCreature } from "@/simulation/aula/bestCreature";
import { BUTTON_SECONDARY } from "./AulaUi";
import { useAulaLang } from "./aulaLang";

/*
"Ver a la mejor" on the classroom pages about evolution: the path of the best creature drawn over the
world (BestTrail), and a second, small world where copies of it run one generation (CopiesReplay),
so that the student sees whether its way of moving works every time or it was luck.
*/

/** the path of the best creature over the world canvas: a line from its birth cell, a dot where it started, a ring where it is */
export function BestTrail({ best }: { best: BestCreature<unknown> }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const draw = () => {
      canvas.width = canvas.clientWidth;
      canvas.height = canvas.clientHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const cellW = canvas.width / best.worldSize;
      const cellH = canvas.height / best.worldSize;
      const at = ([x, y]: [number, number]): [number, number] => [(x + 0.5) * cellW, (y + 0.5) * cellH];
      const cell = Math.min(cellW, cellH);

      // the path: dark under light, so it shows on any colour
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      for (const [width, color] of [[Math.max(4, cell * 0.5), "#000"], [Math.max(2, cell * 0.25), "#fff"]] as const) {
        ctx.beginPath();
        best.trail.forEach((point, index) => {
          const [x, y] = at(point);
          if (index === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.stroke();
      }

      const [sx, sy] = at(best.trail[0]);
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(4, cell * 0.6), 0, 2 * Math.PI);
      ctx.fillStyle = "#fff";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#000";
      ctx.stroke();

      const [ex, ey] = at(best.trail[best.trail.length - 1]);
      const radius = Math.max(cell * 2, 10);
      ctx.beginPath();
      ctx.arc(ex, ey, radius, 0, 2 * Math.PI);
      ctx.lineWidth = 5;
      ctx.strokeStyle = "#000";
      ctx.stroke();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#fff";
      ctx.stroke();
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [best]);

  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden />;
}

/** copies of the best creature, one generation, in a world of their own; the run of the page is not touched */
export function CopiesReplay<S extends object>({ overrides, best, copies, measure, result }: {
  overrides: SimulationOverrides;
  best: BestCreature<unknown>;
  copies: number;
  measure: (controller: WorldController) => S;
  /** what the copies did, when their generation ended */
  result: (score: S, copies: number) => ReactNode;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<GenerationsWorld<S> | null>(null);
  const [state, setState] = useState<GenerationsState<S> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const lang = useAulaLang();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const world = new GenerationsWorld<S>(canvas, { measure, maxGenerations: 1 });
    worldRef.current = world;
    const unsubscribe = world.subscribe(setState);
    const observer = new ResizeObserver(() => world.redraw());
    observer.observe(canvas);
    world.setSpeed("slow");
    try {
      world.startCopies(overrides, best.genes, copies);
    } catch (problem) {
      console.warn("aula:", problem);
    }
    return () => {
      observer.disconnect();
      unsubscribe();
      world.destroy();
      worldRef.current = null;
    };
  }, [overrides, best, copies, measure]);

  const again = () => {
    try {
      worldRef.current?.startCopies(overrides, best.genes, copies);
      setError(null);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : String(problem));
    }
  };

  const score = state?.finished ? state.history[state.history.length - 1] : undefined;

  return (
    <div>
      <canvas
        ref={canvasRef}
        className="mx-auto aspect-square w-full max-w-xs rounded-lg border border-[#bbb] bg-world"
        aria-label={{
          es: `Mapa con ${copies} copias de la mejor criatura`,
          en: `Map with ${copies} copies of the best creature`,
          ca: `Mapa amb ${copies} còpies de la millor criatura`,
        }[lang]}
      />
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button type="button" onClick={again} className={BUTTON_SECONDARY}>{{ es: "↺ Repetir", en: "↺ Repeat", ca: "↺ Repeteix" }[lang]}</button>
        <p className="text-sm tabular-nums" role="status">
          {score ? result(score, copies) : state && state.generation > 0
            ? { es: `Paso ${state.step} de ${state.stepsPerGen}`, en: `Step ${state.step} of ${state.stepsPerGen}`, ca: `Pas ${state.step} de ${state.stepsPerGen}` }[lang]
            : ""}
        </p>
      </div>
      {error && <p className="mt-1 text-xs text-[#666]">{error}</p>}
    </div>
  );
}
