import { Words } from "@/components/i18n/lang";
import { Translate } from "@/components/i18n/useLang";

/*
The names of the groups and fields of the creature and species panels, and of the rows of the
Top species table, by their English text. comparisonRows() (speciesComparison.ts) stays plain data
in English, so it can be tested without React; Group, Field and the table translate from here.
A text that is not here is shown as it is.
*/
const TEXT: Record<string, Omit<Words, "en">> = {
  // groups
  "Identity": { es: "Identidad", ca: "Identitat" },
  "Life": { es: "Vida", ca: "Vida" },
  "Life (average of the living)": { es: "Vida (media de las vivas)", ca: "Vida (mitjana de les vives)" },
  "Body": { es: "Cuerpo", ca: "Cos" },
  "Movement": { es: "Movimiento", ca: "Moviment" },
  "Movement (average of the living)": { es: "Movimiento (media de las vivas)", ca: "Moviment (mitjana de les vives)" },
  "Activity": { es: "Actividad", ca: "Activitat" },
  "Activity (average per creature, dead or alive)": { es: "Actividad (media por criatura, muerta o viva)", ca: "Activitat (mitjana per criatura, morta o viva)" },
  "Mass balance": { es: "Balance de masa", ca: "Balanç de massa" },
  "Mass balance (average per creature, dead or alive)": { es: "Balance de masa (media por criatura, muerta o viva)", ca: "Balanç de massa (mitjana per criatura, morta o viva)" },
  "Deaths": { es: "Muertes", ca: "Morts" },
  "Brain": { es: "Cerebro", ca: "Cervell" },
  "Population": { es: "Población", ca: "Població" },
  // fields
  "Id": { es: "Id", ca: "Id" },
  "Species": { es: "Especie", ca: "Espècie" },
  "Genus": { es: "Género", ca: "Gènere" },
  "Parent": { es: "Progenitor", ca: "Progenitor" },
  "Status": { es: "Estado", ca: "Estat" },
  "Health": { es: "Salud", ca: "Salut" },
  "Age": { es: "Edad", ca: "Edat" },
  "Born": { es: "Nacimiento", ca: "Naixement" },
  "Mass": { es: "Masa", ca: "Massa" },
  "Mass (average of the living)": { es: "Masa (media de las vivas)", ca: "Massa (mitjana de les vives)" },
  "Mass at birth": { es: "Masa al nacer", ca: "Massa en néixer" },
  "Metabolism": { es: "Metabolismo", ca: "Metabolisme" },
  "Basal consumption per step": { es: "Consumo basal por paso", ca: "Consum basal per pas" },
  "Thinking cost": { es: "Coste de pensar", ca: "Cost de pensar" },
  "Enough mass to move": { es: "Masa suficiente para moverse", ca: "Massa suficient per moure's" },
  "Enough mass to reproduce": { es: "Masa suficiente para reproducirse", ca: "Massa suficient per reproduir-se" },
  "Position": { es: "Posición", ca: "Posició" },
  "Last movement": { es: "Último movimiento", ca: "Últim moviment" },
  "Direction": { es: "Dirección", ca: "Direcció" },
  "Distance index": { es: "Índice de distancia", ca: "Índex de distància" },
  "Steps stopped": { es: "Pasos parada", ca: "Passos aturada" },
  "Progress to the goal": { es: "Avance hacia la meta", ca: "Avanç cap a la meta" },
  "Water in its cell": { es: "Agua en su celda", ca: "Aigua a la seva cel·la" },
  "Children": { es: "Hijos", ca: "Fills" },
  "Attacks": { es: "Ataques", ca: "Atacs" },
  "Bites (kills) of plants": { es: "Mordiscos (muertes) de plantas", ca: "Mossegades (morts) de plantes" },
  "Bites (kills) of animals": { es: "Mordiscos (muertes) de animales", ca: "Mossegades (morts) d'animals" },
  "Alive": { es: "Vivas", ca: "Vives" },
  "Started generation": { es: "Empezaron la generación", ca: "Van començar la generació" },
  "Born since": { es: "Nacidas desde entonces", ca: "Nascudes des de llavors" },
  "Died": { es: "Muertas", ca: "Mortes" },
  "Average age": { es: "Edad media", ca: "Edat mitjana" },
  "Genes": { es: "Genes", ca: "Gens" },
  "Genes stamina": { es: "Genes de resistencia", ca: "Gens de resistència" },
  "Genes birth mass": { es: "Genes de masa al nacer", ca: "Gens de massa en néixer" },
  "Genes detect radius": { es: "Genes de radio de detección", ca: "Gens de radi de detecció" },
  "Genes oscillator period": { es: "Genes del periodo del oscilador", ca: "Gens del període de l'oscil·lador" },
  "Neurons": { es: "Neuronas", ca: "Neurones" },
  "Connections": { es: "Conexiones", ca: "Connexions" },
  "Stamina": { es: "Resistencia", ca: "Resistència" },
  "Detect radius": { es: "Radio de detección", ca: "Radi de detecció" },
  "Oscillator period": { es: "Periodo del oscilador", ca: "Període de l'oscil·lador" },
  "Strongest action": { es: "Acción más fuerte", ca: "Acció més forta" },
  "Birth mass factor": { es: "Factor de masa al nacer", ca: "Factor de massa en néixer" },
  "Detect radius (cells)": { es: "Radio de detección (celdas)", ca: "Radi de detecció (cel·les)" },
  "Oscillator period (steps)": { es: "Periodo del oscilador (pasos)", ca: "Període de l'oscil·lador (passos)" },
  // mass balance
  "Mass at start": { es: "Masa al inicio", ca: "Massa a l'inici" },
  "+ Photosynthesis": { es: "+ Fotosíntesis", ca: "+ Fotosíntesi" },
  "+ Eaten from plants": { es: "+ Comido de plantas", ca: "+ Menjat de plantes" },
  "+ Eaten from animals": { es: "+ Comido de animales", ca: "+ Menjat d'animals" },
  "− Basal": { es: "− Basal", ca: "− Basal" },
  "− Thinking": { es: "− Pensar", ca: "− Pensar" },
  "− Moving": { es: "− Moverse", ca: "− Moure's" },
  "− Attacking": { es: "− Atacar", ca: "− Atacar" },
  "− Reproduction cost": { es: "− Coste de reproducción", ca: "− Cost de reproducció" },
  "− Given to children": { es: "− Dado a los hijos", ca: "− Donat als fills" },
  "− Bitten by predators": { es: "− Mordido por depredadores", ca: "− Mossegat per depredadors" },
  "= Mass now or at death": { es: "= Masa ahora o al morir", ca: "= Massa ara o en morir" },
  "= Mass now": { es: "= Masa ahora", ca: "= Massa ara" },
  "= Mass at death": { es: "= Masa al morir", ca: "= Massa en morir" },
  "Not assimilated": { es: "No asimilado", ca: "No assimilat" },
  // causes of death (DEATH_CAUSE_LABELS)
  "Old age": { es: "Vejez", ca: "Vellesa" },
  "Ran out of mass": { es: "Se quedó sin masa", ca: "Es va quedar sense massa" },
  "Replaced by a placed creature": { es: "Sustituida por una criatura colocada", ca: "Substituïda per una criatura col·locada" },
  "Eaten": { es: "Comida", ca: "Menjada" },
  "Health reached 0": { es: "La salud llegó a 0", ca: "La salut va arribar a 0" },
  "Unknown cause": { es: "Causa desconocida", ca: "Causa desconeguda" },
};

/** a group, field or row name of the panels in the current language */
export function statLabel(t: Translate, text: string): string {
  const words = TEXT[text];
  return words ? t({ en: text, ...words }) : text;
}
