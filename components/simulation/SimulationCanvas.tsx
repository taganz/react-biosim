"use client";

import WorldCanvas from "@/simulation/world/WorldCanvas";
import WorldController from "@/simulation/world/WorldController";
import {WorldEvents} from "@/simulation/events/WorldEvents";
import { useAtom, useSetAtom, useAtomValue } from "jotai";
import { useCallback, useEffect, useRef, useState } from "react";
import {worldCanvasAtom, simulationDataAtom, worldControllerAtom, selectedCreatureAtom, selectedSpeciesAtom, selectedCellAtom, userSelectCreatureAtom, waitForCreatureTextAtom, placeModeAtom, placeMessageAtom, labSpeciesAtom, syncGeneration1Atom, lensOpenAtom, lensCellsAtom, lensFollowAtom, lensCenterAtom, currentLensView} from "./store";
import PlaceModeBar from "./PlaceModeBar";
import WorldLegend from "./WorldLegend";
import WorldLens from "./WorldLens";
import { placeOnWorld } from "./placeOnWorld";
import type { WorldView } from "@/simulation/world/worldLens";
import MutationRings from "@/simulation/world/MutationRings";
import { drawBittenPlants } from "@/simulation/world/BittenPlantMarks";
import { showWaterAtom, showRadiationAtom, showMutationsAtom, showBittenPlantsAtom, bittenPlantsColorAtom, radiationToolAtom, radiationPulseRadiusAtom, radiationPulseIntensityAtom } from "./store/guiControlsAtoms";
import { Species } from "@/simulation/creature/Species";
import Creature from "@/simulation/creature/Creature";
import type { Gene } from "@/simulation/creature/brain/Genome";
import { startUpScenarioSimulationData } from "@/simulation/startupScenario";
import { useT } from "@/components/i18n/useLang";
//import WorldGenerationsData from "@/simulation/generations/WorldGenerationsData";
//import EventLogger from "@/simulation/logger/EventLogger";

interface Props {
  className?: string;
}

