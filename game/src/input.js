// Keyboard and mouse state, kept in one place so the match and the
// menus read the same input. Keyboard drives the controlled player;
// a mouse click passes toward the pointer, a right-click shoots.
export function createInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    // Where the pointer is in canvas pixels, and the latest click.
    mouseX: 0,
    mouseY: 0,
    clickX: null,
    clickY: null,
    clickIsShoot: false,
    clickConsumed: true,
    // A queued one-frame action (pass / shoot / sprint are edge-triggered).
    passPressed: false,
    shootPressed: false,
    sprintHeld: false,
    // Edge-triggered mute toggle, consumed by the game loop.
    mutePressed: false,
  };

  function updateMoveKeys() {
    input.sprintHeld = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyL');
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'KeyJ' || event.code === 'Space') input.passPressed = true;
    if (event.code === 'KeyK') input.shootPressed = true;
    if (event.code === 'KeyM') input.mutePressed = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    updateMoveKeys();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    updateMoveKeys();
  });
  window.addEventListener('blur', () => {
    keys.clear();
    updateMoveKeys();
  });

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.clickX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.clickY = ((event.clientY - rect.top) / rect.height) * canvas.height;
    input.clickIsShoot = event.button === 2;
    input.clickConsumed = false;
    if (event.button === 2) event.preventDefault();
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return input;
}

// The movement direction from WASD or the arrow keys, normalised.
export function readMoveDirection(input) {
  const keys = input.keys;
  let x = 0;
  let y = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
  if (x === 0 && y === 0) return null;
  const length = Math.hypot(x, y);
  return { x: x / length, y: y / length };
}

// Take and clear the queued pass / shoot presses for this frame.
export function consumeActions(input) {
  const actions = { pass: input.passPressed, shoot: input.shootPressed };
  input.passPressed = false;
  input.shootPressed = false;
  return actions;
}

// Take and clear the queued mouse click for this frame.
export function consumeClick(input) {
  if (input.clickConsumed || input.clickX === null) return null;
  input.clickConsumed = true;
  return { x: input.clickX, y: input.clickY, shoot: input.clickIsShoot };
}
