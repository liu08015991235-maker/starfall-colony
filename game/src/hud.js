// The heads-up display: a top bar with the colony's stores counted out,
// the day and season, population and score, and the time controls. Below
// it, the build menu slides over the map, a card inspects the selected
// colonist, and toasts carry the colony's news.

import { BUILD_ORDER, BUILDINGS, COLOURS, FIELD, HINT_BAR_TOP, MAP } from './config.js';
import { bar } from './render.js';
import { canAfford } from './buildings.js';

// Top-bar button geometry, shared by the drawing and the click tests.
export function topBarButtons() {
  const y = 11;
  const h = 32;
  return [
    { id: 'pause', x: 848, y, w: 32, h, label: '❚❚' },
    { id: 'speed1', x: 884, y, w: 32, h, label: '1×' },
    { id: 'speed2', x: 920, y, w: 32, h, label: '2×' },
    { id: 'speed3', x: 956, y, w: 32, h, label: '3×' },
    { id: 'build', x: 1004, y, w: 92, h, label: '⚒ BUILD' },
    { id: 'mute', x: 1104, y, w: 32, h, label: '♪' },
  ];
}

const MENU_TOP = HINT_BAR_TOP - 136;

/** Build-menu card geometry, shared by the drawing and the click tests. */
export function buildMenuCards() {
  return BUILD_ORDER.map((type, i) => ({
    id: type, x: 12 + i * 204, y: MENU_TOP + 24, w: 196, h: 100,
  }));
}

export function drawHud(ctx, colony) {
  drawTopBar(ctx, colony);
  drawToasts(ctx, colony);
  if (colony.buildMenuOpen) drawBuildMenu(ctx, colony);
  if (colony.selected) drawInfoCard(ctx, colony.selected);
  drawHintBar(ctx, colony);
}

function drawTopBar(ctx, colony) {
  ctx.fillStyle = COLOURS.hudBar;
  ctx.fillRect(0, 0, FIELD.width, MAP.top);
  ctx.strokeStyle = COLOURS.panelEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, MAP.top - 0.5);
  ctx.lineTo(FIELD.width, MAP.top - 0.5);
  ctx.stroke();

  // The stores, counted: wood, food, stone.
  chip(ctx, 10, 'WOOD', colony.resources.wood, '#9a744a');
  chip(ctx, 122, 'FOOD', colony.resources.food, colony.resources.food === 0 ? COLOURS.danger : '#9edb5a');
  chip(ctx, 234, 'STONE', colony.resources.stone, '#c9ced6');
  chip(ctx, 346, 'POP', `${colony.population}/${colony.capacity()}`, '#7ec8ff');
  chip(ctx, 458, 'SCORE', colony.score(), '#ffd257');

  // Day and season, centre stage, with the sun's progress under it.
  ctx.textAlign = 'center';
  ctx.fillStyle = COLOURS.text;
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillText(`DAY ${colony.day} · ${colony.season.toUpperCase()}`, 712, 27);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(622, 36, 180, 6);
  ctx.fillStyle = colony.isNight() ? '#7d94d9' : '#ffd257';
  ctx.fillRect(622, 36, 180 * Math.min(1, colony.dayTime), 6);

  // Time controls and the build button.
  for (const button of topBarButtons()) {
    const active = (button.id === 'pause' && colony.paused)
      || (button.id === `speed${colony.speed}` && !colony.paused)
      || (button.id === 'build' && (colony.buildMenuOpen || colony.placement))
      || (button.id === 'mute' && colony.sound.muted);
    ctx.fillStyle = active ? 'rgba(255,210,87,0.28)' : 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.roundRect(button.x, button.y, button.w, button.h, 6);
    ctx.fill();
    ctx.strokeStyle = active ? COLOURS.accent : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = COLOURS.text;
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(button.label, button.x + button.w / 2, button.y + 21);
  }
}

/** One resource chip: a colour swatch, a name, and the count, big. */
function chip(ctx, x, label, value, colour) {
  ctx.fillStyle = colour;
  ctx.fillRect(x, 12, 10, 10);
  ctx.fillStyle = COLOURS.dim;
  ctx.font = '700 10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 15, 21);
  ctx.fillStyle = COLOURS.text;
  ctx.font = '700 23px system-ui, sans-serif';
  ctx.fillText(String(value), x, 46);
}

function drawToasts(ctx, colony) {
  ctx.textAlign = 'center';
  let y = MAP.top + 24;
  for (const toast of colony.toasts) {
    ctx.font = '600 13.5px system-ui, sans-serif';
    const w = ctx.measureText(toast.text).width + 28;
    ctx.fillStyle = 'rgba(10, 14, 11, 0.82)';
    ctx.beginPath();
    ctx.roundRect(FIELD.width / 2 - w / 2, y - 15, w, 22, 11);
    ctx.fill();
    ctx.fillStyle = toast.color;
    ctx.fillText(toast.text, FIELD.width / 2, y);
    y += 27;
  }
}

