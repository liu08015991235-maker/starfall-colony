// The land the pod lands on: a tile grid of meadow, tree groves, a rock
// outcrop and a pond, generated from the seed. Terrain owns the grid and
// grid pathfinding; what stands on a tile (buildings, the pod) is the
// colony's business and is passed in as a blocked-check.

import { MAP, TILE, SEASON_LOOKS } from './config.js';
import { intRange } from './random.js';

export const TILE_GRASS = 'grass';
export const TILE_TREE = 'tree';
export const TILE_ROCK = 'rock';
export const TILE_WATER = 'water';

// The landing pod sits at the map's heart and covers a 2x2 footprint.
export const POD = { x: 15, y: 7, w: 2, h: 2 };

export function tileCenter(tx, ty) {
  return { x: tx * TILE + TILE / 2, y: MAP.top + ty * TILE + TILE / 2 };
}

export function pixelToTile(px, py) {
  return { x: Math.floor(px / TILE), y: Math.floor((py - MAP.top) / TILE) };
}

export class Terrain {
  constructor(rng) {
    this.cols = MAP.cols;
    this.rows = MAP.rows;
    this.grid = [];
    for (let y = 0; y < this.rows; y += 1) {
      const row = [];
      for (let x = 0; x < this.cols; x += 1) row.push(TILE_GRASS);
      this.grid.push(row);
    }
    this.scatterNature(rng);
  }

  /** Groves, an outcrop and a pond, kept clear of the landing site. */
  scatterNature(rng) {
    const nearPod = (x, y, pad) => Math.abs(x - 15.5) <= 2 + pad && Math.abs(y - 7.5) <= 2 + pad;
    // A pond in one corner quadrant.
    const pondX = rng() < 0.5 ? intRange(rng, 2, 6) : intRange(rng, 24, 28);
    const pondY = rng() < 0.5 ? intRange(rng, 2, 4) : intRange(rng, 11, 13);
    for (let i = 0; i < 16; i += 1) {
      const x = pondX + intRange(rng, -2, 2);
      const y = pondY + intRange(rng, -1, 1);
      if (this.inBounds(x, y) && !nearPod(x, y, 1)) this.grid[y][x] = TILE_WATER;
    }
    // A rock outcrop on the opposite side, for the quarry to work.
    const rockX = pondX < 16 ? intRange(rng, 24, 28) : intRange(rng, 3, 6);
    const rockY = intRange(rng, 3, 12);
    for (let i = 0; i < 14; i += 1) {
      const x = rockX + intRange(rng, -2, 2);
      const y = rockY + intRange(rng, -2, 2);
      if (this.inBounds(x, y) && !nearPod(x, y, 1) && this.grid[y][x] === TILE_GRASS) {
        this.grid[y][x] = TILE_ROCK;
      }
    }
    // Tree groves everywhere else.
    for (let grove = 0; grove < 9; grove += 1) {
      const gx = intRange(rng, 1, this.cols - 2);
      const gy = intRange(rng, 1, this.rows - 2);
      const size = intRange(rng, 5, 10);
      for (let i = 0; i < size; i += 1) {
        const x = gx + intRange(rng, -2, 2);
        const y = gy + intRange(rng, -2, 2);
        if (this.inBounds(x, y) && !nearPod(x, y, 0) && this.grid[y][x] === TILE_GRASS) {
          this.grid[y][x] = TILE_TREE;
        }
      }
    }
    // A light scatter of lone trees and stones.
    for (let i = 0; i < 14; i += 1) {
      const x = intRange(rng, 0, this.cols - 1);
      const y = intRange(rng, 0, this.rows - 1);
      if (!nearPod(x, y, 0) && this.grid[y][x] === TILE_GRASS) {
        this.grid[y][x] = rng() < 0.8 ? TILE_TREE : TILE_ROCK;
      }
    }
  }

  inBounds(x, y) {
    return x >= 0 && y >= 0 && x < this.cols && y < this.rows;
  }

  at(x, y) {
    return this.inBounds(x, y) ? this.grid[y][x] : TILE_WATER;
  }

  set(x, y, type) {
    if (this.inBounds(x, y)) this.grid[y][x] = type;
  }

  isPodTile(x, y) {
    return x >= POD.x && x < POD.x + POD.w && y >= POD.y && y < POD.y + POD.h;
  }

  /** Walkable ground: not water, not a tree or rock, not the pod. */
  isGroundFree(x, y, blocked) {
    if (!this.inBounds(x, y)) return false;
    const t = this.grid[y][x];
    if (t === TILE_WATER || t === TILE_TREE || t === TILE_ROCK) return false;
    if (this.isPodTile(x, y)) return false;
    return !blocked(x, y);
  }

  /** The nearest tile of `type` to (fromX, fromY), by walking distance-ish. */
  nearestTileOfType(fromX, fromY, type, maxRadius = 40) {
    let best = null;
    let bestDist = Infinity;
    for (let y = 0; y < this.rows; y += 1) {
      for (let x = 0; x < this.cols; x += 1) {
        if (this.grid[y][x] !== type) continue;
        const d = Math.abs(x - fromX) + Math.abs(y - fromY);
        if (d < bestDist && d <= maxRadius) { bestDist = d; best = { x, y }; }
      }
    }
    return best;
  }

  /** Count tiles of a type within `radius` of a tile (for camp bonuses). */
  countNear(x, y, radius, type) {
    let n = 0;
    const r = Math.ceil(radius);
    for (let yy = y - r; yy <= y + r; yy += 1) {
      for (let xx = x - r; xx <= x + r; xx += 1) {
        if (this.inBounds(xx, yy) && this.grid[yy][xx] === type) {
          if (Math.hypot(xx - x, yy - y) <= radius) n += 1;
        }
      }
    }
    return n;
  }

  /**
   * Breadth-first path over free ground from one tile to any tile in
   * `goals` (an array of {x, y}). Returns the tile path excluding the
   * start, or null when nothing is reachable. The goal tiles themselves
   * need not be free ground — a colonist paths to a tree's neighbour and
   * works the tree from there — so goals are tested before blocking.
   */
  findPath(start, goals, blocked) {
    const goalKey = new Set(goals.map((g) => `${g.x},${g.y}`));
    const startKey = `${start.x},${start.y}`;
    if (goalKey.has(startKey)) return [];
    const cameFrom = new Map([[startKey, null]]);
    const queue = [start];
    while (queue.length > 0) {
      const cur = queue.shift();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        const key = `${nx},${ny}`;
        if (cameFrom.has(key)) continue;
        const isGoal = goalKey.has(key);
        if (!isGoal && !this.isGroundFree(nx, ny, blocked)) continue;
        if (!this.inBounds(nx, ny)) continue;
        cameFrom.set(key, cur);
        if (isGoal) {
          const path = [];
          let node = { x: nx, y: ny };
          while (node && `${node.x},${node.y}` !== startKey) {
            path.unshift(node);
            node = cameFrom.get(`${node.x},${node.y}`);
          }
          return path;
        }
        queue.push({ x: nx, y: ny });
      }
    }
    return null;
  }

  /** Season colours for the renderer. */
  looks(season) {
    return SEASON_LOOKS[season];
  }
}
