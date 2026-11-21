const DEFAULT_RNG = () => Math.random();

/**
 * Creates a well-mixed population state.
 * @param {number} size - Number of individuals. Must be a positive integer.
 * @param {Float64Array} [fitnesses] - Optional array of length `size` with fitness values.
 *   If omitted, all fitnesses are 1.
 * @returns {{size: number, fitnesses: Float64Array}}
 */
export function createWellMixed(size, fitnesses) {
  if (!Number.isInteger(size) || size <= 0) {
    throw new RangeError('population size must be a positive integer');
  }
  if (fitnesses !== undefined) {
    if (fitnesses.length !== size) {
      throw new RangeError('fitnesses length must match population size');
    }
    for (let i = 0; i < size; i++) {
      if (typeof fitnesses[i] !== 'number' || !Number.isFinite(fitnesses[i]) || fitnesses[i] < 0) {
        throw new RangeError('fitnesses must be finite non-negative numbers');
      }
    }
    return { size, fitnesses: Float64Array.from(fitnesses) };
  }
  return { size, fitnesses: new Float64Array(size).fill(1) };
}

/**
 * Creates a graph-structured population.
 * @param {number} size - Number of vertices. Must be a positive integer.
 * @param {number[][]} adjacency - Adjacency list where adjacency[i] is an array of neighbours of vertex i.
 *   Must be symmetric and contain no self-loops.
 * @param {Float64Array} [fitnesses] - Optional array of length `size`.
 * @returns {{size: number, adjacency: number[][], fitnesses: Float64Array}}
 */
export function createGraph(size, adjacency, fitnesses) {
  if (!Number.isInteger(size) || size <= 0) {
    throw new RangeError('population size must be a positive integer');
  }
  if (!Array.isArray(adjacency) || adjacency.length !== size) {
    throw new RangeError('adjacency must be an array of length size');
  }
  for (let i = 0; i < size; i++) {
    if (!Array.isArray(adjacency[i])) {
      throw new TypeError('each adjacency entry must be an array');
    }
    for (const j of adjacency[i]) {
      if (!Number.isInteger(j) || j < 0 || j >= size) {
        throw new RangeError('adjacency indices must be integers in [0, size)');
      }
      if (j === i) {
        throw new RangeError('self-loops are not allowed');
      }
      if (!adjacency[j].includes(i)) {
        throw new RangeError('adjacency must be symmetric');
      }
    }
  }
  if (fitnesses !== undefined) {
    if (fitnesses.length !== size) {
      throw new RangeError('fitnesses length must match population size');
    }
    for (let i = 0; i < size; i++) {
      if (typeof fitnesses[i] !== 'number' || !Number.isFinite(fitnesses[i]) || fitnesses[i] < 0) {
        throw new RangeError('fitnesses must be finite non-negative numbers');
      }
    }
    return { size, adjacency: adjacency.map(a => a.slice()), fitnesses: Float64Array.from(fitnesses) };
  }
  return { size, adjacency: adjacency.map(a => a.slice()), fitnesses: new Float64Array(size).fill(1) };
}

/**
 * Runs a single step of the Moran process.
 * @param {object} state - Population state from createWellMixed or createGraph.
 * @param {object} [options]
 * @param {number} [options.mutationRate=0] - Probability that the offspring mutates to the opposite type.
 * @param {function} [options.rng=Math.random] - Random number generator returning [0, 1).
 * @param {Uint8Array} [options.types] - Optional current types (0 or 1). If omitted, all zeros.
 * @returns {{types: Uint8Array, fitnesses: Float64Array}} New state after one step.
 */
export function step(state, options = {}) {
  const { mutationRate = 0, rng = DEFAULT_RNG, types } = options;
  if (typeof mutationRate !== 'number' || mutationRate < 0 || mutationRate > 1) {
    throw new RangeError('mutationRate must be in [0, 1]');
  }
  if (typeof rng !== 'function') {
    throw new TypeError('rng must be a function');
  }
  const size = state.size;
  let currentTypes;
  if (types === undefined) {
    currentTypes = new Uint8Array(size); // all zeros
  } else {
    if (types.length !== size) {
      throw new RangeError('types length must match population size');
    }
    currentTypes = Uint8Array.from(types);
    for (let i = 0; i < size; i++) {
      if (currentTypes[i] !== 0 && currentTypes[i] !== 1) {
        throw new RangeError('types must be 0 or 1');
      }
    }
  }
  const fitnesses = state.fitnesses;

  // Compute total fitness
  let totalFitness = 0;
  for (let i = 0; i < size; i++) {
    totalFitness += fitnesses[i];
  }
  if (totalFitness <= 0) {
    throw new Error('total fitness must be positive');
  }

  // Choose parent by fitness-proportional selection
  let r = rng() * totalFitness;
  let parent = -1;
  for (let i = 0; i < size; i++) {
    r -= fitnesses[i];
    if (r < 0) {
      parent = i;
      break;
    }
  }
  if (parent === -1) {
    // Fallback for floating-point edge cases: pick the last individual with positive fitness.
    for (let i = size - 1; i >= 0; i--) {
      if (fitnesses[i] > 0) {
        parent = i;
        break;
      }
    }
    if (parent === -1) {
      throw new Error('no individual with positive fitness');
    }
  }

  // Offspring type, possibly mutated
  let offspringType = currentTypes[parent];
  if (rng() < mutationRate) {
    offspringType = offspringType === 0 ? 1 : 0;
  }

  // Choose replacement site (uniformly among all sites)
  const replacement = Math.floor(rng() * size);

  const newTypes = Uint8Array.from(currentTypes);
  newTypes[replacement] = offspringType;

  return { types: newTypes, fitnesses: Float64Array.from(fitnesses) };
}

/**
 * Runs the Moran process for a given number of steps.
 * @param {object} state - Population state.
 * @param {number} steps - Number of steps to run. Must be a non-negative integer.
 * @param {object} [options] - Same options as `step`.
 * @returns {{types: Uint8Array, fitnesses: Float64Array}} Final state.
 */
export function run(state, steps, options = {}) {
  if (!Number.isInteger(steps) || steps < 0) {
    throw new RangeError('steps must be a non-negative integer');
  }
  let current = {
    types: options.types !== undefined ? Uint8Array.from(options.types) : new Uint8Array(state.size),
    fitnesses: Float64Array.from(state.fitnesses),
  };
  for (let i = 0; i < steps; i++) {
    current = step(state, { ...options, types: current.types });
  }
  return current;
}
