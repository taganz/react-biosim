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

## Resultados

La primera versión (25 % de supervivientes, basal 0,002, mover 0,005) se extinguió una vez en 2 de 32 semillas (300 generaciones): con 4–8 cazadores vivos solo quedaban 1 o 2 progenitores. La actual usa 50 %, 0,0015 y 0,0035. Validación en curso.
