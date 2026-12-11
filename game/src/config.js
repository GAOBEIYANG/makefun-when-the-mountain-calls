// Every tuning number, name and colour in one place. The map is a fixed
// 58x28 grid of cells; the renderer scales the 1280x720 playfield to the
// window, so no rule below depends on the screen size.
export const MAP = { width: 58, height: 28, cell: 20 };

// Nine regions in a 3x3 grid. Region rects are 18 wide and 8 high, split by
// 2-wide wall bands; region numbers run left to right, top to bottom.
export const REGION_W = 18;
export const REGION_H = 8;
export const GAP = 2;

export const REGION_NAMES = [
  'Pine Gate', "Shepherds' Rest", 'Mist Hollow',
  'Stone Steps', 'Wind Gap', 'The Tarn',
  'High Pasture', 'Crumbling Stair', 'The Summit',
];

export const PLAYER = { hp: 20, damage: 3, bladeDamage: 6, rationHeal: 6 };

export const MONSTER = {
  wolf: { ch: 'w', hp: 6, atk: 2, chase: 5 },
  goat: { ch: 'g', hp: 4, atk: 1, chase: 0 },
  beast: { ch: 'B', hp: 18, atk: 4, chase: 7 },
};

export const QUESTS = {
  relic: { title: 'Recover the Sunken Bell', target: 'the Sunken Bell', gear: null },
  curse: { title: 'Break the White Curse', target: 'the frost shrine', gear: 'ward' },
  beast: { title: 'Drive out the Grey Beast', target: 'the Grey Beast', gear: 'blade' },
};

export const GEAR_NAMES = { torch: 'torch', rope: 'rope', ward: 'ward', blade: 'blade' };

export const PALETTE = {
  backdrop: '#14100c',
  floor: '#7a6f5e',
  floorDim: '#57503f',
  wall: '#9c8a6a',
  tree: '#5d7a4a',
  chasm: '#4a7a9c',
  dark: '#454550',
  cursed: '#9c6a9c',
  crack: '#c9a227',
  signpost: '#e8d27a',
  torch: '#ff9c3f',
  rope: '#c9b18a',
  ward: '#7ad9e8',
  blade: '#e8e8e8',
  ration: '#7ac95d',
  relic: '#ffd94d',
  shrine: '#b48ae8',
  wolf: '#c9c9c9',
  goat: '#a8b89a',
  beast: '#e5534b',
  player: '#ffd94d',
  text: '#efe8d8',
  muted: '#9a8f7a',
  panel: '#241d15',
  panelEdge: '#6b5b3e',
  good: '#7ac95d',
  bad: '#e5534b',
};

export const FONT = '"Courier New", Courier, monospace';
export const BEST_KEY = 'when-the-mountain-calls.best';