function drawBuildMenu(ctx, colony) {
  ctx.fillStyle = COLOURS.panel;
  ctx.fillRect(0, MENU_TOP, FIELD.width, HINT_BAR_TOP - MENU_TOP);
  ctx.strokeStyle = COLOURS.panelEdge;
  ctx.beginPath();
  ctx.moveTo(0, MENU_TOP + 0.5);
  ctx.lineTo(FIELD.width, MENU_TOP + 0.5);
  ctx.stroke();
  ctx.fillStyle = COLOURS.text;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('BUILD — pick a building, then click a tile of grass', 14, MENU_TOP + 17);
  ctx.fillStyle = COLOURS.dim;
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('Quarries must sit near rocks · Esc closes', FIELD.width - 14, MENU_TOP + 17);

  for (const card of buildMenuCards()) {
    const def = BUILDINGS[card.id];
    const affordable = canAfford(card.id, colony.resources);
    const chosen = colony.placement === card.id;
    ctx.fillStyle = chosen ? 'rgba(255,210,87,0.20)' : 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.roundRect(card.x, card.y, card.w, card.h, 8);
    ctx.fill();
    ctx.strokeStyle = chosen ? COLOURS.accent : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = chosen ? 2 : 1;
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = COLOURS.text;
    ctx.font = '700 15.5px system-ui, sans-serif';
    ctx.fillText(def.label, card.x + 10, card.y + 22);
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillStyle = affordable ? '#ffd9a0' : COLOURS.danger;
    const stone = def.cost.stone > 0 ? ` · Stone ${def.cost.stone}` : '';
    ctx.fillText(`Wood ${def.cost.wood}${stone}`, card.x + 10, card.y + 42);
    ctx.fillStyle = COLOURS.dim;
    ctx.font = '12px system-ui, sans-serif';
    wrapText(ctx, def.blurb, card.x + 10, card.y + 62, card.w - 20, 15);
    if (def.houses > 0) {
      ctx.fillStyle = '#7ec8ff';
      ctx.font = '600 11.5px system-ui, sans-serif';
      ctx.fillText(`Houses +${def.houses}`, card.x + 10, card.y + 92);
    }
  }
}

/** The clicked colonist, up close: job, belly and battery. */
function drawInfoCard(ctx, colonist) {
  const w = 232;
  const x = FIELD.width - w - 10;
  const y = MAP.top + 10;
  const h = 118;
  ctx.fillStyle = COLOURS.panel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = COLOURS.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = COLOURS.text;
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText(colonist.name, x + 12, y + 25);
  ctx.font = '600 12.5px system-ui, sans-serif';
  ctx.fillStyle = COLOURS.dim;
  const carrying = colonist.carrying ? ` · carrying ${colonist.carrying}` : '';
  ctx.fillText(`Job: ${colonist.jobLabel}${carrying}`, x + 12, y + 45);
  ctx.font = '700 10.5px system-ui, sans-serif';
  ctx.fillStyle = COLOURS.dim;
  ctx.fillText('HUNGER', x + 12, y + 64);
  bar(ctx, x + 66, y + 56, w - 80, 9, colonist.hunger / 100, colonist.isStarving ? COLOURS.danger : '#ff9d5c');
  ctx.fillText('ENERGY', x + 12, y + 86);
  bar(ctx, x + 66, y + 78, w - 80, 9, colonist.energy / 100, '#7ec8ff');
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillStyle = colonist.isStarving ? COLOURS.danger : COLOURS.dim;
  const status = colonist.isStarving ? 'STARVING — needs food now!'
    : colonist.phase === 'rest' ? 'Resting'
      : colonist.phase === 'eat' ? 'Eating'
        : colonist.task ? 'Working' : 'Idle';
  ctx.fillText(status, x + 12, y + 106);
}

function drawHintBar(ctx, colony) {
  ctx.fillStyle = COLOURS.hudBar;
  ctx.fillRect(0, HINT_BAR_TOP, FIELD.width, FIELD.height - HINT_BAR_TOP);
  ctx.fillStyle = COLOURS.dim;
  ctx.font = '600 12.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  let hint = 'Click a colonist to inspect · B or ⚒ BUILD to build · Space pauses · 1/2/3 set speed';
  if (colony.placement) {
    const def = BUILDINGS[colony.placement];
    hint = `Placing: ${def.label} (Wood ${def.cost.wood}${def.cost.stone ? ` · Stone ${def.cost.stone}` : ''}) — click a grass tile. Right-click or Esc cancels.`;
  } else if (colony.selected) {
    hint = `${colony.selected.name} selected — ${colony.selected.jobLabel}. Click empty ground to deselect.`;
  }
  ctx.fillText(hint, FIELD.width / 2, HINT_BAR_TOP + 17);
}

/** Greedy word wrap for the build cards' one-line blurbs. */
function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, x, yy);
}
