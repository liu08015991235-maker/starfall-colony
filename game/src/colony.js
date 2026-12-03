// The colony itself: land, stores, buildings, people and the clock. The
// colony owns the day cycle and the seasons, hands out jobs, takes
// deliveries at the pod, welcomes arrivals, and calls the end — a
// thriving colony, or a fallen one.

import {
  ARRIVAL_NAMES, BUILDINGS, DAY_SECONDS, FINAL_DAY, NIGHT_START,
  POD_CAPACITY, SCORE, SEASON_DAYS, SEASONS, STARTING_CREW,
  STARTING_RESOURCES, TARGET_POPULATION, WORK,
} from './config.js';
import { Terrain, POD, TILE_GRASS, TILE_ROCK, TILE_TREE } from './terrain.js';
import { Building, canAfford, payCost } from './buildings.js';
import { Colonist } from './colonists.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAYING = 'playing';
export const SCREEN_WON = 'won';
export const SCREEN_LOST = 'lost';

export class Colony {
  constructor(rng, sound) {
    this.rng = rng;
    this.sound = sound;
    this.terrain = new Terrain(rng);
    this.resources = { ...STARTING_RESOURCES };
    this.buildings = [];
    this.items = []; // goods lying on the ground: { id, kind, tx, ty }
    this.colonists = [];
    this.claimed = new Set(); // task target keys, so two never share a job
    this.workHp = new Map(); // "x,y" -> hits taken by a tree or rock
    this.nextItemId = 1;
    this.nextBuildingId = 1;
    this.day = 1;
    this.dayTime = 0.18; // colonies land in the morning
    this.elapsed = 0; // game-seconds run, for animation that must reproduce
    this.speed = 1;
    this.paused = false;
    this.screen = SCREEN_TITLE;
    this.buildMenuOpen = false;
    this.placement = null; // building type being placed, or null
    this.selected = null; // the colonist the player clicked, or null
    this.toasts = [];
    this.stats = { mealsEaten: 0, mealsToday: 0, treesFelled: 0, buildingsRaised: 0 };
    this.peakPopulation = STARTING_CREW.length;
    this.warnedAboutFood = false;
    this.arrivalIndex = 0;
    for (const name of STARTING_CREW) this.addColonist(name);
  }

  // -- basic facts ------------------------------------------------------

  get season() {
    return SEASONS[Math.floor((this.day - 1) / SEASON_DAYS) % SEASONS.length];
  }

  isNight() { return this.dayTime >= NIGHT_START; }

  /** Dusk: the light is going, and sensible colonists head home. */
  isDusk() { return this.dayTime >= 0.68; }

  dayLengthSeconds() { return DAY_SECONDS; }

  get population() { return this.colonists.length; }

  capacity() {
    let bunks = POD_CAPACITY;
    for (const b of this.buildings) if (b.built) bunks += b.def.houses;
    return bunks;
  }

  score() {
    let total = this.population * SCORE.perColonist
      + (this.day - 1) * SCORE.perDay
      + this.resources.wood * SCORE.perWood
      + this.resources.food * SCORE.perFood
      + this.resources.stone * SCORE.perStone;
    for (const b of this.buildings) if (b.built) total += b.def.score;
    return total;
  }

  hasWell() { return this.buildings.some((b) => b.type === 'well' && b.built); }
  hasWorkshop() { return this.buildings.some((b) => b.type === 'workshop' && b.built); }
  hasQuarry() { return this.buildings.some((b) => b.type === 'quarry' && b.built); }

  /** The tile in front of the pod where goods are delivered and eaten. */
  podDoor() { return { x: POD.x + 1, y: POD.y + POD.h }; }

  buildingAt(tx, ty) {
    return this.buildings.find((b) => b.tx === tx && b.ty === ty) ?? null;
  }

  /** Pathfinding block: any building's tile is solid. */
  isBlockedForPath(tx, ty) { return this.buildingAt(tx, ty) !== null; }

  // -- claims ------------------------------------------------------------

  claim(key) { if (key) this.claimed.add(key); }
  releaseClaim(key) { if (key) this.claimed.delete(key); }
  isClaimed(key) { return this.claimed.has(key); }

  // -- people ------------------------------------------------------------

  addColonist(name) {
    const door = this.podDoor();
    const colonist = new Colonist(name, door.x, door.y);
    colonist.x += (this.rng() - 0.5) * 14;
    colonist.y += (this.rng() - 0.5) * 10;
    this.colonists.push(colonist);
    this.peakPopulation = Math.max(this.peakPopulation, this.population);
    return colonist;
  }

