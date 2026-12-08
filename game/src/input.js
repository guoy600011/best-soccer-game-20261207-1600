// Keyboard and mouse input for Street Strikers.
// One job: turn raw DOM events into a small, frame-stable state the sim
// reads — held keys, pressed-this-frame edges, and the mouse position in
// canvas pixels. Nothing here knows about soccer.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };

  const down = (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (!keys.has(event.key)) pressed.add(event.key);
    keys.add(event.key);
  };
  const up = (event) => keys.delete(event.key);
  const blur = () => { keys.clear(); pressed.clear(); };

  const toCanvas = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  };
  const move = (event) => {
    const p = toCanvas(event);
    mouse.x = p.x;
    mouse.y = p.y;
  };
  const click = (event) => {
    const p = toCanvas(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.clicked = true;
    mouse.clickX = p.x;
    mouse.clickY = p.y;
  };

  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', blur);
  canvas.addEventListener('mousemove', move);
  canvas.addEventListener('mousedown', click);

  function axis(neg, pos) {
    return (keys.has(pos) ? 1 : 0) - (keys.has(neg) ? 1 : 0);
  }

  return {
    // Held movement, normalised to length 1.
    moveVector() {
      // Arrows and WASD are the same move; take the strongest single axis
      // each way so holding both never doubles the speed.
      const mx = axis('ArrowLeft', 'ArrowRight') || axis('a', 'A');
      const my = axis('ArrowUp', 'ArrowDown') || axis('w', 'W');
      const len = Math.hypot(mx, my);
      if (len === 0) return { x: 0, y: 0 };
      return { x: mx / len, y: my / len };
    },
    sprinting() { return keys.has('Shift'); },
    passPressed() { return pressed.has(' ') || pressed.has('Spacebar'); },
    shootHeld() { return keys.has('x') || keys.has('X') || keys.has('k') || keys.has('K'); },
    pausePressed() { return pressed.has('p') || pressed.has('P'); },
    restartPressed() { return pressed.has('r') || pressed.has('R') || pressed.has('Enter'); },
    mutePressed() { return pressed.has('m') || pressed.has('M'); },
    anyKey() { return pressed.size > 0; },
    mouse,
    // Called at the end of each frame: edges live for exactly one frame.
    endFrame() {
      pressed.clear();
      mouse.clicked = false;
    },
  };
}
