// Buildings: what the colony raises on the meadow. Every building is one
// tile, starts as a scaffold that builders hammer up, and then does its
// job — huts house, farms grow, camps and the workshop speed work, the
// quarry unlocks mining, the well restores the tired.

import { BUILDINGS } from './config.js';

export class Building {
  constructor(type, tx, ty) {
    this.type = type;
    this.def = BUILDINGS[type];
    this.tx = tx;
    this.ty = ty;
    this.built = false;
    this.buildHitsDone = 0;
    // Farm plots only: a crop cycle of plant, grow, ripen, harvest.
    this.cropPlanted = false;
    this.cropGrowth = 0; // 0..1
    this.cropTended = false;
  }

  get label() { return this.def.label; }

  /** Still a scaffold: builders come and hammer it. */
  get isSite() { return !this.built; }

  /** One hammer hit of construction progress. True when it finishes. */
  addBuildHit() {
    this.buildHitsDone += 1;
    if (this.buildHitsDone >= this.def.buildHits) {
      this.built = true;
      return true;
    }
    return false;
  }

  buildFraction() {
    return this.buildHitsDone / this.def.buildHits;
  }

  /** A farm with a ripe crop, ready for the harvest. */
  get cropRipe() {
    return this.type === 'farm' && this.cropPlanted && this.cropGrowth >= 1;
  }

  /** A farm plot standing empty, waiting to be planted. */
  get cropEmpty() {
    return this.type === 'farm' && !this.cropPlanted;
  }
}

/** Can the colony afford this building type right now? */
export function canAfford(type, resources) {
  const cost = BUILDINGS[type].cost;
  return resources.wood >= cost.wood && resources.stone >= cost.stone;
}

/** Deduct a building's cost from the colony's stores. */
export function payCost(type, resources) {
  const cost = BUILDINGS[type].cost;
  resources.wood -= cost.wood;
  resources.stone -= cost.stone;
}
