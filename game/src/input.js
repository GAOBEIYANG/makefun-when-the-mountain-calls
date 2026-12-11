// Keyboard input. Arrow keys, WASD and vi keys all move; E eats a ration, T
// tosses one at a nearby wolf, Enter/Space starts or restarts, P pauses.
// Moves are one-shot (one turn per press); holding a key repeats via the
// browser's own key repeat, which is one turn per repeat here.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const MOVES = {
  ArrowUp: [0, -1], KeyW: [0, -1], KeyK: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1], KeyJ: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0], KeyH: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0], KeyL: [1, 0],
};
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const EAT = new Set(['KeyE']);
const TOSS = new Set(['KeyT']);
const WAIT = new Set(['Period', 'Numpad5']);

export function createInput() {
  const queue = [];
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (MOVES[event.code]) {
      queue.push({ type: 'move', dx: MOVES[event.code][0], dy: MOVES[event.code][1] });
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (EAT.has(event.code)) {
      queue.push({ type: 'eat' });
    } else if (TOSS.has(event.code)) {
      queue.push({ type: 'toss' });
    } else if (WAIT.has(event.code)) {
      queue.push({ type: 'wait' });
    } else {
      return;
    }
    event.preventDefault();
  });
  window.addEventListener('blur', () => { queue.length = 0; });

  return {
    /** The queued turn actions since the last call, in order. */
    takeTurns() {
      return queue.splice(0, queue.length);
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
