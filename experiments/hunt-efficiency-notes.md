# Eficiencia de caza: cazadores con metabolismo

Experimento del 25 de diciembre de 2026. Scripts: [hunt-efficiency-build.ts](hunt-efficiency-build.ts), que genera [hunt-efficiency.json](hunt-efficiency.json), y [hunt-efficiency-analyze.py](hunt-efficiency-analyze.py), que resume el log de criaturas.

```bash
npx tsx experiments/hunt-efficiency-build.ts     # FLEE, PREY_RADIUS y CHASE se pueden cambiar con variables de entorno
npm run sim -- experiments/hunt-efficiency.json --seed 1 --name he-s1 --log --set constants.LOG_CREATURES=true
python3 experiments/hunt-efficiency-analyze.py results/he-s1
```

## Por qué `hunt.json` se extingue con metabolismo

Generación 1, semilla 1, 300 pasos, cambiando solo los costes indicados:

| Costes | Cazadores muertos (paso mediano) | Presas muertas (paso mediano) |
|---|---|---|
| Los de inicio | 10 de 10 (48) | 50 de 50 (7) |
| Mover = 0,02 (inicio: 0,8) | 10 de 10 (74) | 50 de 50 (48) |
| Mover = 0 | 10 de 10 (197) | 50 de 50 (62) |
| Basal = 0 | 10 de 10 (227) | 50 de 50 (12) |
| Mover = 0 y basal = 0 | 0 de 10 | 50 de 50 (96) |
| Mover, basal, pensar y buscar = 0 | 0 de 10 | 0 de 50 |

1. **Moverse**: cada intento cuesta 0,8 × la masa al nacer, así que solo da para un paso.
2. **Consumo basal**: con un 1 % de la masa por paso, quien no come baja del 10 % de su masa hacia el paso 230, antes del 300, aunque no se mueva.
3. **Las presas no tienen comida**: no hay plantas. Además, pesan poco (3) y pagan la búsqueda y las conexiones en valor absoluto, que bastan para matarlas.
4. **Los cazadores no llegan a comer**: nadie cazó nada en ninguna de estas ejecuciones.

El agua no es la causa: el mapa tiene de sobra y los animales no la beben.

## Diseño

600 criaturas por generación en un mundo de 60 × 60, 300 pasos. El motor no se ha tocado.

1. **Plantas** (432, especie fija): crecen por todo el mapa. Son la comida de las presas.
2. **Herbívoros** (144, especie fija): van a la planta más cercana, la comen y huyen del cazador que ven a 3 casillas. Nacen con 1,5 de masa.
3. **Cazadores** (24, los que evolucionan): nacen en el borde izquierdo con masa 6. En la generación 1 ya persiguen a la presa más cercana (peso 0,5) y atacan en casi todos los pasos, también llenos. Attack y BirthMass están bloqueados, para que sigan siendo animales grandes.
4. **Costes bajos**: basal 0,0015 (inicio: 0,01), mover 0,0035 (0,8), conexión 0,0002 (0,002) y casilla buscada 0,00001 (0,0001).
5. **Masa máxima 1,5 × la de nacer** (inicio: 5): el cazador se llena con unas 2 presas. Un cazador lleno que ataca deja viva a la presa, y eso es lo que mide la eficiencia.
6. **Selección**: `AliveFilter` + `HuntingEfficiencyRanking`, 50 % de supervivientes.

## Resultados

Semillas 1–8, 300 generaciones por ranking. La eficiencia es la de toda la manada: muertes ÷ ataques, incluidos los cazadores que murieron.

| Ranking | Eficiencia, gen. 1–10 | Eficiencia, gen. 251–300 | Presas cazadas, gen. 1–10 | Presas cazadas, gen. 251–300 |
|---|---|---|---|---|
| Hunting Efficiency | 18,3 % | **66,9 %** (55–77) | 73,8 | 72,9 (65–81) |
| Random (control) | 17,8 % | no medible: casi no atacan | 72,8 | 0,3 (0–1,1) |
| Prey Caught | 16,9 % | 28,8 % (23–33) | 81,0 | **121,6** (110–130) |

(Medias de las 8 semillas; entre paréntesis, la menor y la mayor. Hay 144 presas por generación.)

1. **Extinciones**: ninguna. Con Hunting Efficiency, 48 semillas de 300 generaciones (1–48) y nunca quedaron menos de 9 cazadores vivos de 24. Tampoco en los 16 controles.
2. **La eficiencia mejora** en las 8 semillas, y supera a Prey Caught en todas: es efecto de este ranking, no de cazar en general.
3. **Las presas cazadas no mejoran**: se quedan igual (suben en 4 semillas y bajan en 4). Los cazadores matan lo mismo con unas 4 veces menos ataques (de 16,9 a 4,6 por cazador). El ranking no premia cazar más a partir de 3 muertes.
4. **Con Random la caza desaparece**: sobreviven los que casi no se mueven, porque gastan poco. Su eficiencia final sale de un puñado de ataques y no significa nada.
5. **Cómo lo consiguen**: en 5 de 8 semillas la mayoría de los cazadores finales usa el sensor Mass (en ninguna con Prey Caught), lo que encaja con atacar según lo llenos que están. No se ha comprobado gen a gen. También gastan más moviéndose (3,8 → 6,1), lo que deja más hueco para comer.

La aptitud que muestra la app es la del mejor cazador y suele estar en el 100 %: no sirve para ver el progreso. Hay que usar el analizador.

## Lo que no funcionó

1. **Cazadores que solo andan al azar**: tras decenas de generaciones casi no cazaban, o se extinguían.
2. **Masa máxima 2 × la de nacer**: entre el 80 y el 100 % de los ataques mataban, así que apenas quedaba nada que seleccionar.
3. **Persecución inicial más débil (peso 0,15)**: la eficiencia empezaba en el 74 % solo porque cazaban tan poco que nunca se llenaban, caía al 50 % y volvía a subir. Las presas cazadas sí subían (25 → 65).
4. **25 % de supervivientes, basal 0,002 y mover 0,005**: 2 de 32 semillas se extinguieron una vez (generaciones 250 y 281). Con 4–8 cazadores vivos solo quedan 1 o 2 progenitores, y si salen demasiado hambrientos su camada muere entera.

## Ideas para seguir

1. Subir también las presas cazadas: haría falta un ranking que combine las dos cosas, o un mínimo de muertes mayor que 3. Las dos son cambios del motor.
