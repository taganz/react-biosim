export type RainType = "rainTypeSinSin" | "rainTypeUniform" | "rainTypeUniformNE" | "rainTypeZones"

// the values are saved in files; the labels are what the Scenario tab shows
export const rainTypeOptions = [
    {value: "rainTypeUniform", label: "Uniform: the same everywhere"},
    {value: "rainTypeSinSin", label: "Centre: most in the middle, none at the edges"},
    {value: "rainTypeUniformNE", label: "North-east: full in the top-right quarter, half elsewhere"},
    {value: "rainTypeZones", label: "Zones: only on the rain areas of the map"},
  ];
