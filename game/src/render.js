// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred, the
// margin filled with the backdrop colour.
import { MAP, REGION_NAMES, PALETTE, FONT } from './config.js';
import { regionAt } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const FIELD = { width: 1280, height: 720 };
const MAP_X = 60;
const MAP_Y = 84;
const CELL = MAP.cell;

const TILE_COLORS = {
  '.': PALETTE.floor,
  '#': PALETTE.wall,
  T: PALETTE.tree,
  '~': PALETTE.chasm,
  ',': PALETTE.dark,
  ':': PALETTE.cursed,
  '+': PALETTE.crack,
  '?': PALETTE.signpost,
  t: PALETTE.torch,
  o: PALETTE.rope,
  a: PALETTE.ward,
  '/': PALETTE.blade,
  '%': PALETTE.ration,
  '*': PALETTE.relic,
  '&': PALETTE.shrine,
  w: PALETTE.wolf,
  g: PALETTE.goat,
  B: PALETTE.beast,
  '@': PALETTE.player,
};

function tileChar(state, x, y) {
  const p = state.player;
  if (p.x === x && p.y === y) return '@';
  for (const m of state.monsters) {
    if (m.hp > 0 && m.x === x && m.y === y) return m.ch;
  }
  return state.grid[y][x];
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function text(value, x, y, size, color, align = 'left', bold = false) {
    context.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`;
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'top';
    context.fillText(value, x, y);
  }
  function panel(x, y, w, h) {
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, w, h);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x + 1, y + 1, w - 2, h - 2);
  }

  function drawMap(state) {
    // Ground.
    context.fillStyle = '#1d1812';
    context.fillRect(MAP_X - 4, MAP_Y - 4, MAP.width * CELL + 8, MAP.height * CELL + 8);
    context.font = `bold ${CELL - 4}px ${FONT}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    for (let y = 0; y < MAP.height; y += 1) {
      for (let x = 0; x < MAP.width; x += 1) {
        const ch = tileChar(state, x, y);
        let color = TILE_COLORS[ch] || PALETTE.floor;
        if (ch === '.') {
          // Darken floor inside the gated corridors so the gates read.
          color = state.grid[y][x] === '.' ? PALETTE.floor : color;
        }
        if (ch === '@') {
          context.fillStyle = '#3a2f14';
          context.fillRect(MAP_X + x * CELL, MAP_Y + y * CELL, CELL, CELL);
        }
        context.fillStyle = color;
        context.fillText(ch, MAP_X + x * CELL + CELL / 2, MAP_Y + y * CELL + CELL / 2 + 1);
      }
    }
    // Region numbers, small, in each region's corner.
    context.font = `11px ${FONT}`;
    context.textAlign = 'left';
    context.textBaseline = 'top';
    for (let n = 1; n <= 9; n += 1) {
      const col = (n - 1) % 3;
      const row = Math.floor((n - 1) / 3);
      context.fillStyle = 'rgba(239,232,216,0.55)';
      context.fillText(String(n), MAP_X + col * 20 * CELL + 4, MAP_Y + row * 10 * CELL + 3);
    }
  }

  function drawHud(state) {
    const p = state.player;
    const region = regionAt(p.x, p.y);
    const regionName = region === 0 ? 'the pass between regions' : `${REGION_NAMES[region - 1]} (region ${region} of 9)`;
    const gear = [...p.gear].join(', ') || 'none';
    text(`Seed ${state.seed}   ·   ${regionName}   ·   Turns ${p.turns}`, 60, 12, 16, PALETTE.text);
    text(`Quest: ${state.quest.title}`, 60, 34, 16, state.questDone ? PALETTE.good : PALETTE.text, 'left', true);
    text(`HP ${p.hp}/${p.maxHp}   ·   Gear: ${gear}   ·   Rations: ${p.rations}`, 60, 56, 15, PALETTE.muted);
    if (state.clueRead) {
      text(`Clue: ${state.clueText}`, 60, 648, 14, PALETTE.signpost);
    } else {
      text('Clue: not found yet — something in region 2 knows the way.', 60, 648, 14, PALETTE.muted);
    }
    if (state.passChanged && !state.won) {
      text('The pass has changed behind you — find the new way back.', 60, 668, 14, PALETTE.bad);
    }
    const log = state.log.slice(-2);
    context.font = `13px ${FONT}`;
    context.fillStyle = PALETTE.muted;
    context.textAlign = 'left';
    context.textBaseline = 'top';
    log.forEach((line, i) => context.fillText(line, 60, 688 + i * 16));
  }

  function drawTitle(state) {
    drawMap(state);
    panel(240, 150, 800, 420);
    text('WHEN THE MOUNTAIN CALLS', 640, 180, 40, PALETTE.text, 'center', true);
    text('an original ASCII roguelike  ·  nine regions, one @, one quest', 640, 232, 16, PALETTE.muted, 'center');
    text(`Quest: ${state.quest.title}`, 640, 282, 20, PALETTE.relic, 'center', true);
    text('Recover it, break it, or drive it out — then climb back down alive.', 640, 312, 15, PALETTE.text, 'center');
    text(`Seed ${state.seed}  ·  The clue waits in region 2  ·  Gear opens the way`, 640, 342, 15, PALETTE.muted, 'center');
    text('Move: arrows / WASD / HJKL    E: eat a ration    T: toss a ration at a wolf', 640, 392, 15, PALETTE.text, 'center');
    text('Bump a beast to fight it. Death ends the run. The pass changes behind you.', 640, 418, 15, PALETTE.text, 'center');
    text('Press Enter to climb', 640, 468, 20, PALETTE.good, 'center', true);
    text('An original game · plain canvas + JavaScript · no borrowed art', 640, 528, 13, PALETTE.muted, 'center');
  }

  function drawOver(state) {
    drawMap(state);
    panel(240, 170, 800, 380);
    if (state.outcome === 'win') {
      text('THE MOUNTAIN LETS YOU GO', 640, 200, 34, PALETTE.good, 'center', true);
    } else {
      text('THE MOUNTAIN KEEPS YOU', 640, 200, 34, PALETTE.bad, 'center', true);
    }
    text(state.outcomeText, 640, 256, 17, PALETTE.text, 'center');
    text(`Quest: ${state.quest.title}  ·  Turns: ${state.player.turns}  ·  Seed ${state.seed}`, 640, 300, 15, PALETTE.muted, 'center');
    text(`HP ${state.player.hp}/${state.player.maxHp}  ·  Gear carried: ${[...state.player.gear].join(', ') || 'none'}`, 640, 326, 15, PALETTE.muted, 'center');
    text('Press Enter to climb again', 640, 380, 20, PALETTE.good, 'center', true);
    text('An original game · plain canvas + JavaScript · no borrowed art', 640, 448, 13, PALETTE.muted, 'center');
  }

  function drawPaused() {
    panel(440, 280, 400, 140);
    text('PAUSED', 640, 310, 30, PALETTE.text, 'center', true);
    text('Press P to carry on', 640, 356, 16, PALETTE.muted, 'center');
  }

  function draw(state, screen) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) drawTitle(state);
    else if (screen === SCREEN_OVER) drawOver(state);
    else {
      drawMap(state);
      drawHud(state);
      if (screen === SCREEN_PAUSED) drawPaused();
    }
  }

  return { draw };
}
