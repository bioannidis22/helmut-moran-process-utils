import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWellMixed, createGraph, step, run } from '../src/index.js';

// Deterministic RNG that cycles through a fixed sequence.
function makeRng(sequence) {
  let i = 0;
  return () => {
    const v = sequence[i % sequence.length];
    i++;
    return v;
  };
}

test('createWellMixed initialises all fitnesses to 1', () => {
  const pop = createWellMixed(4);
  assert.equal(pop.size, 4);
  assert.deepEqual(Array.from(pop.fitnesses), [1, 1, 1, 1]);
});

test('createWellMixed accepts custom fitnesses', () => {
  const pop = createWellMixed(3, [2, 1, 0.5]);
  assert.deepEqual(Array.from(pop.fitnesses), [2, 1, 0.5]);
});

test('createWellMixed rejects invalid size', () => {
  assert.throws(() => createWellMixed(0), RangeError);
  assert.throws(() => createWellMixed(-1), RangeError);
  assert.throws(() => createWellMixed(2.5), RangeError);
});

test('createWellMixed rejects mismatched fitnesses', () => {
  assert.throws(() => createWellMixed(2, [1]), RangeError);
});

test('createWellMixed rejects negative fitness', () => {
  assert.throws(() => createWellMixed(2, [1, -1]), RangeError);
});

test('createGraph validates symmetry', () => {
  assert.throws(() => createGraph(2, [[1], []]), RangeError);
});

test('createGraph rejects self-loops', () => {
  assert.throws(() => createGraph(2, [[0], [0]]), RangeError);
});

test('createGraph accepts a valid graph', () => {
  const pop = createGraph(2, [[1], [0]]);
  assert.equal(pop.size, 2);
  assert.deepEqual(pop.adjacency, [[1], [0]]);
});

test('step with mutationRate 0 and deterministic rng', () => {
  const pop = createWellMixed(2);
  // rng sequence: first for parent selection (0.1 -> index 0), second for mutation (0.5 -> no mutation),
  // third for replacement (0.9 -> index 1).
  const rng = makeRng([0.1, 0.5, 0.9]);
  const { types } = step(pop, { rng, types: new Uint8Array([0, 1]) });
  // Parent is index 0 (type 0). Offspring type 0 replaces index 1. Result: [0, 0].
  assert.deepEqual(Array.from(types), [0, 0]);
});

test('step applies mutation when rng below mutationRate', () => {
  const pop = createWellMixed(1);
  // rng: parent (0.0 -> index 0), mutation (0.1 < 0.5 -> mutate), replacement (0.0 -> index 0)
  const rng = makeRng([0.0, 0.1, 0.0]);
  const { types } = step(pop, { rng, mutationRate: 0.5, types: new Uint8Array([0]) });
  assert.deepEqual(Array.from(types), [1]);
});

test('step throws on invalid mutationRate', () => {
  const pop = createWellMixed(1);
  assert.throws(() => step(pop, { mutationRate: -0.1 }), RangeError);
  assert.throws(() => step(pop, { mutationRate: 1.1 }), RangeError);
});

test('step throws on invalid types', () => {
  const pop = createWellMixed(2);
  assert.throws(() => step(pop, { types: new Uint8Array([0, 2]) }), RangeError);
});

test('step throws when total fitness is zero', () => {
  const pop = createWellMixed(2, [0, 0]);
  assert.throws(() => step(pop), Error);
});

test('run with zero steps returns initial types', () => {
  const pop = createWellMixed(3);
  const init = new Uint8Array([1, 0, 1]);
  const result = run(pop, 0, { types: init });
  assert.deepEqual(Array.from(result.types), [1, 0, 1]);
});

test('run with steps advances the process deterministically', () => {
  const pop = createWellMixed(2);
  // Two steps. RNG sequence for step 1: [0.1, 0.5, 0.9] -> parent 0, no mutation, replace 1.
  // RNG sequence for step 2: [0.9, 0.5, 0.1] -> parent 1, no mutation, replace 0.
  const rng = makeRng([0.1, 0.5, 0.9, 0.9, 0.5, 0.1]);
  const { types } = run(pop, 2, { rng, types: new Uint8Array([0, 1]) });
  // After step 1: [0, 0]. After step 2: parent 1 (type 0), replace 0 -> [0, 0].
  assert.deepEqual(Array.from(types), [0, 0]);
});

test('run throws on negative steps', () => {
  const pop = createWellMixed(1);
  assert.throws(() => run(pop, -1), RangeError);
});
