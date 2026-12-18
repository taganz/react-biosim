import React, { useEffect, useRef, useCallback} from 'react';
import GIF from 'gif.js';
// using GIF in react https://github.com/jnordberg/gif.js/issues/115
import Button from "@/components/global/Button";
import {stateInitialAtom, stateStartPendingAtom, stateRecordingAtom, stateSavePendingAtom, gifAtom, framesAtom} from "../../store/gif";

import {worldControllerAtom} from "../../store"
import { WorldEvents } from "@/simulation/events/WorldEvents";
import {useAtom, useAtomValue} from 'jotai';
import {gifWorkerAsString} from "./gifWorkerAsString"
import { useT } from "@/components/i18n/useLang";


const CanvasToGIF: React.FC = () => {

  const worldController = useAtomValue(worldControllerAtom);

  // gif parameters

  // record a frame every N steps to keep generation size to 100 frames
  const gifStepsBetweenImageRecord = worldController ? Math.floor(worldController.stepsPerGen/100) : 5;  

  // delay in gif frames to keep gif duration similar to real time
  const gifFrameDelay = worldController ? Math.floor(worldController.stepsPerGen / 15) : 40;    

  const t = useT();
  // states
  const [stateInitial, setStateInitial] = useAtom(stateInitialAtom);
  const [stateRecording, setStateRecording] = useAtom(stateRecordingAtom);
  const [stateStartPending, setStateStartPending] = useAtom(stateStartPendingAtom);
  const [stateSavePending, setStateSavePending] = useAtom(stateSavePendingAtom);

  const [gif, setGif] = useAtom(gifAtom);
  const [frames, setFrames] = useAtom(framesAtom);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  
  // get canvas into canvasRef.current when mounting
  useEffect(()=> {
    
    let canvas : HTMLCanvasElement = document.getElementById('simCanvas') as HTMLCanvasElement;;
    if (canvas) {
      canvasRef.current = canvas;
      //console.log("CanvasToGif canvasRef.current = ", canvasRef.current);
      setStateInitial(true);
      setStateStartPending(false);
      setStateRecording(false);
      setStateStartPending(false);
    }
    else {
      //console.log("CanvasToGif canvas not found! ", canvas);
    }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    
  
  const startRecording = () => {
    if (stateInitial || stateSavePending) {
      setStateInitial(false);
      setStateSavePending(false);
      setStateStartPending(true);
      setFrames(0);
        // --> setGif(new GIF({ workers: 2, workerScript: process.env.REACT_APP_PUBLIC_URL + '/gif.worker.js', quality: 10 }));
        // setGif(new GIF({ workers: 2, workerScript: 'http://localhost:3000/gif.workers.js', quality: 10 }));    // <--- conseguir url del servidor via process.env
        
      var workerStr =  gifWorkerAsString; // worker code as a string.
      var workerBlob = new Blob([workerStr as BlobPart], {   // RD: as BlobPart?
            type: 'application/javascript'
      });
      setGif(new GIF({
            workers: 2,
            workerScript: URL.createObjectURL(workerBlob),
            quality: 10
      }));        
      }
    }


  const downloadGIF = () => {
    if (stateSavePending) {
      setStateSavePending(false);
      setStateInitial(true);
      (gif as GIF).on('finished', (blob: any) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `sim ${worldController!.simCode} generation ${worldController!.currentGen.toString()}.gif`;
        document.body.appendChild(a);
        a.click();
      });
      (gif as GIF).render();
      
    }
  };

  const onInitializeWorld = useCallback( ()=> {
    if (stateStartPending || stateRecording) {
      setStateStartPending(false);
      setStateRecording(false);
      setStateSavePending(true);
    }
  }, [stateStartPending, stateRecording, setStateStartPending, setStateRecording, setStateSavePending ])

  const onStartGeneration = useCallback( ()=> {
    if (stateStartPending) {
      setStateStartPending(false);
      setStateRecording(true);
    }
    else {
      if (stateRecording) {
        setStateRecording(false);
        setStateSavePending(true);
      }      
    }

  }, [stateStartPending, stateRecording, setStateStartPending, setStateRecording, setStateSavePending ]);
  

  // add current canvas frame to GIF
  const onEndStep = useCallback(() => {
    if (!canvasRef.current) {
        console.error("Canvas not found", canvasRef.current);
        return;
    }
    if (stateRecording) {
      const ctx = canvasRef.current.getContext('2d');

      if (ctx)  {    
        if (frames % gifStepsBetweenImageRecord == 0) {    
          // Add current canvas frame to GIF
          //(gif as GIF).addFrame(canvasRef.current, { copy: true, delay: 100 });
          (gif as GIF).addFrame(canvasRef.current, {copy: true, delay: gifFrameDelay });    
        }
        setFrames((frames) => frames+1);
      }
      else {
        console.log("ctx not found ", ctx, canvasRef.current);
      }
    }
  }, [gif, gifFrameDelay, setFrames, stateRecording, frames, gifStepsBetweenImageRecord ]);

  // Bind worldController events
  useEffect(() => {


    
    if (worldController) {
      //onEndStep();

      worldController.events.addEventListener(
        WorldEvents.endStep,
        onEndStep
      );

      worldController.events.addEventListener(
        WorldEvents.initializeWorld,
        onInitializeWorld
      );
      worldController.events.addEventListener(
        WorldEvents.startGeneration,
        onStartGeneration
      );
      return () => {
        worldController.events.removeEventListener(
          WorldEvents.endStep,
          onEndStep
        );
        worldController.events.removeEventListener(
          WorldEvents.initializeWorld,
          onInitializeWorld
        );
        worldController.events.removeEventListener(
          WorldEvents.startGeneration,
          onStartGeneration
        );
        };
    }
  }, [onEndStep, onInitializeWorld, onStartGeneration, worldController]);



  const handleSaveImage = () => {
    if (!canvasRef.current) {
      console.error("Canvas not found", canvasRef.current);
      return;
    }
    var mimeType = 'image/png'; // You can also use 'image/jpeg'
    var dataURL = canvasRef.current.toDataURL(mimeType);
    var link = document.createElement('a');
    link.href = dataURL;

    // Set the download attribute to specify the filename
    link.download = worldController
      ? `sim ${worldController.simCode} generation ${worldController.currentGen.toString()}.png`
      : "sim.png";

    // Simulate a click on the link to trigger the download
    link.click();
  };


  const recordedSteps = Math.max(0, frames - 1);

  return (
    <div className="flex flex-col gap-2">
      <div>
        <Button onClick={handleSaveImage}>
{t({ en: "Save PNG image", es: "Guardar imagen PNG", ca: "Desa la imatge PNG" })}
        </Button>
      </div>
      <p role="status">
        {stateInitial && t({ en: "Press \"Record GIF\" to record the next generation.", es: "Pulsa «Grabar GIF» para grabar la siguiente generación.", ca: "Prem «Enregistra un GIF» per enregistrar la generació següent." })}
        {stateStartPending && t({ en: "Recording will start at the next generation…", es: "La grabación empezará en la siguiente generación…", ca: "L'enregistrament començarà a la generació següent…" })}
        {stateRecording && t({ en: "Recording generation… {steps} steps", es: "Grabando la generación… {steps} pasos", ca: "Enregistrant la generació… {steps} passos" }, { steps: recordedSteps })}
        {stateSavePending && t({ en: "Ready to download ({steps} steps). Rendering can take some time.", es: "Listo para descargar ({steps} pasos). Generarlo puede tardar un poco.", ca: "A punt per baixar ({steps} passos). Generar-lo pot trigar una mica." }, { steps: recordedSteps })}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={startRecording} disabled={!(stateInitial || stateSavePending)}>
{t({ en: "Record GIF", es: "Grabar GIF", ca: "Enregistra un GIF" })}
        </Button>
        <Button onClick={downloadGIF} disabled={!stateSavePending}>
{t({ en: "Download GIF", es: "Descargar GIF", ca: "Baixa el GIF" })}
        </Button>
      </div>
    </div>
  );
};

export default CanvasToGIF;
