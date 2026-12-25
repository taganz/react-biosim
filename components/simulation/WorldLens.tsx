"use client";

import { useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import classNames from "classnames";
import { FaMinus, FaPlus, FaStepForward, FaTimes } from "react-icons/fa";
import Button from "@/components/global/Button";
import CheckboxInput from "@/components/global/inputs/CheckboxInput";
import { useT } from "@/components/i18n/useLang";
import useWorldValue from "@/hooks/useWorldValue";
import { WorldEvents } from "@/simulation/events/WorldEvents";
import WorldCanvas from "@/simulation/world/WorldCanvas";
import { DETAIL_MIN_CELL_PIXELS, drawCreatureDetails, fillCreatureShape } from "@/simulation/world/creatureDetails";
import type MutationRings from "@/simulation/world/MutationRings";
import { drawBittenPlants } from "@/simulation/world/BittenPlantMarks";
import type { GridPosition } from "@/simulation/world/grid/Grid";
import { lensCenter, lensView, nextLensCells, WorldView } from "@/simulation/world/worldLens";
import {
  currentLensView, lensCellsAtom, lensCenterAtom, lensFollowAtom, lensOpenAtom, placeModeAtom, selectedCellAtom,
  selectedCreatureAtom, speedBeforeSlowAtom, worldControllerAtom,
} from "./store";
import {
  bittenPlantsColorAtom, immediateStepsAtom, pauseBetweenStepsAtom, showBittenPlantsAtom, showRadiationAtom, showWaterAtom,
} from "./store/guiControlsAtoms";

/** pixels the pointer has to move for a press to be a drag and not a click */
const DRAG_THRESHOLD = 4;
/** the pause between steps of Slow motion, in milliseconds: one of the options of the Speed panel */
const SLOW_PAUSE_MS = 200;
/** wheel movement for one zoom step: about a notch of a mouse wheel. A trackpad sends many small ones */
const WHEEL_STEP = 80;

interface Props {
  // the rings of the world view, started there
  mutationRings: MutationRings;
  // what a click on a cell does, the same as on the world
  onCellClick: (x: number, y: number) => void;
}

/**
 * The magnifier: a floating panel with a part of the world enlarged, on a canvas of its own, so the
 * world view and the images and GIFs saved from it do not change. It follows the selected creature,
 * or stays where the user puts it: a click on the world, or a drag inside it.
 */
export default function WorldLens({ mutationRings, onCellClick }: Props) {
  const t = useT();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const worldController = useAtomValue(worldControllerAtom);
  const setOpen = useSetAtom(lensOpenAtom);
  const [cells, setCells] = useAtom(lensCellsAtom);
  const [follow, setFollow] = useAtom(lensFollowAtom);
  const [center, setCenter] = useAtom(lensCenterAtom);
  const selectedCreature = useAtomValue(selectedCreatureAtom);
  const selectedCell = useAtomValue(selectedCellAtom);
  const placeMode = useAtomValue(placeModeAtom);
  const showWater = useAtomValue(showWaterAtom);
  const showRadiation = useAtomValue(showRadiationAtom);
  const showBittenPlants = useAtomValue(showBittenPlantsAtom);
  const bittenPlantsColor = useAtomValue(bittenPlantsColorAtom);
  const worldSize = useWorldValue((world) => world.simData.worldControllerData.size, 0);

  const followed = follow ? selectedCreature : null;
  const zoomIn = nextLensCells(cells, -1, worldSize);
  const zoomOut = nextLensCells(cells, 1, worldSize);

  const viewNow = (): WorldView | null =>
    worldController && currentLensView(worldController, followed, center, cells);

  // Draws at most once per frame, however many times the world is redrawn in between, and on
  // every frame while a mutation ring is visible
  useEffect(
    function drawLens() {
      const canvas = canvasRef.current;
      if (!worldController || !canvas) return;
      const lens = new WorldCanvas(worldController, canvas);
      lens.showWater = showWater;
      lens.showRadiation = showRadiation;
      lens.showGeneration = false;
      lens.showZoneNumbers = false;  // they are sized for the whole world

      let frame = 0;
      const draw = () => {
        frame = 0;
        const now = performance.now();
        const view = currentLensView(worldController, followed, center, cells);
        lens.view = view;
        lens.fillShape = canvas.clientWidth / view.cells >= DETAIL_MIN_CELL_PIXELS ? fillCreatureShape : null;
        lens.redraw();
        const ctx = lens.ctx;
        const cellWidth = canvas.width / view.cells;
        const cellHeight = canvas.height / view.cells;
        drawGrid(ctx, view.cells, cellWidth, cellHeight);
        ctx.save();
        // from here on, positions are cells of the world
        ctx.translate(-view.x * cellWidth, -view.y * cellHeight);
        drawCreatureDetails(ctx, worldController, view, cellWidth, cellHeight);
        if (showBittenPlants) drawBittenPlants(ctx, worldController, cellWidth, cellHeight, bittenPlantsColor);
        mutationRings.draw(ctx, cellWidth, cellHeight, now);
        const marked = selectedCreature
          ? selectedCreature.isAlive && worldController.generations.currentCreatures.includes(selectedCreature)
            ? selectedCreature.position : null
          : selectedCell;
        if (marked) drawMark(ctx, marked, cellWidth, cellHeight);
        ctx.restore();
        if (mutationRings.isActive(now)) requestDraw();
      };
      const requestDraw = () => {
        if (!frame) frame = requestAnimationFrame(draw);
      };

      requestDraw();
      const events = [WorldEvents.redraw, WorldEvents.startGeneration, WorldEvents.initializeWorld];
      events.forEach((event) => worldController.events.addEventListener(event, requestDraw));
      window.addEventListener("resize", requestDraw);
      return () => {
        if (frame) cancelAnimationFrame(frame);
        events.forEach((event) => worldController.events.removeEventListener(event, requestDraw));
        window.removeEventListener("resize", requestDraw);
      };
    },
    [worldController, followed, center, cells, selectedCreature, selectedCell, showWater, showRadiation,
      showBittenPlants, bittenPlantsColor, mutationRings]
  );

  // not onWheel: React listens to it passively, and the page would scroll too
  useEffect(
    function zoomWithWheel() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      let moved = 0;
      const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        // lines (deltaMode 1) are about 30 pixels
        moved += e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
        if (Math.abs(moved) < WHEEL_STEP) return;
        const next = moved < 0 ? zoomIn : zoomOut;
        moved = 0;
        if (next !== null) setCells(next);
      };
      canvas.addEventListener("wheel", onWheel, { passive: false });
      return () => canvas.removeEventListener("wheel", onWheel);
    },
    [zoomIn, zoomOut, setCells]
  );

  // a press and release on the canvas is a click on a cell; a drag moves the view and stops following
  const press = useRef<{ x: number; y: number; view: WorldView; dragging: boolean } | null>(null);
  const onCanvasDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const view = viewNow();
    if (!view || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    press.current = { x: e.clientX, y: e.clientY, view, dragging: false };
  };
  const onCanvasMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const start = press.current;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (!start.dragging && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    start.dragging = true;
    const rect = e.currentTarget.getBoundingClientRect();
    const [x, y] = lensCenter(start.view);
    const moved: GridPosition = [
      x - Math.round((dx / rect.width) * start.view.cells),
      y - Math.round((dy / rect.height) * start.view.cells),
    ];
    setFollow(false);
    // the centre of the view inside the world, so dragging back from an edge responds at once
    setCenter(lensCenter(lensView(moved, cells, worldSize)));
  };
  const onCanvasUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const start = press.current;
    press.current = null;
    const view = viewNow();
    if (!start || start.dragging || !view) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const cell = (relative: number) => Math.min(Math.max(Math.floor(relative * view.cells), 0), view.cells - 1);
    onCellClick(
      view.x + cell((e.clientX - rect.left) / rect.width),
      view.y + cell((e.clientY - rect.top) / rect.height)
    );
  };

  const onFollowChange = (value: boolean) => {
    // stay where the creature is now
    const view = viewNow();
    if (!value && view) setCenter(lensCenter(view));
    setFollow(value);
  };

  // slow motion is a speed of the Speed panel, so it is on whenever that speed is set, here or there
  const [pauseBetweenSteps, setPauseBetweenSteps] = useAtom(pauseBetweenStepsAtom);
  const [immediateSteps, setImmediateSteps] = useAtom(immediateStepsAtom);
  const [speedBefore, setSpeedBefore] = useAtom(speedBeforeSlowAtom);
  const slow = pauseBetweenSteps === SLOW_PAUSE_MS && immediateSteps === 1;
  const onSlowChange = (value: boolean) => {
    setSpeedBefore(value ? { pauseBetweenSteps, immediateSteps } : null);
    setPauseBetweenSteps(value ? SLOW_PAUSE_MS : speedBefore?.pauseBetweenSteps ?? 0);
    setImmediateSteps(value ? 1 : speedBefore?.immediateSteps ?? 1);
  };
  const hasMetabolism = useWorldValue((world) => world.generations.metabolismEnabled, false);

  // the panel is dragged by its title; null leaves it in its corner
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);
  // in a window that changed size it could be left outside: back to the corner
  useEffect(() => {
    const onResize = () => setPosition(null);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  const grab = useRef<{ x: number; y: number } | null>(null);
  const onTitleDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const rect = panelRef.current?.getBoundingClientRect();
    // the close button is inside the title
    if (!rect || e.button !== 0 || (e.target as Element).closest("button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    grab.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };
  const onTitleMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const rect = panelRef.current?.getBoundingClientRect();
    if (!grab.current || !rect) return;
    setPosition({
      left: Math.max(Math.min(e.clientX - grab.current.x, window.innerWidth - rect.width), 0),
      top: Math.max(Math.min(e.clientY - grab.current.y, window.innerHeight - rect.height), 0),
    });
  };
  const onTitleUp = () => {
    grab.current = null;
  };

  const label = t({ en: "Magnifier", es: "Lupa", ca: "Lupa" });
  const shown = Math.min(cells, worldSize);

  // in the body: the world is in a sticky box, and a panel inside it would be under the tabs. It only
  // opens with a click, so it is never rendered on the server
  return createPortal(
    <div
      ref={panelRef}
      role="region"
      aria-label={label}
      style={position ? { ...position, right: "auto", bottom: "auto" } : undefined}
      className="fixed bottom-4 right-4 z-30 w-[min(24rem,calc(100vw-2rem),calc(100vh-var(--control-bar-height)-13rem))] rounded-md bg-grey-mid text-sm text-white shadow-lg"
    >
      <div
        className="flex cursor-move touch-none select-none items-center gap-2 px-3 py-1"
        onPointerDown={onTitleDown}
        onPointerMove={onTitleMove}
        onPointerUp={onTitleUp}
        onPointerCancel={onTitleUp}
      >
        <b className="mr-auto">{label}</b>
        <Button
          variant="dark"
          icon={<FaTimes />}
          aria-label={t({ en: "Close the magnifier", es: "Cerrar la lupa", ca: "Tanca la lupa" })}
          onClick={() => setOpen(false)}
        />
      </div>
      <canvas
        ref={canvasRef}
        className={classNames("block aspect-square w-full touch-none bg-world", placeMode ? "cursor-crosshair" : "cursor-pointer")}
        onPointerDown={onCanvasDown}
        onPointerMove={onCanvasMove}
        onPointerUp={onCanvasUp}
        onPointerCancel={() => { press.current = null; }}
      />
      <div className="flex flex-wrap items-center gap-2 px-3 py-2">
        <span className="mr-auto">
          <CheckboxInput
            id="lens-follow"
            label={t({ en: "Follow selected", es: "Seguir a la seleccionada", ca: "Segueix la seleccionada" })}
            checked={follow}
            onChange={onFollowChange}
          />
        </span>
        <span className="whitespace-nowrap tabular-nums" title={t({ en: "Cells shown", es: "Celdas que se ven", ca: "Cel·les que es veuen" })}>
          {shown} × {shown}
        </span>
        <Button
          variant="dark"
          icon={<FaMinus />}
          aria-label={t({ en: "Zoom out", es: "Alejar", ca: "Allunya" })}
          disabled={zoomOut === null}
          onClick={() => zoomOut !== null && setCells(zoomOut)}
        />
        <Button
          variant="dark"
          icon={<FaPlus />}
          aria-label={t({ en: "Zoom in", es: "Acercar", ca: "Apropa" })}
          disabled={zoomIn === null}
          onClick={() => zoomIn !== null && setCells(zoomIn)}
        />
        <span className="mr-auto">
          <CheckboxInput
            id="lens-slow"
            label={t({ en: "Slow motion", es: "Cámara lenta", ca: "Càmera lenta" })}
            checked={slow}
            onChange={onSlowChange}
          />
        </span>
        <Button
          variant="dark"
          icon={<FaStepForward />}
          title={t({ en: "Pause and run one step", es: "Pausar y avanzar un paso", ca: "Pausa i avança un pas" })}
          onClick={() => worldController?.stepOnce()}
        >
          {t({ en: "One step", es: "Un paso", ca: "Un pas" })}
        </Button>
        <p className="w-full text-xs">
          {t({ en: "Triangle: last move.", es: "Triángulo: último movimiento.", ca: "Triangle: últim moviment." })}
          {hasMetabolism && ` ${t({ en: "Bar: mass.", es: "Barra: masa.", ca: "Barra: massa." })}`}
          {` ${t({ en: "Red: attack.", es: "Rojo: ataque.", ca: "Vermell: atac." })}`}
        </p>
      </div>
    </div>,
    document.body
  );
}

// faint lines between the cells, so neighbours of one colour can be told apart
function drawGrid(ctx: CanvasRenderingContext2D, cells: number, cellWidth: number, cellHeight: number): void {
  ctx.save();
  ctx.beginPath();
  for (let i = 1; i < cells; i++) {
    ctx.moveTo(i * cellWidth, 0);
    ctx.lineTo(i * cellWidth, cells * cellHeight);
    ctx.moveTo(0, i * cellHeight);
    ctx.lineTo(cells * cellWidth, i * cellHeight);
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(0, 0, 0, 0.12)";
  ctx.stroke();
  ctx.restore();
}

// a square around the selected creature or cell: the ring of the world view would cover its neighbours
function drawMark(ctx: CanvasRenderingContext2D, cell: GridPosition, cellWidth: number, cellHeight: number): void {
  const rect: [number, number, number, number] = [
    cell[0] * cellWidth - 1, cell[1] * cellHeight - 1, cellWidth + 2, cellHeight + 2,
  ];
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#000";
  ctx.strokeRect(...rect);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "#fff";
  ctx.strokeRect(...rect);
}
