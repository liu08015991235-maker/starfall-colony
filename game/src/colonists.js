// Colonists: named people with a job, a stomach and a bedtime. Each one
// walks a tile path to its work, swings the tool its job needs, carries
// what it gathers back to the pod, eats when it is hungry and sleeps when
// it is tired. A colonist starved for too long gives up and leaves.

import { MAP, NEEDS, TILE, WORK } from './config.js';
import { tileCenter } from './terrain.js';

// Job tags shown over a colonist's head, by task kind.
export const JOB_LABELS = {
  chop: 'Chop', mine: 'Mine', build: 'Build', haul: 'Haul',
  plant: 'Farm', tend: 'Farm', harvest: 'Farm',
  eat: 'Eat', rest: 'Rest', leave: 'Leave', idle: 'Idle',
};

let nextColonistId = 1;

export class Colonist {
  constructor(name, tx, ty) {
    this.id = nextColonistId;
    nextColonistId += 1;
    this.name = name;
    const centre = tileCenter(tx, ty);
    this.x = centre.x;
    this.y = centre.y;
    this.hunger = 12;
    this.energy = 92;
    this.task = null; // { kind, tx, ty, key, building?, item? }
    this.path = [];
    this.phase = 'idle'; // 'travel' | 'work' | 'rest' | 'eat'
    this.workTimer = 0;
    this.carrying = null; // 'wood' | 'food' | 'stone'
    this.carryingCount = 0; // a hauler carries a whole pile at once
    this.starveTime = 0;
    this.leaving = false;
    this.gone = false;
    this.facing = 1;
  }

  get tx() { return Math.floor(this.x / TILE); }
  get ty() { return Math.floor((this.y - MAP.top) / TILE); }

  get jobLabel() {
    return this.task ? JOB_LABELS[this.task.kind] ?? 'Idle' : 'Idle';
  }

  get isHungry() { return this.hunger >= NEEDS.eatAtHunger; }
  get isStarving() { return this.hunger >= 100; }

  /** Drop the current task and release its claim on the colony. */
  abandonTask(colony) {
    if (this.task) colony.releaseClaim(this.task.key);
    this.task = null;
    this.path = [];
    this.phase = 'idle';
    this.workTimer = 0;
  }

  /** Begin a task: claim its target and path to a tile beside it. */
  startTask(colony, task) {
    this.abandonTask(colony);
    this.task = task;
    colony.claim(task.key);
    this.phase = 'travel';
    this.path = colony.pathBeside(this, task.tx, task.ty) ?? [];
  }

  update(dt, colony) {
    if (this.gone) return;
    this.updateNeeds(dt, colony);

    if (this.leaving) {
      this.walkPath(dt, colony);
      if (this.path.length === 0 && !this.gone) {
        // Reached the map edge: the colony is behind them now.
        this.gone = true;
      }
      return;
    }

    // Hunger and exhaustion interrupt whatever a colonist is doing.
    if (this.phase !== 'eat' && this.hunger > NEEDS.eatAtHunger && colony.resources.food > 0) {
      this.startTask(colony, { kind: 'eat', tx: colony.podDoor().x, ty: colony.podDoor().y, key: `eat:${this.id}` });
    } else if (this.phase !== 'rest' && this.phase !== 'eat'
      && (colony.isNight() || colony.isDusk() || this.energy < NEEDS.restAtEnergy)) {
      const bunk = colony.nearestBunk(this);
      if (bunk) this.startTask(colony, { kind: 'rest', tx: bunk.x, ty: bunk.y, key: `rest:${this.id}` });
    }

    if (!this.task) colony.assignTask(this);
    if (!this.task) return;

    if (this.phase === 'travel') {
      const arrived = this.walkPath(dt, colony);
      if (arrived) this.beginWork(colony);
    } else if (this.phase === 'work') {
      this.doWork(dt, colony);
    } else if (this.phase === 'rest') {
      const rate = 20 * (colony.hasWell() ? 1.5 : 1);
      this.energy = Math.min(100, this.energy + rate * dt);
      if (this.energy >= 97 || (!colony.isNight() && this.energy > 62)) {
        this.abandonTask(colony);
      }
    } else if (this.phase === 'eat') {
      this.workTimer -= dt;
      if (this.workTimer <= 0) this.abandonTask(colony);
    }
  }

  /** Hunger climbs, energy drains, starvation ticks toward leaving. */
  updateNeeds(dt, colony) {
    const dayRate = dt / colony.dayLengthSeconds();
    if (this.phase !== 'rest') {
      this.hunger = Math.min(100, this.hunger + NEEDS.hungerPerDay * dayRate);
      this.energy = Math.max(0, this.energy - NEEDS.energyPerDay * dayRate * 0.55);
    }
    if (this.isStarving) {
      this.starveTime += dt;
      if (this.starveTime >= NEEDS.starveSeconds && !this.leaving) {
        this.leaving = true;
        this.abandonTask(colony);
        this.task = { kind: 'leave', tx: 0, ty: this.ty, key: `leave:${this.id}` };
        this.path = colony.pathToEdge(this);
        colony.onColonistLeaving(this);
      }
    } else {
      this.starveTime = Math.max(0, this.starveTime - dt * 0.5);
    }
  }

