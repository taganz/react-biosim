# Evaluación de usabilidad: inspección experta

8 de diciembre de 2026. Commit `ba2d6a1`. Servidor de desarrollo en el navegador integrado, a 1440×900 y 800 px. En móvil la emulación no fue fiable (ver P16).

**Método:** recorrido cognitivo por seis tareas de alguien que llega por primera vez, las 10 heurísticas de Nielsen, comprobaciones de accesibilidad hechas con JavaScript (etiquetas, nombres accesibles, foco, tamaños de letra) y contraste con `docs/user/` y `docs/known-issues.md`. Ha evaluado una sola persona sin usuarios reales, así que las severidades son una estimación.

**Severidad:** 4 catastrófico · 3 grave · 2 moderado · 1 cosmético.

## Resumen

La app es potente y está muy bien documentada, pero **la ayuda está en el sitio equivocado**: dentro de la interfaz hay muchísimo texto en 12 px, y en cambio falta orientación en lo esencial (qué estoy viendo, qué significa la gráfica). Los mecanismos de estado (borrador frente a simulación en marcha, cambios sin aplicar) funcionan bien. Los mayores problemas son de primer contacto, de lenguaje interno que se cuela en la UI y de guardar/cargar.

### Lo que funciona bien
- **Aviso de cambios sin aplicar** (captura 04): fijo arriba, con «Update simulation / Restart / Discard changes» y una etiqueta «not applied» en cada sección cambiada. Resuelve la trampa del borrador.
- Jerarquía de color de los botones de la barra: Restart en rojo, Play/Pause en azul.
- Los botones de solo icono tienen `aria-label` y `title` descriptivos (Send to lab, Place on the world…).
- Las secciones son `<summary>` nativos: se abren con el teclado y el foco se ve (contorno naranja).
- Al hacer clic en una criatura aparece un anillo y el detalle en Population, con navegación por la especie, el padre y la vista en vivo de la red.
- Feedback al enviar una especie al Lab (el icono pasa a ✓), y Undo/Revert en el Lab.
- La barra de control y las pestañas se quedan fijas al hacer scroll.

## Problemas por severidad

