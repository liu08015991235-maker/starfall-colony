// Screenshot staging behind ?shot=title|colony|build|winter&seed=N.
// Each scene is the real simulation run forward from a seeded colony,
// with a director placing buildings the way a player would, so the frame
// is honest gameplay and the same seed always lands on the same frame.
// The screenshot script only has to open the URL and press the shutter.

import { TILE_ROCK, TILE_TREE } from './terrain.js';
import { canAfford } from './buildings.js';

const STEP = 1 / 30;

// The director's build order: food first, then bunks, then the production
// chain — timber camp, quarry, well, workshop — with farms and huts
// interleaved as the colony grows.
const BUILD_QUEUE = [
  'farm', 'hut', 'farm', 'farm', 'lumber', 'quarry', 'hut',
  'well', 'farm', 'workshop', 'hut', 'farm',
];

// The long winter run builds fewer huts on purpose: bunks cap the
// population below the winning 12, so the colony is still playing —
// and visibly settled — when the snow comes.
const WINTER_QUEUE = [
  'farm', 'hut', 'farm', 'lumber', 'quarry', 'well',
  'farm', 'workshop', 'hut', 'farm', 'farm',
];

/** A tile where this building belongs, searched outward from the pod. */
function findSpot(colony, type) {
  const { terrain } = colony;
  const centre = { x: 16, y: 8 };
  if (type === 'quarry') {
    let best = null;
    let bestDist = Infinity;
    for (let y = 0; y < terrain.rows; y += 1) {
      for (let x = 0; x < terrain.cols; x += 1) {
        if (!colony.canPlaceAt('quarry', x, y)) continue;
        const d = Math.abs(x - centre.x) + Math.abs(y - centre.y);
        if (d < bestDist) { bestDist = d; best = { x, y }; }
      }
    }
    return best;
  }
  for (let radius = 2; radius <= 9; radius += 1) {
    for (let y = centre.y - radius; y <= centre.y + radius; y += 1) {
      for (let x = centre.x - radius; x <= centre.x + radius; x += 1) {
        if (Math.max(Math.abs(x - centre.x), Math.abs(y - centre.y)) !== radius) continue;
        if (!colony.canPlaceAt(type, x, y)) continue;
        // A lumber camp belongs in the trees it speeds up.
        if (type === 'lumber' && terrain.countNear(x, y, 3, TILE_TREE) < 2) continue;
        return { x, y };
      }
    }
  }
  return null;
}

/** Place the next queued building the colony can afford, if any. */
function direct(colony, queue, growHousing = true) {
  // Food safety first: a hungry colony gets another farm before anything.
  const farms = colony.buildings.filter((b) => b.type === 'farm').length;
  if (colony.resources.food < 9 && farms < 5 && canAfford('farm', colony.resources)) {
    const spot = findSpot(colony, 'farm');
    if (spot) { colony.tryPlace('farm', spot.x, spot.y); return; }
  }
  // Housing next: a full colony with a spare bunk's worth of wood grows.
  if (growHousing && colony.population >= colony.capacity() && canAfford('hut', colony.resources)) {
    const spot = findSpot(colony, 'hut');
    if (spot) {
      colony.tryPlace('hut', spot.x, spot.y);
      const queued = queue.indexOf('hut');
      if (queued !== -1) queue.splice(queued, 1);
      return;
    }
  }
  // Otherwise the queue is strict: save up for the head of the line, so
  // the expensive links in the chain (quarry, workshop) actually happen.
  if (queue.length === 0) return;
  const type = queue[0];
  if (!canAfford(type, colony.resources)) return;
  const spot = findSpot(colony, type);
  if (!spot) { queue.shift(); return; }
  colony.tryPlace(type, spot.x, spot.y);
  queue.shift();
}

/**
 * Run the colony forward under the director until `ready(colony)` holds,
 * or the step budget runs out. Returns the number of steps run.
 */
function simulate(colony, ready, maxSteps, buildQueue = BUILD_QUEUE, growHousing = true) {
  const queue = [...buildQueue];
  colony.speed = 3;
  let steps = 0;
  while (steps < maxSteps) {
    if (steps % 20 === 0) direct(colony, queue, growHousing);
    colony.update(STEP);
    steps += 1;
    if (colony.screen !== 'playing') break;
    if (ready(colony)) break;
  }
  colony.speed = 1;
  colony.paused = false;
  return steps;
}

/** A few frames past the freeze point, so nobody is caught mid-handoff. */
function settle(colony) {
  for (let i = 0; i < 10; i += 1) colony.update(STEP);
}

const isMorning = (colony) => colony.dayTime > 0.25 && colony.dayTime < 0.5;
const builtCount = (colony) => colony.buildings.filter((b) => b.built).length;
const busyCount = (colony) => colony.colonists.filter((c) => c.phase === 'work' || c.phase === 'travel').length;
const workingCount = (colony) => colony.colonists.filter((c) => c.phase === 'work').length;

/** Set the colony to the named scene. Unknown names stage the title. */
export function stageShot(name, colony) {
  if (name === 'colony') {
    colony.startGame();
    // A working morning a few days in: farms and a camp standing, stone
    // in the stores, names over heads, everybody busy.
    simulate(colony, (c) => (
      c.day >= 3 && builtCount(c) >= 5 && c.resources.stone >= 1
      && isMorning(c) && busyCount(c) >= 4 && workingCount(c) >= 2
    ), 60 * 60 * 6);
    settle(colony);
    return;
  }
  if (name === 'build') {
    colony.startGame();
    // Further in: a developed settlement, then the build menu opened
    // over it the way a player would open it.
    simulate(colony, (c) => (
      c.day >= 6 && builtCount(c) >= 8 && isMorning(c) && busyCount(c) >= 4
    ), 60 * 60 * 8);
    settle(colony);
    colony.buildMenuOpen = true;
    colony.placement = null;
    return;
  }
  if (name === 'winter') {
    colony.startGame();
    // All the way to the first Winter dawn (Day 16), frozen moments
    // after the day summary lands, snow on the ground.
    simulate(colony, (c) => c.day >= 16 && c.dayTime >= 0.02, 60 * 60 * 20, WINTER_QUEUE, false);
    // Step on into the morning at staging speed — game time runs ahead
    // of the dawn toast's fade, so the summary is still up while the
    // crew finishes the walk home, rests, and sets out into the snow.
    colony.speed = 3;
    for (let i = 0; i < 600; i += 1) {
      colony.update(STEP);
      if (colony.dayTime >= 0.22 && busyCount(colony) >= Math.ceil(colony.population * 0.6)) break;
    }
    colony.speed = 1;
    return;
  }
  // title: the fresh landing, held under the title panel.
  colony.screen = 'title';
}
