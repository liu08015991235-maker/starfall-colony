// Mouse and keyboard, reduced to what the game needs: where the pointer
// is, what was clicked (and with which button), and which keys went down.
// The game logic lives in main.js; this only listens.

export class Input {
  constructor(canvas, toField) {
    this.mouse = { x: 0, y: 0, inside: false };
    this.onClick = null; // (x, y, button) => {}
    this.onKey = null; // (key) => {}

    canvas.addEventListener('mousemove', (event) => {
      const point = toField(event.clientX, event.clientY);
      this.mouse.x = point.x;
      this.mouse.y = point.y;
      this.mouse.inside = true;
    });
    canvas.addEventListener('mouseleave', () => { this.mouse.inside = false; });
    canvas.addEventListener('mousedown', (event) => {
      const point = toField(event.clientX, event.clientY);
      if (this.onClick) this.onClick(point.x, point.y, event.button);
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    window.addEventListener('keydown', (event) => {
      if (this.onKey) this.onKey(event.key);
      if (event.key === ' ') event.preventDefault();
    });
  }
}