export default function SimulationCanvas({ className }: Props) {
  const canvasRef = useRef(null);
  // transparent canvas on top of the world for marks that must not be saved in GIFs or images
  const overlayRef = useRef<HTMLCanvasElement>(null);
  //const counter = useRef(0);
  //const counterMax = useRef(0);
  //const worldCreatures = useAtomValue(worldCreaturesAtom);
  const [worldCanvas, setWorldCanvas] = useAtom(worldCanvasAtom);
  //const [immediateStepsCount, setImmediateStepsCount] = useAtom(immediateStepsCountAtom);
  const [worldController, setWorldController] = useAtom(worldControllerAtom);
  const [selectedCreature, setSelectedCreature] = useAtom(selectedCreatureAtom);
  const setSelectedSpecies = useSetAtom(selectedSpeciesAtom);
  const userSelectCreature = useSetAtom(userSelectCreatureAtom);
  const setWaitForCreatureText = useSetAtom(waitForCreatureTextAtom);
  const [selectedCell, setSelectedCell] = useAtom(selectedCellAtom);
  // the selected creature, for the click handler and followSelectedSpecies without re-binding them
  const selectedCreatureRef = useRef(selectedCreature);
  useEffect(() => {
    selectedCreatureRef.current = selectedCreature;
  }, [selectedCreature]);
  const [simulationData, setSimulationData] = useAtom(simulationDataAtom);
  const showWater = useAtomValue(showWaterAtom);
  const showRadiation = useAtomValue(showRadiationAtom);
  const showMutations = useAtomValue(showMutationsAtom);
  const showBittenPlants = useAtomValue(showBittenPlantsAtom);
  const bittenPlantsColor = useAtomValue(bittenPlantsColorAtom);
  const radiationTool = useAtomValue(radiationToolAtom);
  const pulseRadius = useAtomValue(radiationPulseRadiusAtom);
  const pulseIntensity = useAtomValue(radiationPulseIntensityAtom);
  const [placeMode, setPlaceMode] = useAtom(placeModeAtom);
  const setPlaceMessage = useSetAtom(placeMessageAtom);
  const labSpecies = useAtomValue(labSpeciesAtom);
  const syncGeneration1 = useSetAtom(syncGeneration1Atom);
  const lensOpen = useAtomValue(lensOpenAtom);
  const lensCells = useAtomValue(lensCellsAtom);
  const lensFollow = useAtomValue(lensFollowAtom);
  const [lensCell, setLensCell] = useAtom(lensCenterAtom);
  const t = useT();

  // the species of generation 1 of the draft are the species marked in the lab: keep them linked
  useEffect(() => syncGeneration1(), [labSpecies, simulationData, syncGeneration1]);

  useEffect(
    function instantiateWorld() {

      const simData = startUpScenarioSimulationData;

      let worldController = new WorldController(simData);
      const simCode = worldController.startRun(simData);  
      simData.worldControllerData.simCode = simCode;
      
      setWorldController(worldController);
      setSimulationData(simData);

      if (canvasRef.current) {
        const canvas : HTMLCanvasElement = canvasRef.current;
        setWorldCanvas(new WorldCanvas(worldController, canvas));
        //TODO window.addEventListener("resize", this.redrawWorldCanvas.bind(this));
      } else {
        throw new Error("Cannot found canvas");
      }


      return () => {
        console.log("*** worldControlled destroyed ***");
        worldController.pause();
        setWorldController(null);
        console.log("*** worldCanvas destroyed ***");
        setWorldCanvas(null);
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    },[]);

  //TODO - cal afegir resize --> redraw?
  useEffect(
    function bindWorldControllerEvents() {

      if (worldController && worldCanvas) {        

  
        const startGenerationCallback = () => {
          worldCanvas.redraw();
        };
  
        const redrawCallback = () => {
          worldCanvas.redraw();
        };
  
  
    //    worldController.events.addEventListener(WorldEvents.initializeWorld,initializeWorldCallback);
        worldController.events.addEventListener(WorldEvents.startGeneration,startGenerationCallback);
        worldController.events.addEventListener(WorldEvents.redraw,redrawCallback);
        console.log("SimulationCanvas addEventListeners");
        
      return () => {
    //    worldController.events.removeEventListener(WorldEvents.initializeWorld,initializeWorldCallback);
        worldController.events.removeEventListener(WorldEvents.startGeneration,startGenerationCallback);
        worldController.events.removeEventListener(WorldEvents.redraw, redrawCallback);
      };
    }

  }, [worldController, worldCanvas]);

  // the water layer is a viewer option from Simulation → Water; redraws at once, also while paused
  useEffect(
    function syncShowWater() {
      worldCanvas?.setShowWater(showWater);
    },
    [worldCanvas, showWater]
  );

  useEffect(
    function syncShowRadiation() {
      worldCanvas?.setShowRadiation(showRadiation);
    },
    [worldCanvas, showRadiation]
  );

  // Creature selection lives here (not in a tab) so it works whatever tab is open.
  // What a click on a cell does, on the world and on the magnifier
  const clickCell = useCallback(
    (worldX: number, worldY: number) => {
      if (!worldController) return;
      // place mode (Lab and Population tabs): a creature instead of a selection
      if (placeMode) {
        const outcome = placeOnWorld(worldController, placeMode, worldX, worldY, t);
        setPlaceMessage(outcome.message);
        if (outcome.stop) setPlaceMode(null);
        if (outcome.creature) {
          userSelectCreature(outcome.creature);
          setSelectedSpecies(Species.of(outcome.creature));
          setSelectedCell(null);
        }
        return;
      }
      // the radiation tool of Simulation → Radiation: a pulse instead of a selection
      if (radiationTool) {
        worldController.irradiate(worldX, worldY, pulseRadius, pulseIntensity);
        return;
      }
      // the animal of the cell; a second click on it selects the plant under it
      const cell = worldController.grid.cell(worldX, worldY);
      const creature = cell.animal && cell.plant && selectedCreatureRef.current === cell.animal
        ? cell.plant
        : cell.animal ?? cell.plant;
      userSelectCreature(creature ?? null);
      setSelectedSpecies(
        creature ? Species.of(creature) : undefined
      );
      // an empty cell (or an obstacle) is selected instead, to show its water and objects
      setSelectedCell(creature ? null : [worldX, worldY]);
    },
    [worldController, userSelectCreature, setSelectedSpecies, setSelectedCell,
      radiationTool, pulseRadius, pulseIntensity, placeMode, setPlaceMode, setPlaceMessage, t]
  );

  useEffect(
    function bindCanvasMouseEvents() {
      if (!worldController || !worldCanvas) return;

      const onClick = (e: MouseEvent) => {
        const [worldX, worldY] = worldCanvas.mouseEventPosToWorld(e);
        // the magnifier goes where the user clicks
        setLensCell([worldX, worldY]);
        clickCell(worldX, worldY);
      };

      // draw a small square at cursor position to help selecting a creature
      const onMouseMove = (e: MouseEvent) => {
        if (worldController.isPaused) {
          const [worldX, worldY] = worldCanvas.mouseEventPosToWorld(e);
          worldCanvas.redraw();
          worldCanvas.drawRectStroke(worldX, worldY, 1, 1, "rgba(0,0,0,0.5)", 1.5);
          // the cells the pulse would reach
          if (radiationTool) worldCanvas.drawCircleStroke(worldX, worldY, pulseRadius, "rgba(150,0,220,0.9)");
        }
      };

      worldCanvas.canvas.addEventListener("click", onClick);
      worldCanvas.canvas.addEventListener("mousemove", onMouseMove);
      return () => {
        worldCanvas.canvas.removeEventListener("click", onClick);
        worldCanvas.canvas.removeEventListener("mousemove", onMouseMove);
      };
    },
    [worldController, worldCanvas, clickCell, setLensCell, radiationTool, pulseRadius]
  );

  // Esc leaves place mode
  useEffect(
    function leavePlaceModeWithEscape() {
      if (!placeMode) return;
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") setPlaceMode(null);
      };
      window.addEventListener("keydown", onKeyDown);
      return () => window.removeEventListener("keydown", onKeyDown);
    },
    [placeMode, setPlaceMode]
  );

  // the creatures are replaced at the start of each generation, so the selection moves to a
  // creature of the same species. Offspring mutate often, so when no creature has the exact
  // genome, the closest relative (most genes in common) and its species are selected instead
  useEffect(
    function followSelectedSpecies() {
      if (!worldController) return;

      const onStartGeneration = () => {
        const previous = selectedCreatureRef.current;
        if (!previous) return;
        const candidates = worldController.generations.currentCreatures.filter((creature) => creature.isAlive);
        // already in the new generation, e.g. it was selected by id when it was born
        if (candidates.includes(previous)) return;

        const sameSpecies = candidates.find((creature) => creature.speciesId === previous.speciesId);
        if (sameSpecies) {
          setSelectedCreature(sameSpecies);
          return;
        }

        let closest: Creature | null = null;
        let closestShared = 0;
        for (const creature of candidates) {
          const shared = sharedGenes(previous.brain.genome.genes, creature.brain.genome.genes);
          if (shared > closestShared) {
            closest = creature;
            closestShared = shared;
          }
        }
        setSelectedCreature(closest);
        setSelectedSpecies(closest ? Species.of(closest) : undefined);
      };

      worldController.events.addEventListener(WorldEvents.startGeneration, onStartGeneration);
      return () => {
        worldController.events.removeEventListener(WorldEvents.startGeneration, onStartGeneration);
      };
    },
    [worldController, setSelectedCreature, setSelectedSpecies]
  );

  // a creature asked for by id in the Population tab was born: select it like a click would
  useEffect(
    function selectWatchedCreature() {
      if (!worldController) return;

      const onBorn = (e: Event) => {
        const { creature } = (e as CustomEvent<{ creature: Creature }>).detail;
        setSelectedCreature(creature);
        setSelectedSpecies(Species.of(creature));
        setSelectedCell(null);
        setWaitForCreatureText("");
      };

      worldController.events.addEventListener(WorldEvents.watchedCreatureBorn, onBorn);
      return () => {
        worldController.events.removeEventListener(WorldEvents.watchedCreatureBorn, onBorn);
      };
    },
    [worldController, setSelectedCreature, setSelectedSpecies, setSelectedCell, setWaitForCreatureText]
  );

  // ring around the selected creature, or square around the selected cell, drawn on the overlay
  // whenever the world is redrawn and right away when the selection changes (also while paused).
  // Below them, the mutation rings: each redraw starts one for every new mutation birth, and
  // while some ring is visible the overlay is redrawn on every animation frame. Under the rings,
  // the outlines of the plants bitten in the last steps (they follow the steps, not the time)
  const [mutationRings] = useState(() => new MutationRings());
  useEffect(
    function highlightSelectedCreature() {
      const overlay = overlayRef.current;
      if (!worldController || !worldCanvas || !overlay) return;
      if (!showMutations) mutationRings.clear();

      let frame = 0;
      const drawOverlay = () => {
        const now = performance.now();
        worldCanvas.drawSelectionOverlay(overlay, selectedCreature, selectedCell,
          (ctx, cellWidth, cellHeight) => {
            if (showBittenPlants) drawBittenPlants(ctx, worldController, cellWidth, cellHeight, bittenPlantsColor);
            mutationRings.draw(ctx, cellWidth, cellHeight, now);
            if (lensOpen) {
              const view = currentLensView(worldController, lensFollow ? selectedCreature : null, lensCell, lensCells);
              drawLensFrame(ctx, view, cellWidth, cellHeight);
            }
          });
        if (!frame && mutationRings.isActive(now)) frame = requestAnimationFrame(animate);
      };
      const animate = () => {
        frame = 0;
        drawOverlay();
      };
      const onRedraw = () => {
        mutationRings.collect(worldController.generations, performance.now(), showMutations);
        drawOverlay();
      };
      const events = [WorldEvents.redraw, WorldEvents.startGeneration, WorldEvents.initializeWorld];

      onRedraw();
      events.forEach((event) => worldController.events.addEventListener(event, onRedraw));
      return () => {
        if (frame) cancelAnimationFrame(frame);
        events.forEach((event) => worldController.events.removeEventListener(event, onRedraw));
      };
    },
    [worldController, worldCanvas, selectedCreature, selectedCell, showMutations, showBittenPlants, bittenPlantsColor, mutationRings,
      lensOpen, lensFollow, lensCell, lensCells]
  );

  return (
    // self-start: as a grid item the wrapper would stretch to the height of the tabs column.
    // lg:sticky: in two columns the world stays in view, under the control bar, while the tabs scroll
    <div className="relative self-start lg:sticky lg:top-[calc(var(--control-bar-height)+1.25rem)]">
      {/* block, so the wrapper has exactly the canvas height and the overlay lines up */}
      <canvas className={`block ${placeMode ? "cursor-crosshair" : ""} ${className ?? ""}`} id="simCanvas" ref={canvasRef}></canvas>
      <canvas
        ref={overlayRef}
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0"
      ></canvas>
      <PlaceModeBar />
      <WorldLegend />
      {lensOpen && <WorldLens mutationRings={mutationRings} onCellClick={clickCell} />}
    </div>
  );
}

// the part of the world the magnifier shows
function drawLensFrame(ctx: CanvasRenderingContext2D, view: WorldView, cellWidth: number, cellHeight: number): void {
  const rect: [number, number, number, number] = [
    view.x * cellWidth, view.y * cellHeight, view.cells * cellWidth, view.cells * cellHeight,
  ];
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#fff";
  ctx.strokeRect(...rect);
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#1e3b95";
  ctx.strokeRect(...rect);
}

// number of genes two genomes have in common, counting repeated genes once per occurrence
function sharedGenes(a: Gene[], b: Gene[]): number {
  const counts = new Map<Gene, number>();
  a.forEach((gene) => counts.set(gene, (counts.get(gene) ?? 0) + 1));
  let shared = 0;
  for (const gene of b) {
    const count = counts.get(gene) ?? 0;
    if (count > 0) {
      shared++;
      counts.set(gene, count - 1);
    }
  }
  return shared;
}
