// Keyboard and mouse state, read fresh every frame. The game polls this module;
// nothing here knows about soccer, only about which keys are down right now.

const down = new Set();
const pressed = new Set();
let mouse = { x: 0, y: 0, clicked: false, inside: false };
let attached = false;

const ALIASES = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
};

function keyName(event) {
  if (ALIASES[event.code]) return ALIASES[event.code];
  if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') return 'sprint';
  if (event.code === 'Space') return 'shoot';
  if (event.code === 'KeyX') return 'pass';
  if (event.code === 'KeyC') return 'through';
  if (event.code === 'KeyV' || event.code === 'KeyB') return 'tackle';
  if (event.code === 'KeyM') return 'mute';
  if (event.code === 'KeyP' || event.code === 'Escape') return 'pause';
  if (event.code === 'Enter' || event.code === 'KeyR') return 'confirm';
  return null;
}

function onKeyDown(event) {
  const name = keyName(event);
  if (name === null) return;
  if (name === 'up' || name === 'down' || name === 'left' || name === 'right' || name === 'shoot') {
    event.preventDefault();
  }
  if (!down.has(name)) pressed.add(name);
  down.add(name);
}

function onKeyUp(event) {
  const name = keyName(event);
  if (name === null) return;
  down.delete(name);
}

function onMouseMove(event) {
  mouse.x = event.clientX;
  mouse.y = event.clientY;
  mouse.inside = true;
}

function onMouseDown(event) {
  mouse.x = event.clientX;
  mouse.y = event.clientY;
  mouse.clicked = true;
}

/** Attach the listeners once; safe to call again. */
export function attachInput(canvas) {
  if (attached) return;
  attached = true;
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
}

/** True while the named control is held down. */
export function held(name) {
  return down.has(name);
}

/** True only on the frame the named control went down. */
export function wasPressed(name) {
  return pressed.has(name);
}

/** The current move direction as a unit-ish vector (may be zero). */
export function moveVector() {
  let x = 0;
  let y = 0;
  if (down.has('left')) x -= 1;
  if (down.has('right')) x += 1;
  if (down.has('up')) y -= 1;
  if (down.has('down')) y += 1;
  if (x !== 0 && y !== 0) {
    x *= Math.SQRT1_2;
    y *= Math.SQRT1_2;
  }
  return { x, y };
}

/** Mouse position in client pixels (the renderer converts to pitch space). */
export function mouseState() {
  return mouse;
}

/** Clear the per-frame edges: call once at the end of each update. */
export function endFrame() {
  pressed.clear();
  mouse.clicked = false;
}
