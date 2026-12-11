// The screenshot scenes behind ?shot=start|play|return|end. Each one plays
// the real rules forward from a fresh world, steered by a simple autopilot
// (breadth-first paths to the next objective, fight what stands on the
// path, eat when hurt), so the frame is what a real climb looks like and
// the same seed always gives the same frame.
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { regionAt } from './world.js';

const DIRS = [[0, -1], [0, 1], [-1, 0], [1, 0]];

/** Walk to (tx, ty). The path is picked once and followed step by step —
 * recomputing it every turn lets a chasing wolf flip-flop the route — and a
 * monster standing on the next step is lured off with a ration, or fought.
 */
function goTo(world, tx, ty, maxSteps = 600, allowToss = true) {
  let path = null;
  let pi = 0;
  for (let i = 0; i < maxSteps; i += 1) {
    const s = world.state;
    if (s.dead || s.won) return false;
    if (s.player.x === tx && s.player.y === ty) return true;
    if (s.player.hp <= 12 && s.player.rations > 0) world.step({ type: 'eat' });
    if (!path || pi >= path.length) {
      path = world.findPath(s.player.x, s.player.y, tx, ty, true)
        || world.findPath(s.player.x, s.player.y, tx, ty, false);
      pi = 0;
      if (!path || path.length === 0) return false;
    }
    const [dx, dy] = path[pi];
    const nx = s.player.x + dx;
    const ny = s.player.y + dy;
    const foe = world.monsterAt(nx, ny);
    if (foe) {
      if (allowToss && foe.kind === 'wolf' && foe.lured === 0 && s.player.rations > 0) {
        world.step({ type: 'toss' });
        continue;
      }
      let guard = 0;
      while (foe.hp > 0 && !world.state.dead && guard < 12) {
        world.step({ type: 'move', dx, dy });
        guard += 1;
        if (world.state.player.x === nx && world.state.player.y === ny) break;
      }
      if (world.state.dead) return false;
      continue;
    }
    const ox = s.player.x;
    const oy = s.player.y;
    world.step({ type: 'move', dx, dy });
    if (s.player.x === ox && s.player.y === oy) {
      // The way changed underfoot; pick a fresh path.
      path = null;
      continue;
    }
    pi += 1;
  }
  const s = world.state;
  return s.player.x === tx && s.player.y === ty;
}

/** Walk to a tile next to (tx, ty) and stop there. */
function goAdjacent(world, tx, ty, allowToss = true) {
  const s = world.state;
  let best = null;
  for (const [dx, dy] of DIRS) {
    const nx = tx + dx;
    const ny = ty + dy;
    if (world.blockedReason(nx, ny)) continue;
    if (world.monsterAt(nx, ny)) continue;
    const path = world.findPath(s.player.x, s.player.y, nx, ny);
    if (path && (best === null || path.length < best.path.length)) best = { path, x: nx, y: ny };
  }
  if (!best) return false;
  return goTo(world, best.x, best.y, 600, allowToss);
}

/** A living wolf standing next to the player, if any. */
function adjacentWolf(world) {
  const p = world.state.player;
  for (const m of world.state.monsters) {
    if (m.hp > 0 && m.kind === 'wolf' && Math.abs(m.x - p.x) + Math.abs(m.y - p.y) === 1) return m;
  }
  return null;
}

/** Stand still until a wolf closes in on the player. */
function waitForWolf(world, maxWaits = 14) {
  for (let i = 0; i < maxWaits; i += 1) {
    if (adjacentWolf(world)) return true;
    if (world.state.dead || world.state.won) return false;
    world.step({ type: 'wait' });
  }
  return !!adjacentWolf(world);
}

/** Walk to a few steps from the nearest wolf, then let it come to you. */
function approachWolf(world) {
  const wolf = nearestWolf(world);
  if (!wolf) return false;
  const s = world.state;
  const path = world.findPath(s.player.x, s.player.y, wolf.x, wolf.y, false);
  if (!path || path.length < 2) return false;
  // Stop three steps short of the wolf and wait: it hunts, you hold.
  const stop = Math.max(0, path.length - 4);
  let x = s.player.x;
  let y = s.player.y;
  for (let i = 0; i < stop; i += 1) { x += path[i][0]; y += path[i][1]; }
  goTo(world, x, y, 600, false);
  return waitForWolf(world, 14);
}
function nearestWolf(world) {
  const p = world.state.player;
  let wolf = null;
  let wolfD = Infinity;
  for (const m of world.state.monsters) {
    if (m.hp <= 0 || m.kind !== 'wolf') continue;
    if (regionAt(m.x, m.y) === 9) continue;
    const d = Math.abs(m.x - p.x) + Math.abs(m.y - p.y);
    if (d < wolfD) { wolf = m; wolfD = d; }
  }
  if (!wolf) {
    for (const m of world.state.monsters) {
      if (m.hp <= 0 || m.kind !== 'wolf') continue;
      const d = Math.abs(m.x - p.x) + Math.abs(m.y - p.y);
      if (d < wolfD) { wolf = m; wolfD = d; }
    }
  }
  return wolf;
}