  /** The nearest place to sleep: a hut if one stands, else beside the pod. */
  nearestBunk(colonist) {
    let best = null;
    let bestDist = Infinity;
    for (const b of this.buildings) {
      if (b.type !== 'hut' || !b.built) continue;
      const d = Math.abs(b.tx - colonist.tx) + Math.abs(b.ty - colonist.ty);
      if (d < bestDist) { bestDist = d; best = { x: b.tx, y: b.ty }; }
    }
    return best ?? this.podDoor();
  }

  onColonistLeaving(colonist) {
    this.toast(`${colonist.name} gave up and left the colony`, '#ff7a5c');
    this.sound.warning();
    if (this.selected === colonist) this.selected = null;
  }

  // -- paths -------------------------------------------------------------

  /**
   * A path to any free tile beside (tx, ty) — or onto it, when it is free
   * ground itself. Null when the spot cannot be reached at all.
   */
  pathBeside(colonist, tx, ty) {
    const goals = [];
    const blocked = (x, y) => this.isBlockedForPath(x, y);
    if (this.terrain.isGroundFree(tx, ty, blocked)) goals.push({ x: tx, y: ty });
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const gx = tx + dx;
      const gy = ty + dy;
      if (this.terrain.isGroundFree(gx, gy, blocked)) goals.push({ x: gx, y: gy });
    }
    if (goals.length === 0) return null;
    return this.terrain.findPath({ x: colonist.tx, y: colonist.ty }, goals, blocked);
  }

  /** A path off the map, for a colonist who is leaving for good. */
  pathToEdge(colonist) {
    const goals = [];
    const blocked = (x, y) => this.isBlockedForPath(x, y);
    for (let x = 0; x < this.terrain.cols; x += 1) {
      if (this.terrain.isGroundFree(x, 0, blocked)) goals.push({ x, y: 0 });
      if (this.terrain.isGroundFree(x, this.terrain.rows - 1, blocked)) {
        goals.push({ x, y: this.terrain.rows - 1 });
      }
    }
    return this.terrain.findPath({ x: colonist.tx, y: colonist.ty }, goals, blocked) ?? [];
  }

  // -- work --------------------------------------------------------------

  /** How fast this colonist works: tools, and camps near the timber. */
  workSpeedFactor(colonist) {
    let factor = 1;
    if (this.hasWorkshop()) factor *= WORK.workshopSpeedFactor;
    if (colonist.task && colonist.task.kind === 'chop') {
      for (const b of this.buildings) {
        if (b.type === 'lumber' && b.built
          && Math.hypot(b.tx - colonist.task.tx, b.ty - colonist.task.ty) <= WORK.lumberCampRadius) {
          factor *= WORK.lumberCampFactor;
          break;
        }
      }
    }
    return factor;
  }

  /** One axe or pick hit on a tree or rock tile; fells it at the last hit. */
  hitResourceTile(task, isTree) {
    const key = `${task.tx},${task.ty}`;
    const hits = (this.workHp.get(key) ?? 0) + 1;
    const needed = isTree ? WORK.treeHits : WORK.rockHits;
    if (hits < needed) {
      this.workHp.set(key, hits);
      return;
    }
    this.workHp.delete(key);
    this.terrain.set(task.tx, task.ty, TILE_GRASS);
    if (isTree) {
      this.stats.treesFelled += 1;
      this.spawnItems('wood', task.tx, task.ty, WORK.woodPerTree);
    } else {
      this.spawnItems('stone', task.tx, task.ty, WORK.stonePerRock);
    }
  }

  resourceTileGone(task) {
    const want = task.kind === 'chop' ? TILE_TREE : TILE_ROCK;
    return this.terrain.at(task.tx, task.ty) !== want;
  }

  spawnItems(kind, tx, ty, count) {
    for (let i = 0; i < count; i += 1) {
      this.items.push({ id: this.nextItemId, kind, tx, ty });
      this.nextItemId += 1;
    }
  }

  /**
   * Pick up a whole pile: every item of the same kind lying on the same
   * tile (one felled tree is one pile of wood). Returns how many were
   * taken, or 0 when the pile is already gone.
   */
  takePile(item) {
    if (!this.items.includes(item)) return 0;
    let taken = 0;
    this.items = this.items.filter((other) => {
      const samePile = other.kind === item.kind && other.tx === item.tx && other.ty === item.ty;
      if (samePile) taken += 1;
      return !samePile;
    });
    return taken;
  }

  harvestFarm(building) {
    this.spawnItems('food', building.tx, building.ty, WORK.foodPerHarvest);
    building.cropPlanted = false;
    building.cropGrowth = 0;
    building.cropTended = false;
  }

  onBuildingBuilt(building) {
    this.stats.buildingsRaised += 1;
    this.sound.built();
    this.toast(`${building.label} finished`, '#ffd257');
  }

  /**
   * Hand a free colonist its next job, most urgent first: raise
   * scaffolds, work the farms, haul what lies on the ground, mine stone
   * once a quarry stands, and chop wood the rest of the time.
   */
  assignTask(colonist) {
    const from = { x: colonist.tx, y: colonist.ty };
    const dist = (tx, ty) => Math.abs(tx - from.x) + Math.abs(ty - from.y);
    const byDistance = (a, b) => dist(a.tx, a.ty) - dist(b.tx, b.ty);

    const sites = this.buildings.filter((b) => b.isSite && !this.isClaimed(`site:${b.id}`));
    if (sites.length > 0) {
      const site = sites.sort(byDistance)[0];
      colonist.startTask(this, { kind: 'build', tx: site.tx, ty: site.ty, key: `site:${site.id}`, building: site });
      return;
    }
    const farms = this.buildings.filter((b) => b.type === 'farm' && b.built);
    const ripe = farms.filter((b) => b.cropRipe && !this.isClaimed(`farm:${b.id}`));
    if (ripe.length > 0) {
      const farm = ripe.sort(byDistance)[0];
      colonist.startTask(this, { kind: 'harvest', tx: farm.tx, ty: farm.ty, key: `farm:${farm.id}`, building: farm });
      return;
    }
    const empty = this.season === 'Winter' ? []
      : farms.filter((b) => b.cropEmpty && !this.isClaimed(`farm:${b.id}`));
    if (empty.length > 0) {
      const farm = empty.sort(byDistance)[0];
      colonist.startTask(this, { kind: 'plant', tx: farm.tx, ty: farm.ty, key: `farm:${farm.id}`, building: farm });
      return;
    }
    const untended = this.season === 'Winter' ? []
      : farms.filter((b) => b.cropPlanted && !b.cropRipe && !b.cropTended && !this.isClaimed(`farm:${b.id}`));
    if (untended.length > 0) {
      const farm = untended.sort(byDistance)[0];
      colonist.startTask(this, { kind: 'tend', tx: farm.tx, ty: farm.ty, key: `farm:${farm.id}`, building: farm });
      return;
    }
    const loose = this.items.filter((item) => !this.isClaimed(`item:${item.id}`));
    if (loose.length > 0) {
      const item = loose.sort(byDistance)[0];
      colonist.startTask(this, { kind: 'haul', tx: item.tx, ty: item.ty, key: `item:${item.id}`, item });
      return;
    }
    // Two miners keep a quarry busy; a third pair of hands is worth
    // more at the trees.
    const miners = this.colonists.filter((c) => c !== colonist && c.task?.kind === 'mine').length;
    if (this.hasQuarry() && miners < 2) {
      const rock = this.nearestWorkableRock(from);
      if (rock) {
        colonist.startTask(this, { kind: 'mine', tx: rock.x, ty: rock.y, key: `rock:${rock.x},${rock.y}` });
        return;
      }
    }
    const tree = this.nearestUnclaimedTree(from);
    if (tree) {
      colonist.startTask(this, { kind: 'chop', tx: tree.x, ty: tree.y, key: `tree:${tree.x},${tree.y}` });
      return;
    }
    // Nothing to do: idle by the pod.
    colonist.task = null;
  }

  /** The nearest tree nobody else is already walking to. */
  nearestUnclaimedTree(from) {
    let best = null;
    let bestDist = Infinity;
    for (let y = 0; y < this.terrain.rows; y += 1) {
      for (let x = 0; x < this.terrain.cols; x += 1) {
        if (this.terrain.at(x, y) !== TILE_TREE) continue;
        if (this.isClaimed(`tree:${x},${y}`)) continue;
        const d = Math.abs(x - from.x) + Math.abs(y - from.y);
        if (d < bestDist) { bestDist = d; best = { x, y }; }
      }
    }
    return best;
  }

  /** The nearest rock a quarry's miners can reach and work. */
  nearestWorkableRock(from) {
    let best = null;
    let bestDist = Infinity;
    for (const b of this.buildings) {
      if (b.type !== 'quarry' || !b.built) continue;
      for (let y = 0; y < this.terrain.rows; y += 1) {
        for (let x = 0; x < this.terrain.cols; x += 1) {
          if (this.terrain.at(x, y) !== TILE_ROCK) continue;
          if (Math.hypot(x - b.tx, y - b.ty) > WORK.quarryRadius) continue;
          if (this.isClaimed(`rock:${x},${y}`)) continue;
          const d = Math.abs(x - from.x) + Math.abs(y - from.y);
          if (d < bestDist) { bestDist = d; best = { x, y }; }
        }
      }
    }
    return best;
  }

  // -- building --------------------------------------------------------

  canPlaceAt(type, tx, ty) {
    if (!this.terrain.inBounds(tx, ty)) return false;
    if (this.terrain.at(tx, ty) !== TILE_GRASS) return false;
    if (this.terrain.isPodTile(tx, ty)) return false;
    if (this.buildingAt(tx, ty)) return false;
    if (type === 'quarry' && this.terrain.countNear(tx, ty, 2.5, TILE_ROCK) < 2) return false;
    return true;
  }

  tryPlace(type, tx, ty) {
    if (!canAfford(type, this.resources) || !this.canPlaceAt(type, tx, ty)) return false;
    payCost(type, this.resources);
    const building = new Building(type, tx, ty);
    building.id = this.nextBuildingId;
    this.nextBuildingId += 1;
    this.buildings.push(building);
    this.sound.place();
    return true;
  }

  // -- the clock ---------------------------------------------------------

  startGame() {
    this.screen = SCREEN_PLAYING;
  }

  update(dt) {
    for (const toast of this.toasts) toast.ttl -= dt;
    this.toasts = this.toasts.filter((t) => t.ttl > 0);
    if (this.screen !== SCREEN_PLAYING || this.paused) return;

    const step = dt * this.speed;
    this.elapsed += step;
    this.dayTime += step / DAY_SECONDS;
    if (this.dayTime >= 1) {
      this.dayTime -= 1;
      this.dawn();
      if (this.screen !== SCREEN_PLAYING) return;
    }

    // Crops grow by day, except in the Winter freeze.
    if (this.season !== 'Winter') {
      for (const b of this.buildings) {
        if (b.type === 'farm' && b.built && b.cropPlanted && b.cropGrowth < 1) {
          const rate = (step / DAY_SECONDS) / WORK.farmGrowDays;
          b.cropGrowth = Math.min(1, b.cropGrowth + rate * (b.cropTended ? 1.35 : 1));
        }
      }
    }

    for (const colonist of [...this.colonists]) colonist.update(step, this);
    this.colonists = this.colonists.filter((c) => !c.gone);
    if (this.selected && this.selected.gone) this.selected = null;

    if (this.population === 0) {
      this.endGame(SCREEN_LOST);
      return;
    }
    if (this.resources.food === 0 && !this.warnedAboutFood
      && this.colonists.some((c) => c.isHungry)) {
      this.warnedAboutFood = true;
      this.sound.warning();
      this.toast('The food stores are empty — colonists are going hungry!', '#ff7a5c');
    }
  }

  /** A new day: arrivals, summaries, season turns and the end of days. */
  dawn() {
    this.day += 1;
    this.sound.dayChime();
    this.warnedAboutFood = false;
    const summary = `Day ${this.day} — ${this.season}. Yesterday: ${this.stats.mealsToday} meals eaten. Stores: ${this.resources.wood} wood · ${this.resources.food} food · ${this.resources.stone} stone.`;
    this.stats.mealsToday = 0;
    this.toast(summary, '#f2f7ea', 7);

    if (this.day >= FINAL_DAY) {
      this.endGame(SCREEN_WON);
      return;
    }
    // A drop pod brings a new colonist when there is a bunk and a surplus.
    if (this.population < this.capacity() && this.resources.food >= this.population + 3
      && this.arrivalIndex < ARRIVAL_NAMES.length) {
      const name = ARRIVAL_NAMES[this.arrivalIndex];
      this.arrivalIndex += 1;
      this.addColonist(name);
      this.toast(`${name} arrived by drop pod`, '#9edb5a');
      if (this.population >= TARGET_POPULATION) this.endGame(SCREEN_WON);
    }
  }

  endGame(screen) {
    this.screen = screen;
    this.endStats = {
      days: this.day,
      population: this.population,
      peakPopulation: this.peakPopulation,
      buildings: this.buildings.filter((b) => b.built).length,
      score: this.score(),
    };
  }

  toast(text, color = '#f2f7ea', ttl = 4.5) {
    this.toasts.push({ text, color, ttl });
    if (this.toasts.length > 3) this.toasts.shift();
  }
}
