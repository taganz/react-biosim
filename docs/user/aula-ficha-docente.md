# Ecosistema virtual: ficha para el docente

Página: `/aula/ecosistema` del simulador. Descripción técnica: [classroom-page.md](classroom-page.md). Versión en inglés de la página: `/en/aula/ecosistema`; de esta ficha: [aula-teacher-sheet.md](aula-teacher-sheet.md).

> **Borrador.** El escenario aún no está ajustado: con los valores actuales los herbívoros agotan las plantas y la cadena dura poco. Comprueba las respuestas esperadas cuando el escenario esté ajustado.

## El escenario

La página carga el archivo `public/aula/escenario.sim`, un `.sim` normal del simulador. Para cambiar cuántos seres vivos hay, sus costes, el mapa o la lluvia, ábrelo en el simulador (*Files → Load*), ajústalo, guárdalo (*Files → Save*) y sustituye el archivo. Al final de la página, el apartado *Para el profesorado* muestra qué escenario se está usando y sus especies, y permite probar otro archivo sin publicarlo. Detalles en [classroom-page.md](classroom-page.md#the-scenario).

## Encaje curricular

- **Materia:** Biología y Geología, ESO (LOMLOE). Saberes básicos del bloque *Ecología y sostenibilidad*.
- **Contenidos:** componentes bióticos y abióticos de un ecosistema; relaciones tróficas (productores, consumidores primarios y secundarios); relaciones entre especies (depredación); dinámica de poblaciones; importancia de los depredadores para el equilibrio del ecosistema.
- **Competencias:** formular hipótesis y comprobarlas (predecir, observar, comparar), interpretar gráficas, razonar sobre causas y efectos en sistemas complejos.
- **Duración:** una sesión de 50 minutos, en parejas, con un ordenador o una tableta por pareja.

## Cómo funciona el modelo

- Cada cuadrado es un ser vivo. Las **plantas** (verde) crecen con el agua de la lluvia y se reproducen. Los **herbívoros** (azul) se mueven al azar y se comen las plantas que tienen al lado. Los **carnívoros** (rojo) persiguen al herbívoro más cercano y se lo comen.
- Ningún ser vivo cambia: no hay mutaciones ni evolución. Lo único que cambia es cuántos hay de cada uno.
- Los seres vivos pierden masa al vivir y al moverse. Si no comen, mueren; si comen bastante, tienen crías. También mueren de viejos.
- Un *día* es un paso de la simulación. Cada prueba es distinta, porque la posición y los movimientos son al azar.

## Actividades y qué buscar

| Actividad | Qué hace el alumno | Qué debería observar | Concepto |
|---|---|---|---|
| 1. Un ecosistema en equilibrio | Opciones por defecto | Hay más plantas que herbívoros, y más herbívoros que carnívoros | Pirámide trófica: en cada nivel se pierde energía, así que cada nivel sostiene menos individuos que el anterior |
| 2. ¿Qué pasa si quitamos los carnívoros? | Carnívoros: Ninguno | Los herbívoros aumentan y las plantas disminuyen; a veces los herbívoros agotan las plantas y luego mueren ellos | Cascada trófica (como los lobos de Yellowstone): el depredador controla a la presa y, de forma indirecta, protege a las plantas |
| 3. Depredadores y presas | Con carnívoros, mirando las gráficas | Los carnívoros aumentan poco después que los herbívoros; cuando hay muchos carnívoros, los herbívoros bajan, y después bajan los carnívoros | Ciclos depredador-presa (Lotka-Volterra), con un desfase entre las dos poblaciones |
| 4. La lluvia | Lluvia: Poca y Mucha | Con más lluvia hay más plantas y, por tanto, más herbívoros y carnívoros | Factor abiótico limitante: afecta a toda la cadena a través de los productores |

## Preguntas para la puesta en común

- ¿Por qué los carnívoros dependen de la lluvia, si no hacen la fotosíntesis?
- Si los carnívoros se extinguen, ¿qué les pasa a las plantas? ¿Es bueno para las plantas que no haya carnívoros?
- ¿Por qué no hay más carnívoros que herbívoros?
- ¿Qué diferencias hay entre este modelo y un ecosistema real? (Por ejemplo: solo tres especies, sin estaciones ni descomponedores, sin migraciones.)

## Consejos

- Pide que escriban la predicción **antes** de pulsar *Empezar*.
- Si una prueba sale distinta de lo esperado, que la repitan: el azar forma parte del modelo, y comparar varias repeticiones es parte del método científico.
- La velocidad *Rápida* sirve para ver muchos días en poco tiempo; la *Lenta*, para ver cómo cazan los carnívoros.
