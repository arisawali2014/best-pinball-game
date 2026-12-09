// Keyboard and pointer input. Held keys flip the flippers and charge the plunger;
// one-shot presses (start, restart, launch release) are queued as bit flags and taken once
// by the loop, so a press between two frames is never lost and never counted twice.
export const ACTION_CONFIRM = 1;
export const ACTION_RESTART = 2;

const LEFT_KEYS = new Set(['ArrowLeft', 'KeyZ']);
const RIGHT_KEYS = new Set(['ArrowRight', 'Slash']);
const PLUNGER_KEYS = new Set(['Space']);
const CONFIRM_KEYS = new Set(['Enter']);
const RESTART_KEYS = new Set(['KeyR']);

export function createInput(target) {
  let left = false;
  let right = false;
  let plunger = false;
  let actions = 0;
  let plungerReleased = false;

  window.addEventListener('keydown', (event) => {
    if (LEFT_KEYS.has(event.code)) left = true;
    else if (RIGHT_KEYS.has(event.code)) right = true;
    else if (PLUNGER_KEYS.has(event.code)) {
      if (!event.repeat) {
        plunger = true;
        actions |= ACTION_CONFIRM;
      }
    } else if (CONFIRM_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (RESTART_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT_KEYS.has(event.code)) left = false;
    else if (RIGHT_KEYS.has(event.code)) right = false;
    else if (PLUNGER_KEYS.has(event.code)) {
      plunger = false;
      plungerReleased = true;
    }
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    plunger = false;
  });

  // Pointer: tap the left/right half of the table to flip; the plunger lane charges while
  // held and launches on release. A tap anywhere confirms on the title/game-over screens.
  function pointerPos(event) {
    const rect = target.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * (1280 / rect.width), y: (event.clientY - rect.top) * (720 / rect.height) };
  }
  target.addEventListener('pointerdown', (event) => {
    const p = pointerPos(event);
    if (p.x > 1000 && p.y > 500) plunger = true;
    else if (p.x < 640) left = true;
    else right = true;
    actions |= ACTION_CONFIRM;
  });
  target.addEventListener('pointerup', (event) => {
    const p = pointerPos(event);
    if (plunger) plungerReleased = true;
    plunger = false;
    if (p.x < 640) left = false;
    else right = false;
  });
  target.addEventListener('pointercancel', () => {
    left = false;
    right = false;
    plunger = false;
  });

  return {
    /** The control state for one fixed step. */
    control() {
      const ctrl = {
        left, right,
        charge: plunger,
        release: plungerReleased,
      };
      plungerReleased = false;
      return ctrl;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Drop a held/released plunger (used when a Space press only started the game). */
    clearPlunger() {
      plunger = false;
      plungerReleased = false;
    },
  };
}