/** Read the signpost, then pick up the route gear and the quest's gear. */
function gearUp(world) {
  const s = world.state;
  goTo(world, s.signpost.x, s.signpost.y);
  for (const kind of [s.routeGear, s.quest.gear].filter(Boolean)) {
    const it = s.items.find((i) => i.kind === kind);
    if (it) goTo(world, it.x, it.y);
  }
  // Carry food for the way back: pick up every ration on the mountain.
  let ration = s.items.find((i) => i.kind === 'ration');
  while (ration) {
    if (!goTo(world, ration.x, ration.y)) break;
    ration = s.items.find((i) => i.kind === 'ration');
  }
}

/** Finish the quest: take the relic, break the curse, or kill the beast. */
function doQuest(world) {
  const s = world.state;
  // Eat up to full health before the Summit: whatever waits up there hits hard.
  while (s.player.hp < s.player.maxHp && s.player.rations > 0) world.step({ type: 'eat' });
  if (s.questType === 'beast') {
    const beast = s.monsters.find((m) => m.kind === 'beast' && m.hp > 0);
    if (!beast) return s.questDone;
    // Eat up to full health first: the beast hits hard, and the fight
    // takes three swings.
    while (s.player.hp < s.player.maxHp && s.player.rations > 0) world.step({ type: 'eat' });
    goAdjacent(world, beast.x, beast.y);
    let guard = 0;
    while (beast.hp > 0 && !s.dead && guard < 20) {
      guard += 1;
      const p = s.player;
      if (Math.abs(beast.x - p.x) + Math.abs(beast.y - p.y) === 1) {
        world.step({ type: 'move', dx: beast.x - p.x, dy: beast.y - p.y });
      } else {
        goAdjacent(world, beast.x, beast.y);
      }
      if (s.player.hp <= 10 && s.player.rations > 0) world.step({ type: 'eat' });
    }
    return s.questDone;
  }
  const kind = s.questType === 'relic' ? 'relic' : 'shrine';
  const it = s.items.find((i) => i.kind === kind);
  if (!it) return s.questDone;
  goTo(world, it.x, it.y);
  return s.questDone;
}

/**
 * Set `world` to the named scene (start, play, return or end; any other name
 * is start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  const s = world.state;
  if (name === 'play') {
    // Climb only as far as the route gear: the encounter should happen
    // mid-journey, not on the Summit. Then stop beside the nearest wolf
    // outside region 9, with the choice still open — fight it, or lure
    // it away with a ration.
    const s2 = world.state;
    goTo(world, s2.signpost.x, s2.signpost.y);
    const routeItem = s2.items.find((i) => i.kind === s2.routeGear);
    if (routeItem) goTo(world, routeItem.x, routeItem.y);
    // Carry one ration, so the choice the shot shows is a real one: fight
    // the wolf, or toss the ration and lure it off.
    if (s2.player.rations === 0) {
      const ration = s2.items.find((i) => i.kind === 'ration');
      if (ration) goTo(world, ration.x, ration.y);
    }
    // Stop beside a living wolf, with the choice still open — fight it, or
    // lure it away with a ration. Wolves move, so walk close and let one
    // come to you; never toss on the approach, or the wolf pads off and
    // the encounter is gone from the frame.
    for (let attempt = 0; attempt < 3 && !adjacentWolf(world); attempt += 1) {
      if (!approachWolf(world)) break;
    }
    if (adjacentWolf(world)) {
      world.log('A wolf blocks the way. Bump it to fight — or press T to toss a ration and lure it off.');
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'return' || name === 'end') {
    gearUp(world);
    doQuest(world);
    if (s.dead) return { screen: SCREEN_OVER };
    if (name === 'return') {
      // Walk back through the changed pass, then stop: the rubble where the
      // door was, the open crack, and the red banner all show. goTo handles
      // wolves on the way and keeps the path honest step by step.
      goTo(world, s.startX, s.startY, 22);
      return { screen: SCREEN_PLAY };
    }
    // End: climb all the way home.
    goTo(world, s.startX, s.startY, 900);
    return { screen: s.won ? SCREEN_OVER : SCREEN_PLAY };
  }
  return { screen: SCREEN_TITLE };
}
