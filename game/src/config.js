// Wreckyard — a physics sandbox. Shared constants: the world size, the
// materials, the toolbar and the goals. One file, one job: numbers only,
// so the rest of the game can be tuned without touching its logic.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const GROUND_Y = 668;
export const GRAVITY = 1500;
export const STEP = 1 / 120;
export const MAX_BODIES = 220;

// Materials: what a part is made of decides its colour, its weight and how
// bouncy it is. inv is inverse mass (0 = nailed down, smaller = heavier).
export const MATS = {
  wood:   { fill: '#b07a3e', edge: '#7d5426', line: '#8a5f2c', inv: 1.0, bounce: 0.15 },
  metal:  { fill: '#9aa7b5', edge: '#5d6b7a', line: '#6e7d8d', inv: 0.7, bounce: 0.25 },
  rubber: { fill: '#e2483d', edge: '#8f1f18', line: '#c23a31', inv: 1.0, bounce: 0.55 },
  stone:  { fill: '#8d8d96', edge: '#55555e', line: '#6f6f78', inv: 0.45, bounce: 0.08 },
  gold:   { fill: '#f5b81e', edge: '#a86f00', line: '#d99a06', inv: 0.9, bounce: 0.35 },
  ice:    { fill: '#a8d8e8', edge: '#5d93a8', line: '#7fb8cc', inv: 1.0, bounce: 0.45 },
};

// The tools on the top toolbar, in order. key selects it, label is drawn.
export const TOOLS = [
  { id: 'box',     key: '1', label: 'Box',     hint: 'Click to drop a crate' },
  { id: 'plank',   key: '2', label: 'Plank',   hint: 'Drag to lay a plank' },
  { id: 'ball',    key: '3', label: 'Ball',    hint: 'Click to drop a ball' },
  { id: 'bomb',    key: '4', label: 'Bomb',    hint: 'Click to blow things up' },
  { id: 'wrecker', key: '5', label: 'Wrecker', hint: 'Click to hang a wrecking ball' },
  { id: 'drag',    key: '6', label: 'Drag',    hint: 'Grab and throw parts' },
  { id: 'erase',   key: '7', label: 'Erase',   hint: 'Click a part to remove it' },
];

// The preset builds on the right of the toolbar.
export const PRESETS = [
  { id: 'tower',    label: 'Tower' },
  { id: 'dominoes', label: 'Dominoes' },
  { id: 'bridge',   label: 'Bridge' },
  { id: 'catapult', label: 'Catapult' },
  { id: 'clear',    label: 'Clear' },
];

export const TOOLBAR_H = 56;
export const GOAL_STAR_POINTS = 100;
export const GOAL_BASKET_POINTS = 50;
