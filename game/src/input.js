// Keyboard + mouse input for EMBER RUSH. The game reads this once per frame;
// keys answer the same frame they are pressed because the state is updated by
// the browser's own events, never by polling the DOM.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set(); // keys pressed since the last frame was consumed
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseDown = false;
    this.mouseClicked = false; // a click since the last frame was consumed
    this.canvas = canvas;

    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
        event.preventDefault(); // the page must not scroll while you play
      }
      if (!event.repeat) this.pressed.add(event.key.toLowerCase());
      this.keys.add(event.key.toLowerCase());
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.key.toLowerCase());
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
    });

    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouseX = event.clientX - rect.left;
      this.mouseY = event.clientY - rect.top;
    });
    canvas.addEventListener('mousedown', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouseX = event.clientX - rect.left;
      this.mouseY = event.clientY - rect.top;
      this.mouseDown = true;
      this.mouseClicked = true;
    });
    window.addEventListener('mouseup', () => {
      this.mouseDown = false;
    });
  }

  down(key) {
    return this.keys.has(key.toLowerCase());
  }

  // True once, on the frame the key went down. Call once per frame per key.
  wasPressed(key) {
    return this.pressed.has(key.toLowerCase());
  }

  // The arrow keys / WASD as a -1..1 steering vector.
  steering() {
    let x = 0;
    let y = 0;
    if (this.down('arrowleft') || this.down('a')) x -= 1;
    if (this.down('arrowright') || this.down('d')) x += 1;
    if (this.down('arrowup') || this.down('w')) y -= 1;
    if (this.down('arrowdown') || this.down('s')) y += 1;
    if (x !== 0 && y !== 0) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    return { x, y };
  }

  // Clear the one-shot edges after the frame consumed them.
  endFrame() {
    this.pressed.clear();
    this.mouseClicked = false;
  }
}
