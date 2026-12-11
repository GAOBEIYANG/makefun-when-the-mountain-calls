// The mountain: a seeded pass of nine connected regions, one @ adventurer,
// one quest per seed, gear that gates danger, and a pass that changes
// behind you once the quest is done. Turn-based: every player action is one
// turn, then each monster takes its step.
import { MAP, REGION_W, REGION_H, REGION_NAMES, PLAYER, MONSTER, QUESTS } from './config.js';
import { createRandom } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_QUEST = 4;
export const EVENT_PASS = 8;
export const EVENT_WIN = 16;

const DIRS = [[0, -1], [0, 1], [-1, 0], [1, 0]];

function regionCol(x) {
  if (x < 18) return 0;
  if (x < 20) return -1;
  if (x < 38) return 1;
  if (x < 40) return -1;
  return 2;
}
function regionRow(y) {
  if (y < 8) return 0;
  if (y < 10) return -1;
  if (y < 18) return 1;
  if (y < 20) return -1;
  return 2;
}
export function regionAt(x, y) {
  const c = regionCol(x);
  const r = regionRow(y);
  if (c === -1 || r === -1) return 0;
  return r * 3 + c + 1;
}
function regionRect(n) {
  const i = n - 1;
  const col = i % 3;
  const row = Math.floor(i / 3);
  return { x0: col * 20, y0: row * 10, x1: col * 20 + 17, y1: row * 10 + 7 };
}
function shuffle(random, list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function createWorld(seed) {
  const state = {};
  let grid = [];
  let random = createRandom(seed);

  function reset() {
    // The same seed always builds the same mountain: re-seed first.
    random = createRandom(seed);
    // The seed fixes the quest, the route the clue names, and every
    // placement below, so the same seed always builds the same mountain.
    const questKeys = ['relic', 'curse', 'beast'];
    const questType = questKeys[Math.floor(random() * 3)];
    const route = random() < 0.5 ? 'dark' : 'chasm';
    const quest = QUESTS[questType];

    grid = [];
    for (let y = 0; y < MAP.height; y += 1) {
      const row = [];
      for (let x = 0; x < MAP.width; x += 1) row.push('.');
      grid.push(row);
    }
    // Border walls.
    for (let x = 0; x < MAP.width; x += 1) { grid[0][x] = '#'; grid[MAP.height - 1][x] = '#'; }
    for (let y = 0; y < MAP.height; y += 1) { grid[y][0] = '#'; grid[y][MAP.width - 1] = '#'; }
    // Region separator walls: the 2-wide bands between regions.
    for (let y = 1; y < MAP.height - 1; y += 1) {
      grid[y][18] = '#'; grid[y][19] = '#'; grid[y][38] = '#'; grid[y][39] = '#';
    }
    for (let x = 1; x < MAP.width - 1; x += 1) {
      grid[8][x] = '#'; grid[9][x] = '#'; grid[18][x] = '#'; grid[19][x] = '#';
    }

    // Doors between neighbouring regions. Each door is the one opening in
    // its wall band; the two gated doors are the only ways into region 9.
    const doors = [];
    function carveVerticalDoor(col, row, kind) {
      // Between region (row, col) and (row, col+1): the x=18/19 or 38/39 band.
      const bandX = col === 0 ? 18 : 38;
      const y = row * 10 + 1 + Math.floor(random() * 6);
      const ch = kind === 'dark' ? ',' : '.';
      grid[y][bandX] = ch; grid[y][bandX + 1] = ch;
      doors.push({ kind, tiles: [[bandX, y], [bandX + 1, y]], regions: [row * 3 + col + 1, row * 3 + col + 2] });
      return y;
    }
    function carveHorizontalDoor(col, row, kind) {
      // Between region (row, col) and (row+1, col): the y=8/9 or 18/19 band.
      const bandY = row === 0 ? 8 : 18;
      const x = col * 20 + 1 + Math.floor(random() * 16);
      const ch = kind === 'chasm' ? '~' : '.';
      grid[bandY][x] = ch; grid[bandY + 1][x] = ch;
      doors.push({ kind, tiles: [[x, bandY], [x, bandY + 1]], regions: [row * 3 + col + 1, (row + 1) * 3 + col + 1] });
      return x;
    }
    carveVerticalDoor(0, 0, 'plain');
    carveVerticalDoor(1, 0, 'plain');
    carveVerticalDoor(0, 1, 'plain');
    carveVerticalDoor(1, 1, 'plain');
    carveVerticalDoor(0, 2, 'plain');
    const darkDoorY = carveVerticalDoor(1, 2, 'dark'); // regions 8 <-> 9
    carveHorizontalDoor(0, 0, 'plain');
    carveHorizontalDoor(1, 0, 'plain');
    carveHorizontalDoor(2, 0, 'plain');
    carveHorizontalDoor(0, 1, 'plain');
    carveHorizontalDoor(1, 1, 'plain');
    carveHorizontalDoor(2, 1, 'chasm'); // regions 6 <-> 9

    // The sealed crack in the 8 <-> 9 wall: it splits open once the quest
    // is done, and is the way back when the door you came through falls.
    let crackY = 21 + Math.floor(random() * 6);
    if (crackY === darkDoorY) crackY = crackY === 26 ? 21 : crackY + 1;
    grid[crackY][38] = '+'; grid[crackY][39] = '+';
    const crack = { tiles: [[38, crackY], [39, crackY]] };

    // Rocks and pines inside the regions.
    for (let n = 1; n <= 9; n += 1) {
      const r = regionRect(n);
      const count = 5 + Math.floor(random() * 4);
      for (let i = 0; i < count; i += 1) {
        const x = r.x0 + 1 + Math.floor(random() * (REGION_W - 2));
        const y = r.y0 + 1 + Math.floor(random() * (REGION_H - 2));
        if (grid[y][x] === '.') grid[y][x] = random() < 0.5 ? '#' : 'T';
      }
    }

    const freeTile = (n) => {
      const r = regionRect(n);
      for (let tries = 0; tries < 60; tries += 1) {
        const x = r.x0 + 1 + Math.floor(random() * (REGION_W - 2));
        const y = r.y0 + 1 + Math.floor(random() * (REGION_H - 2));
        if (grid[y][x] === '.') return [x, y];
      }
      return [r.x0 + 2, r.y0 + 2];
    };

    // Gear: the clue's route gear plus the quest's own gear, each in its own
    // region, so reaching the Summit means planning a route, not a straight
    // walk. Rations are scattered for the way back.
    const items = [];
    const gearRegions = shuffle(random, [2, 3, 4, 5, 6]);
    const routeGear = route === 'dark' ? 'torch' : 'rope';
    const gearAt = {};
    gearAt[routeGear] = gearRegions[0];
    if (quest.gear) gearAt[quest.gear] = gearRegions[1];
    const gearCh = { torch: 't', rope: 'o', ward: 'a', blade: '/' };
    for (const [kind, region] of Object.entries(gearAt)) {
      const [x, y] = freeTile(region);
      items.push({ x, y, kind, ch: gearCh[kind] });
      grid[y][x] = gearCh[kind];
    }
    for (const region of shuffle(random, [1, 3, 5, 6, 8])) {
      const [x, y] = freeTile(region);
      items.push({ x, y, kind: 'ration', ch: '%' });
      grid[y][x] = '%';
    }
    // The true clue: a weathered signpost in region 2.
    const [sx, sy] = freeTile(2);
    grid[sy][sx] = '?';
    const signpost = { x: sx, y: sy };
    // The quest's target, in region 9.
    const [qx, qy] = freeTile(9);
    if (questType === 'relic') {
      grid[qy][qx] = '*';
      items.push({ x: qx, y: qy, kind: 'relic', ch: '*' });
    } else if (questType === 'curse') {
      grid[qy][qx] = '&';
      items.push({ x: qx, y: qy, kind: 'shrine', ch: '&' });
      // Cursed ground around the shrine: it bites without a ward.
      for (const [dx, dy] of DIRS.concat([[1, 1], [1, -1], [-1, 1], [-1, -1]])) {
        const nx = qx + dx;
        const ny = qy + dy;
        if (grid[ny] && grid[ny][nx] === '.') grid[ny][nx] = ':';
      }
    }

    // Monsters: a wolf guards each gated door's approach (the ordinary
    // encounter with a real choice: fight it, or lure it away with a
    // ration), more wolves deeper in, goats that wander, and the beast.
    const monsters = [];
    function addMonster(kind, region, near) {
      let x;
      let y;
      if (near) {
        [x, y] = near;
        if (grid[y][x] !== '.') [x, y] = freeTile(region);
      } else {
        [x, y] = freeTile(region);
      }
      const def = MONSTER[kind];
      monsters.push({ x, y, kind, ch: def.ch, hp: def.hp, atk: def.atk, chase: def.chase, lured: 0, lureX: -1, lureY: -1 });
    }
    const r6 = regionRect(6);
    addMonster('wolf', 8, [37, darkDoorY]);
    addMonster('wolf', 6, [r6.x1 - 1, 14]);
    addMonster('wolf', 3, null);
    addMonster('wolf', 5, null);
    addMonster('goat', 1, null);
    addMonster('goat', 2, null);
    if (questType === 'beast') {
      monsters.push({ x: qx, y: qy, kind: 'beast', ch: 'B', hp: MONSTER.beast.hp, atk: MONSTER.beast.atk, chase: MONSTER.beast.chase, lured: 0, lureX: -1, lureY: -1 });
    } else {
      addMonster('wolf', 9, null);
      addMonster('wolf', 9, null);
    }

    const start = freeTile(1);
    Object.assign(state, {
      seed,
      questType,
      quest,
      route,
      routeGear,
      grid,
      doors,
      crack,
      signpost,
      items,
      monsters,
      player: { x: start[0], y: start[1], hp: PLAYER.hp, maxHp: PLAYER.hp, gear: new Set(), rations: 0, turns: 0 },
      startX: start[0],
      startY: start[1],
      log: ['You stand at Pine Gate. The mountain calls.'],
      clueRead: false,
      clueText: '',
      questDone: false,
      passChanged: false,
      entryDoor: null,
      outcome: null,
      outcomeText: '',
      dead: false,
      won: false,
    });
    state.clueText = questType === 'relic'
      ? `The Sunken Bell waits on the Summit, past the ${route === 'dark' ? 'dark stair — bring a torch, the dark eats the unlit' : 'broken bridge — bring a rope, the gap is hungry'}.`
      : questType === 'curse'
        ? `The frost shrine stands on the Summit. Break it with a ward, past the ${route === 'dark' ? 'dark stair — bring a torch' : 'broken bridge — bring a rope'}.`
        : `The Grey Beast dens on the Summit. Bring a blade, past the ${route === 'dark' ? 'dark stair — bring a torch' : 'broken bridge — bring a rope'}.`;
  }

  function log(message) {
    state.log.push(message);
    if (state.log.length > 40) state.log.shift();
  }

  function tileAt(x, y) {
    if (x < 0 || y < 0 || x >= MAP.width || y >= MAP.height) return '#';
    return grid[y][x];
  }
  function monsterAt(x, y) {
    return state.monsters.find((m) => m.hp > 0 && m.x === x && m.y === y) || null;
  }
  function itemAt(x, y) {
    return state.items.find((it) => it.x === x && it.y === y) || null;
  }

  /** Why the player may not step on (x, y): null when the step is allowed. */
  function blockedReason(x, y) {
    const t = tileAt(x, y);
    if (t === '#' || t === 'T' || t === '+') return 'blocked';
    if (t === '~' && !state.player.gear.has('rope')) return 'chasm';
    if (t === ',' && !state.player.gear.has('torch')) return 'dark';
    return null;
  }

  function bfsDistances(tx, ty, avoidMonsters = false) {
    // Distance from every tile to (tx, ty) through walkable tiles. With
    // avoidMonsters, tiles a live monster stands on are walls, except the
    // target tile itself, so paths route around trouble instead of through it.
    const dist = Array.from({ length: MAP.height }, () => new Array(MAP.width).fill(-1));
    const queue = [[tx, ty]];
    dist[ty][tx] = 0;
    while (queue.length > 0) {
      const [cx, cy] = queue.shift();
      for (const [dx, dy] of DIRS) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= MAP.width || ny >= MAP.height) continue;
        if (dist[ny][nx] !== -1) continue;
        if (blockedReason(nx, ny)) continue;
        if (avoidMonsters && !(nx === tx && ny === ty) && monsterAt(nx, ny)) continue;
        dist[ny][nx] = dist[cy][cx] + 1;
        queue.push([nx, ny]);
      }
    }
    return dist;
  }

  /** A walkable path of [dx, dy] steps from (sx, sy) to (tx, ty), or null. */
  function findPath(sx, sy, tx, ty, avoidMonsters = false) {
    if (sx === tx && sy === ty) return [];
    const dist = bfsDistances(tx, ty, avoidMonsters);
    if (dist[sy][sx] === -1) return null;
    const path = [];
    let x = sx;
    let y = sy;
    while (!(x === tx && y === ty)) {
      let moved = false;
      for (const [dx, dy] of DIRS) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= MAP.width || ny >= MAP.height) continue;
        if (dist[ny][nx] !== -1 && dist[ny][nx] === dist[y][x] - 1) {
          path.push([dx, dy]);
          x = nx; y = ny; moved = true; break;
        }
      }
      if (!moved) return null;
    }
    return path;
  }

  function describeTile(t) {
    if (t === '~') return 'the broken bridge — a rope would carry you across';
    if (t === ',') return 'the dark stair — a torch would light it';
    if (t === '+') return 'a sealed crack in the wall';
    return 'the way';
  }

  function triggerPassChange() {
    if (state.passChanged) return EVENT_NONE;
    state.passChanged = true;
    // The door you came through collapses behind you...
    if (state.entryDoor) {
      for (const [x, y] of state.entryDoor.tiles) grid[y][x] = '#';
    }
    // ...and a sealed crack splits open in the west wall of the Summit.
    for (const [x, y] of state.crack.tiles) grid[y][x] = '.';
    log('The mountain groans. Behind you the pass collapses — rubble blocks the way back!');
    log('A crack splits open in the west wall. A new way out, if you dare it.');
    return EVENT_PASS;
  }

  function completeQuest(how) {
    state.questDone = true;
    let event = EVENT_QUEST;
    if (how === 'relic') log('You lift the Sunken Bell. It is cold, and heavier than a secret.');
    else if (how === 'curse') log('The ward flares. The White Curse breaks like thin ice.');
    else log('The Grey Beast falls. The mountain is quiet again.');
    log('Quest done — now get back to Pine Gate, alive.');
    event |= triggerPassChange();
    return event;
  }

  function monstersAct(skip = null) {
    const p = state.player;
    const dist = bfsDistances(p.x, p.y);
    for (const m of state.monsters) {
      if (m.hp <= 0 || state.dead) continue;
      // A monster that just counterattacked your bump has already acted
      // this turn: it does not strike twice for one swing.
      if (m === skip) continue;
      // Wolves and goats are slower than you: they act every other turn,
      // so you can break away from a chase. The beast keeps pace.
      m.tick = (m.tick || 0) + 1;
      const slowTurn = m.kind !== 'beast' && m.tick % 2 === 1;
      const adjacent = Math.abs(m.x - p.x) + Math.abs(m.y - p.y) === 1;
      if (m.lured > 0) {
        m.lured -= 1;
        if (!slowTurn && !(m.x === m.lureX && m.y === m.lureY)) {
          const d = bfsDistances(m.lureX, m.lureY);
          let best = null;
          let bestD = d[m.y][m.x];
          for (const [dx, dy] of DIRS) {
            const nx = m.x + dx;
            const ny = m.y + dy;
            if (d[ny] && d[ny][nx] !== -1 && d[ny][nx] < bestD && !monsterAt(nx, ny) && !(nx === p.x && ny === p.y)) {
              best = [dx, dy]; bestD = d[ny][nx];
            }
          }
          if (best) { m.x += best[0]; m.y += best[1]; }
        }
        continue;
      }
      if (adjacent && m.kind !== 'goat') {
        p.hp -= m.atk;
        log(`The ${m.kind === 'beast' ? 'Grey Beast' : 'wolf'} bites you for ${m.atk}.`);
        if (p.hp <= 0) {
          p.hp = 0;
          state.dead = true;
          state.outcome = 'dead';
          state.outcomeText = m.kind === 'beast'
            ? 'The Grey Beast keeps the Summit. Your climb ends here.'
            : 'A wolf\'s teeth end your climb a long way from home.';
        }
        continue;
      }
      let step = null;
      if (!slowTurn && m.chase > 0 && dist[m.y][m.x] !== -1 && dist[m.y][m.x] <= m.chase) {
        let bestD = dist[m.y][m.x];
        for (const [dx, dy] of DIRS) {
          const nx = m.x + dx;
          const ny = m.y + dy;
          if (dist[ny] && dist[ny][nx] !== -1 && dist[ny][nx] < bestD && !monsterAt(nx, ny) && !(nx === p.x && ny === p.y)) {
            bestD = dist[ny][nx]; step = [dx, dy];
          }
        }
      } else if (!slowTurn && (m.kind === 'goat' || m.chase === 0 || random() < 0.3)) {
        const [dx, dy] = DIRS[Math.floor(random() * 4)];
        const nx = m.x + dx;
        const ny = m.y + dy;
        if (!blockedReason(nx, ny) && !monsterAt(nx, ny) && !(nx === p.x && ny === p.y) && tileAt(nx, ny) !== '~' && tileAt(nx, ny) !== ',') step = [dx, dy];
      }
      if (step) { m.x += step[0]; m.y += step[1]; }
    }
  }

  function step(action) {
    if (state.dead || state.won) return EVENT_OVER;
    const p = state.player;
    let event = EVENT_NONE;

    if (action.type === 'eat') {
      if (p.rations > 0 && p.hp < p.maxHp) {
        p.rations -= 1;
        p.hp = Math.min(p.maxHp, p.hp + PLAYER.rationHeal);
        log(`You eat a ration. (+${PLAYER.rationHeal} HP)`);
      } else if (p.rations === 0) {
        log('You carry no rations.');
      } else {
        log('Already hale — save the ration.');
      }
      p.turns += 1;
      monstersAct();
      return state.dead ? EVENT_OVER | EVENT_HIT : EVENT_NONE;
    }
    if (action.type === 'toss') {
      if (p.rations === 0) {
        log('No ration to toss.');
        return EVENT_NONE;
      }
      // Lure the nearest wolf within 2 tiles: it pads off after the food.
      let target = null;
      for (const m of state.monsters) {
        if (m.hp <= 0 || m.kind !== 'wolf') continue;
        const d = Math.abs(m.x - p.x) + Math.abs(m.y - p.y);
        if (d <= 3 && (target === null || d < target.d)) target = { m, d };
      }
      if (!target) {
        log('No wolf near enough to lure.');
        return EVENT_NONE;
      }
      p.rations -= 1;
      p.turns += 1;
      const m = target.m;
      m.lured = 6;
      m.lureX = m.x + (m.x >= p.x ? 2 : -2);
      m.lureY = m.y + (m.y >= p.y ? 2 : -2);
      log('You toss a ration aside. The wolf pads off after it — the way is clear.');
      monstersAct();
      return state.dead ? EVENT_OVER | EVENT_HIT : EVENT_NONE;
    }
    if (action.type === 'wait') {
      p.turns += 1;
      monstersAct();
      return state.dead ? EVENT_OVER | EVENT_HIT : EVENT_NONE;
    }

    // Move.
    const nx = p.x + action.dx;
    const ny = p.y + action.dy;
    const t = tileAt(nx, ny);
    const foe = monsterAt(nx, ny);
    if (foe) {
      const damage = p.gear.has('blade') ? PLAYER.bladeDamage : PLAYER.damage;
      foe.hp -= damage;
      p.turns += 1;
      log(`You strike the ${foe.kind === 'beast' ? 'Grey Beast' : foe.kind} for ${damage}.`);
      if (foe.hp <= 0) {
        log(`The ${foe.kind === 'beast' ? 'Grey Beast' : foe.kind} falls.`);
        if (foe.kind === 'beast' && state.questType === 'beast') {
          event |= completeQuest('beast');
        }
      } else {
        p.hp -= foe.atk;
        log(`It answers for ${foe.atk}.`);
        event |= EVENT_HIT;
        if (p.hp <= 0) {
          p.hp = 0;
          state.dead = true;
          state.outcome = 'dead';
          state.outcomeText = 'You fall to tooth and claw, a long way from home.';
          return EVENT_OVER | event;
        }
      }
      monstersAct(foe);
      return state.dead ? EVENT_OVER | event : event;
    }
    const reason = blockedReason(nx, ny);
    if (reason === 'blocked') {
      if (t === '+') log('A sealed crack. Something behind the wall is waiting to be opened.');
      return EVENT_NONE;
    }
    if (reason === 'chasm') { log('The gap is hungry. A rope would carry you across.'); return EVENT_NONE; }
    if (reason === 'dark') { log('It is pitch dark in there. You need a torch.'); return EVENT_NONE; }

    const fromRegion = regionAt(p.x, p.y);
    p.x = nx; p.y = ny;
    p.turns += 1;
    const toRegion = regionAt(nx, ny);
    if (toRegion === 9 && fromRegion !== 9) {
      // Remember which door you came through: it is the one that falls.
      for (const d of state.doors) {
        if (d.regions.includes(9) && d.tiles.some(([tx, ty]) => Math.abs(tx - nx) <= 2 && Math.abs(ty - ny) <= 2)) {
          state.entryDoor = d;
        }
      }
      log('The Summit. The wind has teeth up here.');
    } else if (toRegion !== 0 && fromRegion !== 0 && toRegion !== fromRegion) {
      log(`You enter ${REGION_NAMES[toRegion - 1]} (region ${toRegion} of 9).`);
    }
    if (t === ':' && !p.gear.has('ward')) {
      p.hp -= 1;
      log('The cursed ground bites. (-1 HP)');
      if (p.hp <= 0) {
        p.hp = 0;
        state.dead = true;
        state.outcome = 'dead';
        state.outcomeText = 'The White Curse drinks the last of your warmth.';
        return EVENT_OVER;
      }
    }
    const item = itemAt(nx, ny);
    if (item) {
      if (item.kind === 'ration') {
        p.rations += 1;
        log('Picked up a ration. (E to eat, T to toss at a wolf)');
        state.items = state.items.filter((it) => it !== item);
        grid[ny][nx] = '.';
      } else if (item.kind === 'relic') {
        state.items = state.items.filter((it) => it !== item);
        grid[ny][nx] = '.';
        event |= completeQuest('relic');
      } else if (item.kind === 'shrine') {
        if (p.gear.has('ward')) {
          state.items = state.items.filter((it) => it !== item);
          grid[ny][nx] = '.';
          event |= completeQuest('curse');
        } else {
          log('The frost shrine hums. It wants a ward — you have none.');
        }
      } else {
        p.gear.add(item.kind);
        log(`Picked up the ${item.kind}.`);
        state.items = state.items.filter((it) => it !== item);
        grid[ny][nx] = '.';
      }
    }
    if (nx === state.signpost.x && ny === state.signpost.y && !state.clueRead) {
      state.clueRead = true;
      log(`Weathered signpost: "${state.clueText}"`);
    }
    if (state.questDone && nx === state.startX && ny === state.startY) {
      state.won = true;
      state.outcome = 'win';
      const q = state.questType;
      state.outcomeText = q === 'relic'
        ? 'The Sunken Bell rings once, low and glad, all the way down the mountain.'
        : q === 'curse'
          ? 'The White Curse is broken. Spring will come back to the pass.'
          : 'The Grey Beast is gone. The pass is safe for every climber after you.';
      return EVENT_WIN | event;
    }
    monstersAct();
    return state.dead ? EVENT_OVER | event : event;
  }

  reset();
  return { state, step, reset, findPath, regionAt, blockedReason, tileAt, monsterAt, log };
}
