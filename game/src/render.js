// Drawing the world: meadow and pond, groves and outcrop, the pod, every
// building and scaffold, the goods lying on the ground, and the colonists
// themselves — each with their name and job over their head, because a
// colony sim is its people.

import { COLOURS, MAP, TILE } from './config.js';
import { POD, TILE_ROCK, TILE_TREE, TILE_WATER, tileCenter } from './terrain.js';

const JOB_TAG_COLOURS = {
  Chop: '#ffb257', Farm: '#9edb5a', Build: '#ffd257', Haul: '#7ec8ff',
  Mine: '#c9ced6', Rest: '#b49aff', Eat: '#ff9d5c', Leave: '#ff7a5c', Idle: '#a9bfa0',
};

// A stable shirt colour per colonist, from their name.
function shirtColour(name) {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  const palette = ['#d95f4b', '#4b8fd9', '#59b06a', '#c9a227', '#9a62c9', '#4bb8c9', '#d97bb0', '#7a9a3d'];
  return palette[hash % palette.length];
}

export function drawWorld(ctx, colony, hover) {
  const { terrain } = colony;
  const looks = terrain.looks(colony.season);
  drawGround(ctx, colony, looks);
  drawPod(ctx, colony);
  for (const building of colony.buildings) drawBuilding(ctx, colony, building, looks);
  drawItems(ctx, colony);
  if (hover && colony.placement) drawPlacementGhost(ctx, colony, hover);
  // People sort by depth so lower colonists overlap the ones above.
  const people = [...colony.colonists].sort((a, b) => a.y - b.y);
  for (const colonist of people) drawColonist(ctx, colony, colonist);
  drawNightTint(ctx, colony);
}

function drawGround(ctx, colony, looks) {
  const { terrain } = colony;
  for (let y = 0; y < terrain.rows; y += 1) {
    for (let x = 0; x < terrain.cols; x += 1) {
      const px = x * TILE;
      const py = MAP.top + y * TILE;
      const type = terrain.at(x, y);
      if (type === TILE_WATER) {
        ctx.fillStyle = COLOURS.water;
        ctx.fillRect(px, py, TILE, TILE);
        ctx.fillStyle = 'rgba(255,255,255,0.13)';
        ctx.fillRect(px, py, TILE, 5);
        continue;
      }
      ctx.fillStyle = (x + y) % 2 === 0 ? looks.grassA : looks.grassB;
      ctx.fillRect(px, py, TILE, TILE);
      if (type === TILE_TREE) drawTree(ctx, px, py, looks, x, y, colony.season);
      else if (type === TILE_ROCK) drawRock(ctx, px, py, x, y);
    }
  }
}

