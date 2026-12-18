export type RainType = "rainTypeSinSin" | "rainTypeUniform" | "rainTypeUniformNE" | "rainTypeZones" | "rainTypeSine"

// the values are saved in files; the labels are what the Scenario tab shows
export const rainTypeOptions = [
    {value: "rainTypeUniform", label: "Uniform: the same everywhere"},
    {value: "rainTypeSinSin", label: "Centre: most in the middle, none at the edges"},
    {value: "rainTypeUniformNE", label: "North-east: full in the top-right quarter, half elsewhere"},
    {value: "rainTypeZones", label: "Zones: only on the rain areas of the map"},
    {value: "rainTypeSine", label: "Sine: the same everywhere, rising and falling over time"},
  ];

// rainTypeSine: the period of the wave as a multiple of the steps of a generation.
// Below 1 it is a fraction of a generation, above 1 it lasts several generations
export const RAIN_SINE_PERIOD_DEFAULT = 1;
export const rainSinePeriodOptions = [
    {value: 1 / 16, label: "1/16 of a generation"},
    {value: 1 / 8, label: "1/8 of a generation"},
    {value: 1 / 4, label: "1/4 of a generation"},
    {value: 1 / 3, label: "1/3 of a generation"},
    {value: 1 / 2, label: "1/2 of a generation"},
    {value: 1, label: "1 generation"},
    {value: 2, label: "2 generations"},
    {value: 3, label: "3 generations"},
    {value: 4, label: "4 generations"},
    {value: 5, label: "5 generations"},
    {value: 10, label: "10 generations"},
    {value: 20, label: "20 generations"},
  ];
