import { Words } from "@/components/i18n/lang";
import { PhenotypeMetric } from "@/simulation/creature/phenotypeMetrics";

/** what the "fitness" phenotype mode can show */
export const PHENOTYPE_METRIC_LABELS: Record<PhenotypeMetric, Words> = {
  food: { en: "Food gained", es: "Alimento obtenido", ca: "Aliment obtingut" },
  children: { en: "Children", es: "Hijos", ca: "Fills" },
  stamina: { en: "Stamina", es: "Resistencia (Stamina)", ca: "Resistència (Stamina)" },
  birthMass: { en: "Mass at birth", es: "Masa al nacer", ca: "Massa en néixer" },
  detectRadius: { en: "Detect radius", es: "Radio de detección", ca: "Radi de detecció" },
};