function drawTree(ctx, px, py, looks, tx, ty, season) {
  const cx = px + TILE / 2;
  const cy = py + TILE / 2;
  const sway = ((tx * 7 + ty * 13) % 5) - 2;
  ctx.fillStyle = '#6b4a2a';
  ctx.fillRect(cx - 2, cy + 4, 4, 9);
  if (season === 'Winter') {
    // Bare branches under a cap of snow.
    ctx.strokeStyle = looks.treeDark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 6);
    ctx.lineTo(cx - 9, cy - 8);
    ctx.moveTo(cx, cy + 6);
    ctx.lineTo(cx + 8, cy - 10);
    ctx.moveTo(cx, cy + 6);
    ctx.lineTo(cx + sway, cy - 13);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx + sway, cy - 13, 4, 0, Math.PI * 2);
    ctx.arc(cx - 9, cy - 8, 3, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.fillStyle = looks.treeDark;
  ctx.beginPath();
  ctx.arc(cx, cy - 3, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = looks.tree;
  ctx.beginPath();
  ctx.arc(cx - 4 + sway, cy - 6, 10, 0, Math.PI * 2);
  ctx.arc(cx + 6, cy - 2, 8, 0, Math.PI * 2);
  ctx.fill();
}

function drawRock(ctx, px, py, tx, ty) {
  const cx = px + TILE / 2;
  const cy = py + TILE / 2;
  const wobble = ((tx * 11 + ty * 5) % 4) - 2;
  ctx.fillStyle = '#6f757c';
  ctx.beginPath();
  ctx.moveTo(cx - 13, cy + 9);
  ctx.lineTo(cx - 7 + wobble, cy - 6);
  ctx.lineTo(cx + 2, cy - 11);
  ctx.lineTo(cx + 12, cy - 2);
  ctx.lineTo(cx + 13, cy + 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLOURS.rock;
  ctx.beginPath();
  ctx.moveTo(cx - 7 + wobble, cy - 6);
  ctx.lineTo(cx + 2, cy - 11);
  ctx.lineTo(cx + 12, cy - 2);
  ctx.lineTo(cx + 4, cy + 2);
  ctx.closePath();
  ctx.fill();
}

function drawPod(ctx, colony) {
  const x = POD.x * TILE;
  const y = MAP.top + POD.y * TILE;
  const w = POD.w * TILE;
  const h = POD.h * TILE;
  // Scorched landing ring.
  ctx.fillStyle = colony.season === 'Winter' ? 'rgba(90,90,90,0.25)' : 'rgba(60,45,30,0.30)';
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + h - 6, w / 2 + 8, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  // Legs and hull.
  ctx.strokeStyle = '#4a4f57';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x + 12, y + h - 16);
  ctx.lineTo(x + 4, y + h - 2);
  ctx.moveTo(x + w - 12, y + h - 16);
  ctx.lineTo(x + w - 4, y + h - 2);
  ctx.stroke();
  ctx.fillStyle = '#cfd6dd';
  ctx.beginPath();
  ctx.roundRect(x + 8, y + 8, w - 16, h - 24, 14);
  ctx.fill();
  ctx.fillStyle = '#e8483f';
  ctx.fillRect(x + 8, y + 22, w - 16, 9);
  // Door and a blinking beacon.
  ctx.fillStyle = '#37404a';
  ctx.fillRect(x + w / 2 - 8, y + h - 34, 16, 20);
  const blink = Math.sin(colony.elapsed * 4) > 0;
  ctx.fillStyle = blink ? '#ffd257' : '#8a6d1f';
  ctx.beginPath();
  ctx.arc(x + w / 2, y + 8, 4, 0, Math.PI * 2);
  ctx.fill();
  label(ctx, x + w / 2, y + h + 2, 'LANDING POD', '#f2f7ea');
}

function drawBuilding(ctx, colony, building, looks) {
  const px = building.tx * TILE;
  const py = MAP.top + building.ty * TILE;
  const cx = px + TILE / 2;
  const cy = py + TILE / 2;
  if (building.isSite) {
    // Scaffold: staked outline, planks, and a rising frame with progress.
    ctx.strokeStyle = 'rgba(255,210,87,0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
    ctx.setLineDash([]);
    ctx.fillStyle = '#8a6a42';
    ctx.fillRect(px + 6, py + TILE - 12, TILE - 12, 5);
    ctx.fillRect(px + 8, py + 12, 5, TILE - 20);
    ctx.fillRect(px + TILE - 13, py + 12, 5, TILE - 20);
    bar(ctx, px + 5, py - 2, TILE - 10, 5, building.buildFraction(), '#ffd257');
    label(ctx, cx, py + TILE + 2, `${building.label.toUpperCase()} ···`, '#ffd257');
    return;
  }
  if (building.type === 'hut') {
    ctx.fillStyle = '#a9805a';
    ctx.fillRect(px + 7, py + 16, TILE - 14, TILE - 20);
    ctx.fillStyle = '#7a4a2e';
    ctx.beginPath();
    ctx.moveTo(px + 3, py + 18);
    ctx.lineTo(cx, py + 3);
    ctx.lineTo(px + TILE - 3, py + 18);
    ctx.closePath();
    ctx.fill();
    if (colony.season === 'Winter') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(px + 10, py + 13);
      ctx.lineTo(cx, py + 3);
      ctx.lineTo(px + TILE - 10, py + 13);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#4a3220';
    ctx.fillRect(cx - 3, py + 24, 6, 10);
  } else if (building.type === 'farm') {
    ctx.fillStyle = COLOURS.soil;
    ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1;
    for (let r = 0; r < 3; r += 1) {
      ctx.beginPath();
      ctx.moveTo(px + 4, py + 10 + r * 10);
      ctx.lineTo(px + TILE - 4, py + 10 + r * 10);
      ctx.stroke();
    }
    if (building.cropPlanted) {
      const g = building.cropGrowth;
      ctx.fillStyle = g >= 1 ? COLOURS.cropRipe : COLOURS.crop;
      for (let r = 0; r < 3; r += 1) {
        for (let c = 0; c < 4; c += 1) {
          const sx = px + 8 + c * 8;
          const sy = py + 8 + r * 10;
          const size = 1.5 + g * 3.2;
          ctx.beginPath();
          ctx.arc(sx, sy, size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  } else if (building.type === 'lumber') {
    ctx.fillStyle = '#6e5136';
    ctx.fillRect(px + 5, py + 14, TILE - 10, TILE - 18);
    ctx.fillStyle = '#54401f';
    ctx.beginPath();
    ctx.moveTo(px + 2, py + 15);
    ctx.lineTo(cx, py + 4);
    ctx.lineTo(px + TILE - 2, py + 15);
    ctx.closePath();
    ctx.fill();
    // The log stack that says what this camp is for.
    ctx.fillStyle = '#9a744a';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(px + 10 + i * 7, py + TILE - 7, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (building.type === 'quarry') {
    ctx.strokeStyle = '#5d646c';
    ctx.lineWidth = 3;
    ctx.strokeRect(px + 5, py + 8, TILE - 10, TILE - 13);
    ctx.fillStyle = COLOURS.rock;
    ctx.beginPath();
    ctx.moveTo(px + 9, py + TILE - 6);
    ctx.lineTo(px + 17, py + 18);
    ctx.lineTo(px + 25, py + TILE - 6);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(px + 20, py + TILE - 6);
    ctx.lineTo(px + 27, py + 22);
    ctx.lineTo(px + 33, py + TILE - 6);
    ctx.closePath();
    ctx.fill();
  } else if (building.type === 'workshop') {
    ctx.fillStyle = '#7d6a8a';
    ctx.fillRect(px + 6, py + 13, TILE - 12, TILE - 17);
    ctx.fillStyle = '#4c3d5c';
    ctx.fillRect(px + 4, py + 8, TILE - 8, 7);
    // A cog on the wall.
    ctx.strokeStyle = '#ffd257';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(cx, cy + 3, 6, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2 + 0.4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 6, cy + 3 + Math.sin(a) * 6);
      ctx.lineTo(cx + Math.cos(a) * 9, cy + 3 + Math.sin(a) * 9);
      ctx.stroke();
    }
  } else if (building.type === 'well') {
    ctx.fillStyle = '#9aa0a6';
    ctx.beginPath();
    ctx.arc(cx, cy + 4, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLOURS.water;
    ctx.beginPath();
    ctx.arc(cx, cy + 4, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 11, cy + 2);
    ctx.lineTo(cx - 11, py + 6);
    ctx.moveTo(cx + 11, cy + 2);
    ctx.lineTo(cx + 11, py + 6);
    ctx.moveTo(cx - 13, py + 7);
    ctx.lineTo(cx + 13, py + 7);
    ctx.stroke();
  }
  label(ctx, cx, py + TILE + 2, building.label.toUpperCase(), '#f2f7ea');
}

/** Goods on the ground, drawn as little piles with a count. */
function drawItems(ctx, colony) {
  const piles = new Map();
  for (const item of colony.items) {
    const key = `${item.kind}:${item.tx},${item.ty}`;
    piles.set(key, (piles.get(key) ?? 0) + 1);
  }
  for (const [key, count] of piles) {
    const [kind, pos] = key.split(':');
    const [tx, ty] = pos.split(',').map(Number);
    const { x, y } = tileCenter(tx, ty);
    if (kind === 'wood') {
      ctx.fillStyle = '#9a744a';
      ctx.fillRect(x - 9, y + 1, 18, 4);
      ctx.fillRect(x - 8, y - 4, 16, 4);
    } else if (kind === 'food') {
      ctx.fillStyle = COLOURS.cropRipe;
      ctx.beginPath();
      ctx.arc(x - 4, y + 2, 4.4, 0, Math.PI * 2);
      ctx.arc(x + 4, y + 2, 4.4, 0, Math.PI * 2);
      ctx.arc(x, y - 3, 4.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = COLOURS.rock;
      ctx.beginPath();
      ctx.moveTo(x - 7, y + 5);
      ctx.lineTo(x, y - 5);
      ctx.lineTo(x + 7, y + 5);
      ctx.closePath();
      ctx.fill();
    }
    if (count > 1) {
      ctx.font = '700 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      ctx.lineWidth = 3;
      const text = `×${count}`;
      ctx.strokeText(text, x + 11, y - 5);
      ctx.fillText(text, x + 11, y - 5);
    }
  }
}

function drawPlacementGhost(ctx, colony, hover) {
  const px = hover.tx * TILE;
  const py = MAP.top + hover.ty * TILE;
  const ok = colony.canPlaceAt(colony.placement, hover.tx, hover.ty);
  ctx.fillStyle = ok ? 'rgba(120, 255, 130, 0.35)' : 'rgba(255, 90, 70, 0.35)';
  ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = ok ? '#7dff82' : '#ff5a46';
  ctx.lineWidth = 2;
  ctx.strokeRect(px + 1, py + 1, TILE - 2, TILE - 2);
}

function drawColonist(ctx, colony, colonist) {
  const { x, y } = colonist;
  const bob = colonist.phase === 'travel' ? Math.sin(colony.elapsed * 14 + colonist.id * 2) * 1.2 : 0;
  // Shadow, then body and head.
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(x, y + 9, 8, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  if (colony.selected === colonist) {
    ctx.strokeStyle = '#ffd257';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y + 8, 13, 5.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = shirtColour(colonist.name);
  ctx.beginPath();
  ctx.roundRect(x - 5.5, y - 3 + bob, 11, 12, 4);
  ctx.fill();
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath();
  ctx.arc(x, y - 8 + bob, 5, 0, Math.PI * 2);
  ctx.fill();
  // A tool in hand while working: a little swinging line.
  if (colonist.phase === 'work') {
    const swing = Math.sin(colony.elapsed * 9 + colonist.id) * 0.7;
    ctx.strokeStyle = '#5a4028';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x + colonist.facing * 5, y + 1 + bob);
    ctx.lineTo(x + colonist.facing * (11 + swing * 3), y - 5 + swing * 4);
    ctx.stroke();
  }
  // Carried goods ride on the shoulder.
  if (colonist.carrying) {
    ctx.fillStyle = colonist.carrying === 'wood' ? '#9a744a'
      : colonist.carrying === 'food' ? COLOURS.cropRipe : COLOURS.rock;
    ctx.fillRect(x - 9, y - 13 + bob, 7, 6);
  }
  // Status marks: hunger shouts, sleep whispers.
  if (colonist.isStarving) {
    ctx.font = '900 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5a46';
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 3;
    ctx.strokeText('!', x + 11, y - 12 + bob);
    ctx.fillText('!', x + 11, y - 12 + bob);
  } else if (colonist.phase === 'rest') {
    ctx.font = '700 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#cfd8ff';
    ctx.fillText('Z z', x + 11, y - 12 + bob);
  }
  // Name, with the job in small type beneath it.
  ctx.textAlign = 'center';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.strokeStyle = 'rgba(0,0,0,0.72)';
  ctx.lineWidth = 3.5;
  ctx.strokeText(colonist.name, x, y - 17 + bob);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(colonist.name, x, y - 17 + bob);
  const job = colonist.jobLabel;
  ctx.font = '600 8.5px system-ui, sans-serif';
  ctx.lineWidth = 3;
  ctx.strokeText(job, x, y - 27 + bob);
  ctx.fillStyle = JOB_TAG_COLOURS[job] ?? '#a9bfa0';
  ctx.fillText(job, x, y - 27 + bob);
}

function drawNightTint(ctx, colony) {
  const t = colony.dayTime;
  let alpha = 0;
  if (t > 0.7) alpha = Math.min(0.34, (t - 0.7) * 1.6);
  if (t < 0.06) alpha = Math.max(0, 0.34 - t * 5);
  if (alpha <= 0) return;
  ctx.fillStyle = `rgba(16, 24, 64, ${alpha.toFixed(3)})`;
  ctx.fillRect(0, MAP.top, MAP.cols * TILE, MAP.rows * TILE);
  // The pod's door light cuts a small warm circle in the dark.
  const door = tileCenter(POD.x + 1, POD.y + POD.h);
  const glow = ctx.createRadialGradient(door.x, door.y, 4, door.x, door.y, 60);
  glow.addColorStop(0, 'rgba(255, 200, 90, 0.35)');
  glow.addColorStop(1, 'rgba(255, 200, 90, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(door.x - 60, door.y - 60, 120, 120);
}

/** A tiny labelled caption under a tile, readable at screenshot size. */
function label(ctx, cx, y, text, colour) {
  ctx.font = '700 8.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 3;
  ctx.strokeText(text, cx, y);
  ctx.fillStyle = colour;
  ctx.fillText(text, cx, y);
}

/** A slim progress bar with a dark trough. */
export function bar(ctx, x, y, w, h, ratio, fill) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, ratio)), h);
}
