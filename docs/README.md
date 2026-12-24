# react-biosim documentation

## User guide

How to use the app.

1. [Getting started](user/getting-started.md): the screen, loading a scenario, speed controls, the language (English, Spanish or Catalan)
2. [Population and brains](user/population-and-brains.md): species, selecting creatures, reading neural networks
3. [Scenario, simulation and tools](user/settings-and-stats.md): changing the rules, applying changes, run options, reading the fitness chart, the log
4. [Map editor](user/map-editor.md): obstacles and areas
5. [Files](user/files.md): load demo scenarios and `.sim` files, save, PNG and GIF export
6. [Scenarios](user/scenarios.md): what each included scenario shows
7. [Headless runner](user/headless-runner.md): run simulations from the command line or from Claude, without the browser
8. [Headless launcher](user/headless-launcher.md): `/headless`, the headless runner in the browser, with several seeds at once
9. [Log analysis](user/log-analysis.md): the report, species tree, species comparison and energy lab of a log
10. [Lab](user/lab.md): keep species while the page is open, edit their brains with any sensor or action, send them to the species of generation 1, and place creatures on the world with a click
11. [Classroom page](user/classroom-page.md): `/aula`, the home with a card for each classroom experiment, in Spanish, English (`/en/aula`) and Catalan (`/ca/aula`); and `/aula/ecosistema`, a food chain for secondary-school students to run on their own, with a teacher sheet in [Spanish](user/aula-ficha-docente.md) and [English](user/aula-teacher-sheet.md)
12. [Classroom pages about evolution](user/classroom-evolution-pages.md): `/aula/seleccion` (natural selection) and `/aula/laberinto` (a maze), also in English under `/en/aula/` and in Catalan under `/ca/aula/`, with teacher sheets in Spanish and English
13. [Classroom page about population growth](user/classroom-growth-page.md): `/aula/poblaciones`, J and S curves and the carrying capacity, also in English at `/en/aula/poblaciones` and in Catalan at `/ca/aula/poblaciones`, with a teacher sheet in [Spanish](user/aula-poblaciones-ficha-docente.md) and [English](user/aula-poblaciones-teacher-sheet.md)
14. [Classroom page about deserts and oases](user/classroom-oasis-page.md): `/aula/oasis`, water as a limiting factor, habitat size and fragmentation, and a drought, also in English at `/en/aula/oasis` and in Catalan at `/ca/aula/oasis`, with a teacher sheet in [Spanish](user/aula-oasis-ficha-docente.md) and [English](user/aula-oasis-teacher-sheet.md)
15. [Classroom page about genetic drift](user/classroom-drift-page.md): `/aula/deriva`, chance against selection with four colours, also in English at `/en/aula/deriva` and in Catalan at `/ca/aula/deriva`, with a teacher sheet in [Spanish](user/aula-deriva-ficha-docente.md) and [English](user/aula-deriva-teacher-sheet.md)
16. [Classroom page about genes and behaviour](user/classroom-genes-page.md): `/aula/genes`, the student writes three genes as rules, sees the brain and tries copies in a challenge, also in English at `/en/aula/genes` and in Catalan at `/ca/aula/genes`, with a teacher sheet in [Spanish](user/aula-genes-ficha-docente.md) and [English](user/aula-genes-teacher-sheet.md)
17. [Classroom page about speciation](user/classroom-speciation-page.md): `/aula/especies`, one species split by a mountain into two populations that stop sharing genes, also in English at `/en/aula/especies` and in Catalan at `/ca/aula/especies`, with a teacher sheet in [Spanish](user/aula-especies-ficha-docente.md) and [English](user/aula-especies-teacher-sheet.md)
18. [Classroom page about competition](user/classroom-competition-page.md): `/aula/competencia`, two species and one food or two: competitive exclusion and niches, also in English at `/en/aula/competencia` and in Catalan at `/ca/aula/competencia`, with a teacher sheet in [Spanish](user/aula-competencia-ficha-docente.md) and [English](user/aula-competencia-teacher-sheet.md)
19. [Simulation gallery](user/gallery.md): `/galeria`, tested simulations with their goal, initial conditions and development, to watch and open in the simulator, in English, Spanish and Catalan

## Simulation model

How the simulation works: the rules the engine follows. Start with the [overview](model/README.md).

1. [World](model/world.md): grid, obstacles and areas, water and rain
2. [Creatures](model/creatures.md): one step of a creature, movement, mass and metabolism, genus, death
3. [Brain and genome](model/brain.md): from genes to network, how it computes, mutation
4. [Generations](model/generations.md): the loop, selection, repopulation, extinction

## Reference

Exact lists of everything you can configure, taken from the code.

- [Parameters](reference/parameters.md): every setting, its allowed values and its startup value
- [Sensors, actions and genes](reference/sensors-and-actions.md): the brain's inputs and outputs, genera and gene encoding
- [Population strategies and selection methods](reference/population-and-selection.md): how each generation is created and how survivors are chosen
- [The log files](reference/log-file.md): species ids and the columns of the CSV files of the log

## Developer guide

How the code is organised and how to change it. Start with the [developer guide](development/README.md) (setup and project layout).

1. [Architecture](development/architecture.md): engine and UI, Jotai store, events, applying settings
2. [Save format](development/serialization.md): the `.sim` file and loading
3. [Extending](development/extending.md): new sensors, actions, strategies, selection methods, map objects, scenarios
4. [Testing](development/testing.md): running and writing tests
5. [Performance](development/performance.md): where the time goes, how to measure it, options to speed it up

## Other

- [Known issues and to-do](known-issues.md): bugs found while writing these docs, and planned work
- [Changelog](changelog.md): the versions of the app, what changes for brains and species in each, and when to raise the version
