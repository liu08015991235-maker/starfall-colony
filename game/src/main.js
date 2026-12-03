// STARFALL COLONY — boot and main loop. Owns the canvas, the clock and
// the wiring between clicks, keys, sound and the colony; every rule of
// the simulation lives in colony.js and its workers.

import { FIELD, HINT_BAR_TOP, MAP } from './config.js';
import { makeRandom } from './random.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { Colony, SCREEN_TITLE, SCREEN_WON, SCREEN_LOST } from './colony.js';
import { canAfford } from './buildings.js';
import { pixelToTile } from './terrain.js';
import { drawWorld } from './render.js';
import { drawHud, topBarButtons, buildMenuCards } from './hud.js';
import { drawTitleScreen, drawEndScreen, titleStartRect, endRestartRect } from './screens.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '1', 10);

// Live play is seeded from the clock; a staged shot is seeded from its URL
// so the frame is reproducible.
const rng = makeRandom(shotName ? (seedParam >>> 0) || 1 : (Date.now() % 2147483646) + 1);
const sound = new SoundBank();
let colony = new Colony(rng, sound);

// Exposed for local playtesting only: drive the colony from a script and
// read its state back. The game never reads this itself.
window.__starfall = { get colony() { return colony; }, sound };

/** Keep the canvas as large as the window allows at the field's aspect. */
function fitCanvas() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  const cssW = Math.floor(FIELD.width * scale);
  const cssH = Math.floor(FIELD.height * scale);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;
  canvas.width = Math.floor(FIELD.width * dpr);
  canvas.height = Math.floor(FIELD.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function toField(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * FIELD.width,
    y: ((clientY - rect.top) / rect.height) * FIELD.height,
  };
}

function inside(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

function restart() {
  colony = new Colony(makeRandom((Date.now() % 2147483646) + 1), sound);
  colony.startGame();
}

const input = new Input(canvas, toField);

input.onClick = (x, y, button) => {
  sound.unlock();
  if (colony.screen === SCREEN_TITLE) {
    if (button === 0 && inside(titleStartRect(), x, y)) colony.startGame();
    return;
  }
  if (colony.screen === SCREEN_WON || colony.screen === SCREEN_LOST) {
    if (button === 0 && inside(endRestartRect(), x, y)) restart();
    return;
  }
  if (button === 2) {
    // Right-click backs out of whatever the player was doing.
    colony.placement = null;
    colony.buildMenuOpen = false;
    colony.selected = null;
    return;
  }
  if (button !== 0) return;

  // Top bar first: pause, speeds, build, mute.
  for (const rect of topBarButtons()) {
    if (!inside(rect, x, y)) continue;
    if (rect.id === 'pause') colony.paused = !colony.paused;
    else if (rect.id === 'build') {
      colony.buildMenuOpen = !colony.buildMenuOpen;
      if (!colony.buildMenuOpen) colony.placement = null;
    } else if (rect.id === 'mute') sound.toggleMute();
    else if (rect.id.startsWith('speed')) {
      colony.speed = Number(rect.id.slice(5));
      colony.paused = false;
    }
    sound.click();
    return;
  }

  // The build menu: a card chooses what to place, anything else closes it.
  if (colony.buildMenuOpen) {
    for (const card of buildMenuCards()) {
      if (inside(card, x, y)) {
        colony.placement = card.id;
        colony.buildMenuOpen = false;
        sound.click();
        return;
      }
    }
    if (y >= MAP.top) colony.buildMenuOpen = false;
    return;
  }

  if (y < MAP.top || y >= HINT_BAR_TOP) return;
  const tile = pixelToTile(x, y);

  // Placing a building claims the click before selection does.
  if (colony.placement) {
    if (colony.tryPlace(colony.placement, tile.x, tile.y)
      && !canAfford(colony.placement, colony.resources)) {
      // Placed the last one the stores can pay for: put the hammer away.
      colony.placement = null;
    }
    return;
  }

  // Otherwise the click inspects: a colonist near the point, or nobody.
  let best = null;
  let bestDist = 16;
  for (const colonist of colony.colonists) {
    const d = Math.hypot(colonist.x - x, colonist.y - y);
    if (d < bestDist) { bestDist = d; best = colonist; }
  }
  colony.selected = best;
};

input.onKey = (key) => {
  sound.unlock();
  if (colony.screen === SCREEN_TITLE) {
    if (key === 'Enter') colony.startGame();
    return;
  }
  if (colony.screen === SCREEN_WON || colony.screen === SCREEN_LOST) {
    if (key === 'Enter') restart();
    return;
  }
  if (key === ' ') colony.paused = !colony.paused;
  else if (key === '1' || key === '2' || key === '3') {
    colony.speed = Number(key);
    colony.paused = false;
  } else if (key === 'b' || key === 'B') {
    colony.buildMenuOpen = !colony.buildMenuOpen;
    if (!colony.buildMenuOpen) colony.placement = null;
  } else if (key === 'm' || key === 'M') sound.toggleMute();
  else if (key === 'Escape') {
    colony.placement = null;
    colony.buildMenuOpen = false;
    colony.selected = null;
  }
};

function render() {
  const hover = colony.placement && input.mouse.inside
    ? pixelToTile(input.mouse.x, input.mouse.y)
    : null;
  drawWorld(ctx, colony, hover);
  drawHud(ctx, colony);
  if (colony.screen === SCREEN_TITLE) drawTitleScreen(ctx, colony);
  if (colony.screen === SCREEN_WON || colony.screen === SCREEN_LOST) drawEndScreen(ctx, colony);
}

let announcedScreen = '';
function announce() {
  if (colony.screen === announcedScreen) return;
  announcedScreen = colony.screen;
  status.textContent = colony.screen === SCREEN_TITLE
    ? 'Starfall Colony. Press Enter to start.'
    : colony.screen === SCREEN_WON
      ? `The colony thrives. Final score ${colony.endStats?.score ?? colony.score()}.`
      : colony.screen === SCREEN_LOST
        ? 'The colony has fallen.'
        : `Day ${colony.day}, ${colony.season}. Population ${colony.population}.`;
}

if (shotName) {
  // Staged scene: build it once, then hold the frame for the screenshot.
  stageShot(shotName, colony);
  const hold = () => {
    render();
    requestAnimationFrame(hold);
  };
  requestAnimationFrame(hold);
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (colony.screen === SCREEN_TITLE) colony.elapsed += dt; // the beacon blinks behind the title
    colony.update(dt);
    render();
    announce();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