  /**
   * Follow the tile path at walking speed. Returns true on the update
   * where the path runs out (the colonist has arrived).
   */
  walkPath(dt, colony) {
    if (this.path.length === 0) return true;
    let speed = this.carrying ? WORK.carrySpeed : WORK.walkSpeed;
    if (this.isHungry) speed *= NEEDS.hungrySpeedFactor;
    let budget = speed * dt;
    while (budget > 0 && this.path.length > 0) {
      const next = tileCenter(this.path[0].x, this.path[0].y);
      const dx = next.x - this.x;
      const dy = next.y - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= budget) {
        this.x = next.x;
        this.y = next.y;
        this.facing = dx < 0 ? -1 : 1;
        budget -= dist;
        this.path.shift();
      } else {
        this.x += (dx / dist) * budget;
        this.y += (dy / dist) * budget;
        this.facing = dx < 0 ? -1 : 1;
        budget = 0;
      }
    }
    return this.path.length === 0;
  }

  /** Arrived beside the target: settle into the task's work phase. */
  beginWork(colony) {
    const kind = this.task.kind;
    if (kind === 'rest') { this.phase = 'rest'; return; }
    if (kind === 'eat') {
      if (colony.resources.food > 0) {
        colony.resources.food -= 1;
        colony.stats.mealsEaten += 1;
        colony.stats.mealsToday += 1;
        this.hunger = 0;
        this.phase = 'eat';
        this.workTimer = 0.8;
      } else {
        this.abandonTask(colony);
      }
      return;
    }
    if (kind === 'haul') {
      // Second leg done: the goods go into the pod's stores.
      if (this.carrying) {
        this.deliver(colony);
        this.abandonTask(colony);
        return;
      }
      // First leg: fetch the goods from where they lie.
      if (!this.carrying) {
        const taken = colony.takePile(this.task.item);
        if (taken === 0) { this.abandonTask(colony); return; }
        this.carrying = this.task.item.kind;
        this.carryingCount = taken;
        const door = colony.podDoor();
        this.task = { kind: 'haul', tx: door.x, ty: door.y, key: this.task.key, deliver: true };
        this.phase = 'travel';
        this.path = colony.pathBeside(this, door.x, door.y) ?? [];
      }
      return;
    }
    this.phase = 'work';
    // Tool hits land at once and then on their interval; farm work is a
    // channel that only pays out when the timer runs down.
    this.workTimer = kind === 'plant' ? WORK.farmPlantSeconds
      : kind === 'tend' ? WORK.farmTendSeconds
        : kind === 'harvest' ? 1.2 : 0;
  }

  /** The working end of every job: timed hits and channels. */
  doWork(dt, colony) {
    const kind = this.task.kind;
    const speed = colony.workSpeedFactor(this);
    this.workTimer -= dt * speed;
    if (this.workTimer > 0) return;

    if (kind === 'chop' || kind === 'mine') {
      const isTree = kind === 'chop';
      colony.hitResourceTile(this.task, isTree);
      this.workTimer = isTree ? WORK.chopHitSeconds : WORK.mineHitSeconds;
      if (isTree) colony.sound.chop(); else colony.sound.mine();
      if (colony.resourceTileGone(this.task)) this.abandonTask(colony);
      return;
    }
    if (kind === 'build') {
      colony.sound.hammer();
      const finished = this.task.building.addBuildHit();
      this.workTimer = WORK.buildHitSeconds;
      if (finished) {
        colony.onBuildingBuilt(this.task.building);
        this.abandonTask(colony);
      } else if (this.task.building.built) {
        this.abandonTask(colony);
      }
      return;
    }
    if (kind === 'plant') {
      this.task.building.cropPlanted = true;
      this.task.building.cropGrowth = 0;
      this.task.building.cropTended = false;
      colony.sound.harvest();
      this.abandonTask(colony);
      return;
    }
    if (kind === 'tend') {
      this.task.building.cropTended = true;
      colony.sound.harvest();
      this.abandonTask(colony);
      return;
    }
    if (kind === 'harvest') {
      colony.harvestFarm(this.task.building);
      colony.sound.harvest();
      this.abandonTask(colony);
      return;
    }
    this.abandonTask(colony);
  }

  /** Deliver carried goods when a haul's second leg arrives. */
  deliver(colony) {
    if (!this.carrying) return;
    colony.resources[this.carrying] += this.carryingCount;
    this.carrying = null;
    this.carryingCount = 0;
  }
}
