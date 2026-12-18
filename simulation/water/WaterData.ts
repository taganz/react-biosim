import { RainType } from "./RainType";

export type WaterData = {
    waterFirstRainPerCell: number;
    waterCellCapacity: number;
    waterRainMaxPerCell: number,
    waterTotalPerCell: number,
    waterEvaporationPerCellPerGeneration: number,
    rainType : RainType,
    /** rainTypeSine: period of the wave in generations (0.25 = a quarter of the steps of a generation). 1 when missing */
    rainSinePeriod?: number


  };