| # | Sev. | Dónde | Problema | Heurística | Propuesta |
|---|---|---|---|---|---|
| P1 | 3 | Primera pantalla (01) | No se dice qué está pasando. La app abre en **Scenario** con secciones de ajustes. El mundo no tiene leyenda (la zona lila es el área de reproducción, pero nada lo indica). La explicación está en **About**, la última pestaña, y es breve y algo desfasada. | Ayuda y documentación; reconocer antes que recordar | Una línea fija sobre el mundo con el objetivo del escenario («Las criaturas que acaben en la zona azul sobreviven») y una leyenda de colores. Abrir una pestaña «Inicio» o un aviso la primera vez, con enlace a getting-started. |
| P2 | 3 | Simulation → Survival rate (02) | La gráfica no tiene ejes con marcas ni etiquetas. Las líneas roja y verde de los ejes no se explican. El rótulo es el nombre de la variable `maxFitnessValue: 95.7`. Además está plegada por defecto, aunque es lo primero que la doc manda mirar. | Visibilidad del estado; lenguaje del usuario | Ejes con generación y %, el rótulo «Última generación: 95.7 %», ejes en gris y la sección abierta por defecto. |
| P3 | 3 | Barra de control: **Restart** | Borra toda la evolución con un clic y sin preguntar, y está al lado de Play. Un clic fallado tras horas de ejecución lo pierde todo (la doc lo avisa, pero eso no lo previene). | Prevención de errores | Confirmar cuando la ejecución pase de N generaciones o de unos minutos, u ofrecer «Deshacer restart» unos segundos con una copia en memoria. |
| P4 | 3 | Scenario, Simulation, Lab (03, 06) | Demasiado texto dentro de la interfaz: 41 párrafos de ayuda en 12 px solo en Scenario. «Restart when» lleva ~12 líneas, y la intro del Lab ~6 líneas más otras 4 para «Generation 1». Cuesta encontrar los controles. | Diseño minimalista | Dejar la primera frase y mover el resto a un «?» o un «Más…» desplegable. La doc completa ya existe: enlazarla. |
| P5 | 3 | Export / Scenario (07) | Guardar y cargar están en pestañas distintas: se guarda en **Export** y se carga en **Scenario → Load scenario**. Hay dos sistemas paralelos (My scenarios en el navegador y el archivo .sim) con nombres que no coinciden: «Save setup» / «Setup only», «Save generation» / «Generation start». | Coherencia; reconocer antes que recordar | Una pestaña o sección **Archivo** con guardar y cargar juntos. Unificar los términos (Setup / Generación / Estado completo) en botones, casillas y textos. Valorar si la pestaña debe llamarse «Export». |
| P6 | 2 | Varios (05, 08) | Se ven identificadores internos: `rainTypeUniform`, `rainTypeSinSin`… en Rain type; «Type: RectangleObject» en el editor de mapa; «Copy as a JSON entry of POPULATION_DEFAULT_SPECIES»; especies que se llaman «#f4e5eb 9a1cc9cd88ee15a2»; genus «Unknown». | Lenguaje del usuario | Etiquetas legibles («Uniforme», «Centro», «Noreste», «Por zonas»), «Rectángulo (obstáculo)». Un nombre corto generado para cada especie (por ejemplo, adjetivo + número) y el hash solo en el detalle. |
| P7 | 2 | Scenario, Population | «Neuronal network(s)». En inglés el término es *neural network*. La doc también usa «Neuronal». | Coherencia y estándares | Renombrar en la UI y en `docs/user/population-and-brains.md`. |
| P8 | 2 | Scenario (10) | El aviso fijo tapa lo que hay justo debajo: al desplegar o enfocar «World», el encabezado queda medio oculto (foco oculto, WCAG 2.4.11). | Visibilidad; accesibilidad | `scroll-margin-top` en las secciones igual a la altura del aviso, o un aviso más compacto (una línea) cuando no hay cambios. |
| P9 | 2 | Editor de mapa (05) | X, Y, Width y Height son fracciones del mundo (0.2), pero la UI no lo dice. Salen con coma decimal («0,2») mientras el resto de la app usa punto. El editor pinta el fondo blanco y el mundo gris, así que parecen mapas distintos. «To front / To back» no caben y se parten en dos líneas. | Lenguaje; coherencia | Mostrar las celdas (20 × 20) o un sufijo «× tamaño». Formato numérico único. Usar los mismos colores que el mundo. Iconos con tooltip para el orden de capas. |
| P10 | 2 | Population (08) | La lista de especies son cuadros de color con un número y sin leyenda: hay que leer el texto para saber que el número es la población. «Species stats» y «Creature» repiten los mismos campos (masa, metabolismo, cerebro…). Health 100/100 es siempre igual (nada baja la salud, bug conocido), así que es ruido. | Diseño minimalista | Un encabezado «Especies (criaturas)» sobre los cuadros. Plegar por defecto una de las dos fichas. Ocultar Health mientras no haya nada que la cambie. |
| P11 | 2 | Lab (06) | Con el Lab vacío no hay ninguna acción directa: el texto explica cómo traer especies desde otras pestañas. El selector de archivo es el nativo y sale en el idioma del navegador («Seleccionar archivo / Ningún archivo seleccionado»), mientras que en Scenario hay un botón propio. El botón de color de cada especie no tiene nombre accesible. | Coherencia; accesibilidad | Un estado vacío con botones («Añadir la especie seleccionada en Population», «Importar .sim») y el mismo botón de archivo que en Scenario. `aria-label` en la muestra de color. |
| P12 | 2 | Global | No hay atajos de teclado: Espacio para pausar, → para un paso, R para reiniciar (con confirmación). Es la acción más repetida. | Flexibilidad y eficiencia | Añadirlos y listarlos en About o en un «?». |
| P13 | 1 | Pestañas a ~800 px (09) | Las pestañas desbordan con una barra de scroll horizontal y «About» queda cortada. | Visibilidad | Reducir el padding, pasar «About» a un icono o usar un menú «Más». |
| P14 | 1 | Scenario | «Discard changes» descarta sin preguntar y sin poder deshacer. Riesgo bajo, pero puede perder muchas ediciones del mapa. | Control y libertad | Deshacer durante unos segundos («Cambios descartados · Deshacer»). |
| P15 | 1 | Mundo | El `<canvas>` del mundo no tiene nombre accesible ni texto alternativo. | Accesibilidad | `aria-label` con escenario, generación y supervivientes. |
| P16 | ? | Móvil | No he podido verificarlo bien: la emulación a 375 px del panel dio un ancho real de 624 px y el anillo de selección apareció fuera del mundo. Puede ser un artefacto de la emulación. | — | Probar en un móvil real antes de dar nada por bueno o por malo. |

## Contraste con la documentación

- `docs/known-issues.md` dice «User interface: None known». Habría que pasar ahí P3, P8 y P16 (si se confirma), o enlazar este informe.
- La doc explica `maxFitnessValue` (settings-and-stats.md:79) en vez de que la UI use un nombre legible: es el caso típico de una doc que suple una carencia de la interfaz (P2).
- La doc avisa de que Restart no pregunta (getting-started.md:41): igual que arriba (P3).
- La doc da las unidades del editor de mapa (map-editor.md:24), pero la UI no (P9).
- El texto de About repite los pasos de getting-started de forma más pobre («inspired in», el repositorio del autor). Mejor sustituirlo por un enlace a la doc.
- La doc usa «Neuronal network», igual que la UI (P7).

## Arreglos rápidos (alto impacto, poco esfuerzo)

1. Leyenda y objetivo sobre el mundo (P1).
2. Ejes y rótulo legible en la gráfica, y abrirla por defecto (P2).
3. Confirmar Restart en ejecuciones largas (P3).
4. Etiquetas legibles para Rain type y los tipos de objeto, y «Neural network» (P6, P7).
5. `scroll-margin-top` bajo el aviso fijo (P8).

## Siguiente paso recomendado

Probarlo con 3–5 personas usando las mismas seis tareas (cargar un escenario y entenderlo; cambiar un parámetro y aplicarlo; dibujar un obstáculo; llevar una especie al Lab y usarla en la generación 1; guardar y volver a cargar; responder «¿está evolucionando?»), más el cuestionario SUS. Así se confirman o descartan estas severidades.

## Capturas

`images/`: 01 primera pantalla · 02 gráfica · 03 texto de Run · 04 aviso de cambios · 05 editor de mapa · 06 Lab vacío · 07 Export · 08 Population · 09 pestañas a 800 px · 10 el aviso tapa el foco.
