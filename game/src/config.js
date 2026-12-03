// Starfall Colony — every tuning number in one place: the stage, the
// clock, the seasons, what buildings cost and what colonists need.

export const FIELD = { width: 1280, height: 720 };

// The map is a tile grid under the HUD bar. One tile is 40 px square.
export const TILE = 40;
export const MAP = { cols: 32, rows: 16, top: 54 };
export const HINT_BAR_TOP = 694;

// The clock. One day lasts DAY_SECONDS at 1x speed; the last stretch of
// the day is night, when colonists go home to rest.
export const DAY_SECONDS = 36;
export const NIGHT_START = 0.76; // fraction of the day when dusk falls
export const SEASON_DAYS = 5;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const FINAL_DAY = 30;
export const TARGET_POPULATION = 12;

// The landing pod houses the first crew and stores everything.
export const POD_CAPACITY = 5;
export const STARTING_RESOURCES = { wood: 30, food: 24, stone: 0 };
export const STARTING_CREW = ['Ada', 'Bram', 'Cleo', 'Dario', 'Eska'];
export const ARRIVAL_NAMES = [
  'Fenn', 'Gia', 'Hugo', 'Ines', 'Joren', 'Kira', 'Liam',
  'Mira', 'Nils', 'Odile', 'Piotr', 'Rhea', 'Sten', 'Tova',
];

// Needs. Hunger and energy both run 0 (fine) to 100 (desperate).
export const NEEDS = {
  hungerPerDay: 88, // a colonist gets properly hungry once a day
  eatAtHunger: 72, // above this, a colonist walks to the pod to eat
  starveSeconds: 26, // this long at full hunger and a colonist gives up and leaves
  energyPerDay: 88, // a working day nearly empties the tank
  restAtEnergy: 18, // below this (or at night) a colonist goes to rest
  hungrySpeedFactor: 0.55, // hungry colonists drag their feet
};

// Work rates, in game-seconds per unit of effort.
export const WORK = {
  chopHitSeconds: 0.55,
  treeHits: 3,
  woodPerTree: 3,
  mineHitSeconds: 0.7,
  rockHits: 5,
  stonePerRock: 2,
  buildHitSeconds: 0.5,
  farmPlantSeconds: 2.2,
  farmTendSeconds: 1.6,
  farmGrowDays: 1.3, // crop growth, in days, outside Winter
  foodPerHarvest: 3,
  carrySpeed: 62, // px per second on foot
  walkSpeed: 58,
  lumberCampRadius: 4.5, // tiles
  lumberCampFactor: 1.6, // chopping speed near a lumber camp
  quarryRadius: 5, // tiles a quarry's miners will work
  workshopSpeedFactor: 1.25, // tools: everyone works this much faster
  wellRestFactor: 1.5, // resting near a well restores energy faster
};

// What each building costs, how much hammering raises it, and what it
// does. `houses` is bunks added; `score` is colony score on completion.
export const BUILDINGS = {
  hut: {
    label: 'Hut', cost: { wood: 10, stone: 0 }, buildHits: 10, houses: 2, score: 40,
    blurb: 'Bunks for +2 colonists',
  },
  farm: {
    label: 'Farm Plot', cost: { wood: 5, stone: 0 }, buildHits: 5, houses: 0, score: 15,
    blurb: 'Grows 3 food a harvest',
  },
  lumber: {
    label: 'Lumber Camp', cost: { wood: 15, stone: 0 }, buildHits: 12, houses: 0, score: 50,
    blurb: 'Chopping +60% nearby',
  },
  quarry: {
    label: 'Stone Quarry', cost: { wood: 20, stone: 0 }, buildHits: 14, houses: 0, score: 60,
    blurb: 'Unlocks stone mining',
  },
  workshop: {
    label: 'Workshop', cost: { wood: 15, stone: 10 }, buildHits: 16, houses: 0, score: 120,
    blurb: 'Tools: everyone 25% faster',
  },
  well: {
    label: 'Well', cost: { wood: 8, stone: 4 }, buildHits: 8, houses: 0, score: 45,
    blurb: 'Rest restores 50% faster',
  },
};
export const BUILD_ORDER = ['hut', 'farm', 'lumber', 'quarry', 'workshop', 'well'];

// Colony score: a little for everything the colony has become.
export const SCORE = {
  perColonist: 25,
  perDay: 10,
  perWood: 1,
  perFood: 2,
  perStone: 3,
};

// Season palettes: grass, tree canopy and the light over everything.
export const SEASON_LOOKS = {
  Spring: { grassA: '#69a84f', grassB: '#5f9c47', tree: '#3e7d32', treeDark: '#2f6126', tint: 'rgba(0,0,0,0)' },
  Summer: { grassA: '#5da244', grassB: '#52913c', tree: '#35702a', treeDark: '#28571f', tint: 'rgba(255,190,40,0.05)' },
  Autumn: { grassA: '#8f9a48', grassB: '#828f40', tree: '#b06a28', treeDark: '#8a4f1c', tint: 'rgba(120,60,0,0.06)' },
  Winter: { grassA: '#dfe9ec', grassB: '#cfdde2', tree: '#7d8a8c', treeDark: '#5d6a6c', tint: 'rgba(160,200,255,0.10)' },
};

export const COLOURS = {
  hudBar: 'rgba(16, 22, 18, 0.88)',
  panel: 'rgba(14, 20, 16, 0.94)',
  panelEdge: 'rgba(190, 230, 170, 0.45)',
  text: '#f2f7ea',
  dim: '#a9bfa0',
  accent: '#ffd257',
  danger: '#ff7a5c',
  water: '#3d7ea6',
  rock: '#8d9299',
  soil: '#7a5a38',
  crop: '#9edb5a',
  cropRipe: '#f4c542',
};
