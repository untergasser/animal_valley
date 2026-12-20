/*
 * Moving the view with the six buttons at the bottom right or with the keyboard: forward, back,
 * turn and zoom. It goes on as long as a button or key is held down.
 *
 * Dragging with the mouse or fingers works as well, see OrbitControls in valley.js.
 */
'use strict';

const KEY_MOVES = {
  ArrowUp: 'forward',
  ArrowDown: 'back',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  '+': 'closer',
  '=': 'closer',              // the same key without Shift on many keyboards
  '-': 'farther',
};
const TURN_SPEED = 1;         // radians per second
const ZOOM_SPEED = 1;
const EASING = 0.3;           // seconds until it moves at full speed, and until it stands again
const UPWARDS = new THREE.Vector3(0, 1, 0);

const heldButtons = new Map();          // what is held down: button or key, and its move
const pace = { ahead: 0, turn: 0, zoom: 0 };                // from -1 to 1

const isHeld = (move) => [...heldButtons.values()].includes(move);

/** 1 if the first move is held down, -1 if it is the second one, 0 if none or both are. */
function wantedPace(plus, minus) {
  return (isHeld(plus) ? 1 : 0) - (isHeld(minus) ? 1 : 0);
}

/** Moves the camera for so many seconds. It turns around the place at which it looks. */
function moveCamera(camera, orbit, seconds) {
  pace.ahead = approach(pace.ahead, wantedPace('forward', 'back'), seconds, EASING);
  pace.turn = approach(pace.turn, wantedPace('right', 'left'), seconds, EASING);
  pace.zoom = approach(pace.zoom, wantedPace('closer', 'farther'), seconds, EASING);
  if (Math.abs(pace.ahead) + Math.abs(pace.turn) + Math.abs(pace.zoom) < 0.001) {
    return;
  }

  const { target } = orbit;
  const away = camera.position.clone().sub(target);         // from the target to the camera
  away.applyAxisAngle(UPWARDS, -pace.turn * TURN_SPEED * seconds);
  away.multiplyScalar(Math.exp(-pace.zoom * ZOOM_SPEED * seconds));

  // Near the ground slowly, from high above fast
  const step = pace.ahead * (4 + 0.6 * away.length()) * seconds;
  const alongGround = Math.max(0.001, Math.hypot(away.x, away.z));
  target.x -= (away.x / alongGround) * step;
  target.z -= (away.z / alongGround) * step;
  camera.position.copy(target).add(away);
}

/** The move ends when the finger, the mouse or the key is released. */
function listenToPad(pad) {
  for (const button of pad.querySelectorAll('button')) {
    const { move } = button.dataset;
    const release = () => heldButtons.delete(button);
    button.addEventListener('pointerdown', (event) => {
      button.setPointerCapture(event.pointerId);
      heldButtons.set(button, move);
    });
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture', 'keyup', 'blur']) {
      button.addEventListener(end, release);
    }
    button.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        heldButtons.set(button, move);
      }
    });
    button.addEventListener('contextmenu', (event) => event.preventDefault());
  }
}

/** Sliders, lists and dialogs need the arrow keys themselves. Ctrl and + belongs to the browser. */
function listenToKeys() {
  document.addEventListener('keydown', (event) => {
    const isTaken = event.target.closest('input, select, dialog') !== null
      || document.querySelector('dialog[open]') !== null;
    const move = KEY_MOVES[event.key];
    if (move !== undefined && !isTaken && !event.ctrlKey && !event.metaKey && !event.altKey) {
      heldButtons.set(event.code, move);
      event.preventDefault();
    }
  });
  document.addEventListener('keyup', (event) => heldButtons.delete(event.code));
  window.addEventListener('blur', () => heldButtons.clear());
}
