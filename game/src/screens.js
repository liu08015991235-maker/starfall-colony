// The title and the two endings. The title sells the game in one line
// and teaches the controls; the endings read out what the colony became.

import { COLOURS, FIELD, TARGET_POPULATION, FINAL_DAY } from './config.js';
import { SCREEN_WON } from './colony.js';

export function titleStartRect() {
  return { x: FIELD.width / 2 - 110, y: 468, w: 220, h: 52 };
}

export function endRestartRect() {
  return { x: FIELD.width / 2 - 110, y: 452, w: 220, h: 50 };
}

function veil(ctx) {
  ctx.fillStyle = 'rgba(8, 12, 9, 0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
}

function panel(ctx, w, h) {
  const x = FIELD.width / 2 - w / 2;
  const y = FIELD.height / 2 - h / 2;
  ctx.fillStyle = COLOURS.panel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = COLOURS.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  return { x, y, w, h };
}

function button(ctx, rect, text) {
  ctx.fillStyle = 'rgba(255,210,87,0.92)';
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 10);
  ctx.fill();
  ctx.fillStyle = '#231a04';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, rect.x + rect.w / 2, rect.y + rect.h / 2 + 7);
}

export function drawTitleScreen(ctx, colony) {
  veil(ctx);
  const box = panel(ctx, 640, 470);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLOURS.accent;
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText('STARFALL COLONY', FIELD.width / 2, box.y + 78);
  ctx.fillStyle = COLOURS.text;
  ctx.font = '600 16.5px system-ui, sans-serif';
  wrapCentre(ctx, 'A landing pod, five souls and an alien meadow. Chop, farm and build your way to a thriving colony of 12 — before hunger and winter decide for you.', FIELD.width / 2, box.y + 116, 560, 23);

  ctx.font = '600 14.5px system-ui, sans-serif';
  ctx.fillStyle = COLOURS.dim;
  const lines = [
    'Your colonists work on their own — your job is what to build, and where.',
    'Trees become wood, wood becomes buildings, farms become food.',
    'Stone from a quarry unlocks the Workshop: tools make everyone faster.',
    'Colonists eat every day and sleep every night. An empty store starves them out.',
    `Reach population ${TARGET_POPULATION}, or survive to Day ${FINAL_DAY}, and the colony thrives.`,
  ];
  let y = box.y + 196;
  for (const line of lines) {
    ctx.fillText(line, FIELD.width / 2, y);
    y += 24;
  }
  ctx.fillStyle = COLOURS.text;
  ctx.font = '700 13.5px system-ui, sans-serif';
  ctx.fillText('Mouse: build & inspect · Space: pause · 1/2/3: speed · B: build menu · M: mute', FIELD.width / 2, box.y + 336);
  button(ctx, titleStartRect(), 'START COLONY');
  ctx.fillStyle = COLOURS.dim;
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText('or press Enter', FIELD.width / 2, box.y + 446);
}

export function drawEndScreen(ctx, colony) {
  veil(ctx);
  const won = colony.screen === SCREEN_WON;
  const box = panel(ctx, 560, 400);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#9edb5a' : COLOURS.danger;
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText(won ? 'A THRIVING COLONY' : 'THE COLONY HAS FALLEN', FIELD.width / 2, box.y + 74);
  ctx.fillStyle = COLOURS.dim;
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText(
    won ? 'The meadow is a home now. Fires are lit, and the pod light stays on for travellers.'
      : 'The pod stands empty on the meadow. The grass takes the clearings back.',
    FIELD.width / 2, box.y + 104,
  );
  const stats = colony.endStats ?? { days: colony.day, population: colony.population, peakPopulation: colony.peakPopulation, buildings: 0, score: colony.score() };
  const rows = [
    ['Days survived', stats.days],
    ['Population at the end', stats.population],
    ['Largest population', stats.peakPopulation],
    ['Buildings raised', stats.buildings],
    ['Final colony score', stats.score],
  ];
  let y = box.y + 152;
  ctx.font = '600 16px system-ui, sans-serif';
  for (const [label, value] of rows) {
    ctx.textAlign = 'right';
    ctx.fillStyle = COLOURS.dim;
    ctx.fillText(label, FIELD.width / 2 - 14, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = COLOURS.text;
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText(String(value), FIELD.width / 2 + 14, y);
    ctx.font = '600 16px system-ui, sans-serif';
    y += 30;
  }
  button(ctx, endRestartRect(), 'PLAY AGAIN');
}

/** Centre-aligned word wrap for the title pitch. */
function wrapCentre(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, cx, yy);
      line = word;
      yy += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, cx, yy);
}
