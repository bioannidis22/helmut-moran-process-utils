# helmut-moran-process-utils

Simulates finite-population Moran dynamics with selection and mutation on a well-mixed or graph-structured population.

```js
import { createWellMixed, step, run } from 'helmut-moran-process-utils';

// A well-mixed population of 4 individuals with equal fitness.
const pop = createWellMixed(4);

// Types: 0 and 1. Start with one mutant of type 1.
const initial = new Uint8Array([0, 0, 0, 1]);

// Run 10 steps with a mutation rate of 0.01.
const final = run(pop, 10, { mutationRate: 0.01, types: initial });

console.log(final.types); // Uint8Array of 0s and 1s
```

## Why this exists

Moran processes are a standard model in evolutionary dynamics, but most implementations assume a well-mixed population and ignore mutation. This library provides a minimal, dependency-free core that handles both well-mixed and graph-structured populations, with selection and mutation, while staying small enough to audit in one sitting. The trade-off is that it deliberately does not model more complex update rules (e.g., Fermi, imitation) or multi-type populations; it focuses on a single biallelic locus with constant fitness.

## Edge cases

The library assumes that the total fitness of the population is positive. If all fitnesses are zero, `step` throws an `Error`. Additionally, the graph constructor validates that the adjacency list is symmetric and free of self-loops; passing an invalid graph throws a `RangeError`.

## API

- `createWellMixed(size, [fitnesses])` — returns a state object with `size` and `fitnesses`.
- `createGraph(size, adjacency, [fitnesses])` — returns a state object with `size`, `adjacency`, and `fitnesses`.
- `step(state, [options])` — performs one Moran step. Options: `mutationRate` (default 0), `rng` (default `Math.random`), `types` (default all zeros). Returns `{ types, fitnesses }`.
- `run(state, steps, [options])` — runs `steps` Moran steps. Options as for `step`. Returns `{ types, fitnesses }`.

## Design notes

The window stores values eagerly rather than keeping running aggregates. Running
sums drift with floating point over long streams, and recomputing from a small
buffer is cheap enough that the drift is not worth the speed.

## Performance

The window keeps a bounded buffer, so `push` is constant time and memory does not
grow with the length of the stream. `peak` and `trough` are linear in the window
size, which is the trade that keeps `push` cheap.

