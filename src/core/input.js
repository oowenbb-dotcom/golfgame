/**
 * Keyboard / mouse / touch plumbing. The game only ever reacts to these
 * semantic actions, which keeps the rest of the code testable and portable.
 */
export class Input {
  constructor(canvas, handlers) {
    this.canvas = canvas;
    this.handlers = handlers;
    this.pointerDown = false;
    this.dragging = false;
    this.moved = 0;
    this.lastX = 0;
    this.lastY = 0;
    this.startX = 0;
    this.startY = 0;
    this._bind();
  }

  _bind() {
    const canvas = this.canvas;
    const h = this.handlers;

    window.addEventListener('keydown', (e) => {
      if (e.repeat) {
        h.onKey?.(e.key.toLowerCase(), e);
        return;
      }
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(e.key.toLowerCase())) {
        e.preventDefault();
      }
      h.onKey?.(e.key.toLowerCase(), e);
    });

    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture?.(e.pointerId);
      this.pointerDown = true;
      this.dragging = false;
      this.moved = 0;
      this.startX = e.clientX;
      this.startY = e.clientY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      h.onPointerDown?.(e.clientX, e.clientY);
    });

    canvas.addEventListener('pointermove', (e) => {
      if (this.pointerDown) {
        const dx = e.clientX - this.lastX;
        const dy = e.clientY - this.lastY;
        this.moved += Math.abs(dx) + Math.abs(dy);
        if (this.moved > 8) this.dragging = true;
        if (this.dragging) h.onDrag?.(dx, dy);
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      } else {
        h.onHover?.(e.clientX, e.clientY);
      }
    });

    const endPointer = (e) => {
      if (!this.pointerDown) return;
      this.pointerDown = false;
      if (!this.dragging) h.onClick?.(e.clientX, e.clientY);
      this.dragging = false;
    };
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      h.onWheel?.(e.deltaY);
    }, { passive: false });

    window.addEventListener('blur', () => {
      this.pointerDown = false;
      this.dragging = false;
    });
  }
}
