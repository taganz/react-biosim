# Parámetros de Lotka-Volterra en el escenario estable (aula6)

Análisis del 16 de diciembre de 2026. Escenario: [`public/demo-scenarios/sim aula6 estable.sim`](../public/demo-scenarios/sim%20aula6%20estable.sim) (plantas, herbívoros y carnívoros sin mutaciones, mundo de 100×100). Script: [lotka-volterra-fit.py](lotka-volterra-fit.py). Figura: [lotka-volterra.svg](lotka-volterra.svg).

## Modelo

Cadena trófica de Lotka-Volterra, con crecimiento logístico de las plantas. La unidad de tiempo es la generación (100 pasos).

- dP/dt = r·P·(1 − P/K) − a₁·P·H
- dH/dt = e₁·a₁·P·H − a₂·H·C − m₁·H
- dC/dt = e₂·a₂·H·C − m₂·C

## Datos

3 semillas (1, 2 y 3), 200 generaciones, con registro cada 10 pasos. Se descartan las 5 primeras generaciones, que son el arranque: quedan 585 generaciones.

```bash
npm run sim -- --base "public/demo-scenarios/sim aula6 estable.sim" --generations 200 --max-restarts 0 \
  --seed 1 --log --set constants.LOG_EVERY_N_STEPS=10 --set constants.LOG_LOCALE_STRING='"en-US"' --name lv-s1
python experiments/lotka-volterra-fit.py results/lv-s1 results/lv-s2 results/lv-s3
```

Los contadores de `log-species.csv` (`born`, `died`, `pctDeathAttacked`) se acumulan dentro de cada generación, así que la fila del paso 100 tiene la generación entera. Las poblaciones son la media de las 10 filas de la generación.

## Método A: medidos en los nacimientos y las muertes

| Parámetro | Valor | Cálculo | Lectura |
|---|---|---|---|
| r | 1,01 /gen | regresión del crecimiento neto de las plantas sin herbivoría frente a P | cada planta deja ≈ 1 planta neta por generación cuando hay sitio |
| K | ≈ 13.900 | ídem | extrapolación: el mundo solo tiene unas 9.100 casillas libres, así que no es un valor físico |
| a₁ | 0,0032 | plantas muertas por ataque / Σ(P·H) | |
| e₁ | 0,043 | herbívoros nacidos / plantas muertas | ≈ 23 plantas por cría de herbívoro |
| m₁ | 0,013 /gen | herbívoros muertos sin ser cazados / Σ H | casi ningún herbívoro muere de viejo: los cazan antes |
| a₂ | 0,0069 | herbívoros cazados / Σ(H·C) | |
| e₂ | 0,096 | carnívoros nacidos / herbívoros cazados | ≈ 10 herbívoros por cría de carnívoro |
| m₂ | 0,098 /gen | carnívoros muertos / Σ C | vida media ≈ 10 generaciones = edad máxima de 1000 pasos: todos mueren de viejos |

## Método B: regresión de ln(Nₜ₊₁/Nₜ)

| Ecuación | Constante | Coeficientes | R² | Comparación con A |
|---|---|---|---|---|
| Plantas | +0,67 | P −0,000073; H −0,00093 | 0,53 | |
| Herbívoros | −0,22 | P +0,000133; C −0,0054 | 0,54 | e₁·a₁ = 0,000137 (casi igual); a₂ = 0,0069 |
| Carnívoros | −0,058 | H +0,00036 | 0,31 | e₂·a₂ = 0,00066; m₂ = 0,098 |

La regresión da los mismos órdenes de magnitud, pero es menos fiable: las poblaciones están correlacionadas y los cambios llegan con retraso.

## Comprobaciones

**Equilibrio.** En Lotka-Volterra la media de un ciclo es el equilibrio. El del modelo se parece mucho a las medias de la simulación:

| | Modelo | Simulación |
|---|---|---|
| Plantas | 7.409 | 6.805 |
| Herbívoros | 147 | 175 |
| Carnívoros | 145 | 130 |

**Respuesta funcional.** Lotka-Volterra supone que cada carnívoro caza en proporción al número de herbívoros (una recta). No encaja (R² 0,19). Una curva de **Holling tipo II**, que se satura, encaja mucho mejor (R² 0,65), con un tiempo de manipulación de ≈ 0,3 generaciones (30 pasos): un carnívoro lleno no come hasta que gasta masa reproduciéndose.

**Ciclos.** El modelo ajustado tiene ciclos amortiguados: autovalores −0,22 ± 0,70i, con un periodo de 9 generaciones, y converge al equilibrio en unas 30 generaciones (línea discontinua de la figura). La simulación, en cambio, sigue oscilando con un periodo de 15–16 generaciones.

## Conclusiones

1. Los parámetros se pueden medir directamente y dan un equilibrio que coincide con las medias de la simulación, con un error del 10–15 %.
2. Hay tres cosas que el modelo no reproduce, y cada una es una lección:
   - **saturación** (Holling tipo II) en lugar de la depredación lineal;
   - **retraso**: una cría necesita acumular masa, lo que alarga el periodo de 9 a 15–16 generaciones;
   - **ciclos que no se amortiguan**: el modelo determinista converge al equilibrio, pero la simulación tiene azar y retrasos que mantienen las oscilaciones.
3. Los carnívoros mueren solo de viejos (m₂ = 1/10 de la edad máxima) y los herbívoros casi solo cazados. La edad máxima, por tanto, fija directamente la mortalidad del depredador.
