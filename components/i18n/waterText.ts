import { WATER_ISSUE_TEXT, WaterIssue, WaterIssueCode, waterIssueText } from "@/simulation/water/checkWaterSettings";
import { Words } from "./lang";

// the texts of checkWaterSettings, in each language; the English ones are the engine's
const TEXT: Record<WaterIssueCode, Omit<Words, "en">> = {
  notEnoughWater: {
    es: "La primera generación necesita al menos {need} de agua ({population} criaturas × la menor masa al nacer), "
      + "pero el mundo tiene {total} ({size}² celdas × Agua total por celda). "
      + "Sube Agua total (por celda) o baja la población inicial o las masas al nacer.",
    ca: "La primera generació necessita almenys {need} d'aigua ({population} criatures × la massa més petita en néixer), "
      + "però el món en té {total} ({size}² cel·les × Aigua total per cel·la). "
      + "Puja Aigua total (per cel·la) o baixa la població inicial o les masses en néixer.",
  },
  mayNotStart: {
    es: "La primera generación puede necesitar hasta {need} de agua ({population} criaturas × la mayor masa al nacer), "
      + "pero el mundo tiene {total}. Si la mayoría de criaturas son de los géneros más pesados, la ejecución no empezará.",
    ca: "La primera generació pot necessitar fins a {need} d'aigua ({population} criatures × la massa més gran en néixer), "
      + "però el món en té {total}. Si la majoria de criatures són dels gèneres més pesants, l'execució no començarà.",
  },
  firstRainAboveLeft: {
    es: "Agua inicial por celda es más de lo que deja la primera generación: las celdas empezarán con {left} como mucho cada una.",
    ca: "Aigua inicial per cel·la és més del que deixa la primera generació: les cel·les començaran amb {left} com a màxim cadascuna.",
  },
  firstRainAboveCapacity: {
    es: "Agua inicial por celda supera Capacidad de agua de la celda: las celdas empezarán con {capacity} como mucho.",
    ca: "Aigua inicial per cel·la supera Capacitat d'aigua de la cel·la: les cel·les començaran amb {capacity} com a màxim.",
  },
  noRainAreas: {
    es: "El tipo de lluvia es Zonas, pero el mapa no tiene ningún área de lluvia con peso mayor que 0: las celdas empiezan sin agua y nunca lloverá. "
      + "Añade un objeto Rectángulo de lluvia o Elipse de lluvia al mapa.",
    ca: "El tipus de pluja és Zones, però el mapa no té cap àrea de pluja amb pes més gran que 0: les cel·les comencen sense aigua i no plourà mai. "
      + "Afegeix un objecte Rectangle de pluja o El·lipse de pluja al mapa.",
  },
  sinePeriodNotPositive: {
    es: "El tipo de lluvia es Seno, pero el periodo de la lluvia no es mayor que 0: llueve lo mismo en cada paso.",
    ca: "El tipus de pluja és Sinus, però el període de la pluja no és més gran que 0: plou el mateix a cada pas.",
  },
  sinePeriodTooShort: {
    es: "El tipo de lluvia es Seno, pero su periodo es de solo {steps} pasos "
      + "(el periodo de la lluvia × Pasos por generación): la onda es demasiado corta para seguirla. Elige un periodo más largo.",
    ca: "El tipus de pluja és Sinus, però el seu període és de només {steps} passos "
      + "(el període de la pluja × Passos per generació): l'ona és massa curta per seguir-la. Tria un període més llarg.",
  },
};

/** an issue of the water settings, written in every language */
export function waterErrorText(issue: WaterIssue): Words {
  return {
    en: waterIssueText(issue, WATER_ISSUE_TEXT[issue.code]),
    es: waterIssueText(issue, TEXT[issue.code].es),
    ca: waterIssueText(issue, TEXT[issue.code].ca),
  };
}
