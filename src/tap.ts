// A tap that opens a details dialog, but not when the finger moved to scroll
// (spec 3.7: more than 10 px between press and release cancels).

export const MOVE_LIMIT = 10;

export class TapGuard {
  private start?: { x: number; y: number };
  private moved = false;

  down(event: { clientX: number; clientY: number }): void {
    this.start = { x: event.clientX, y: event.clientY };
    this.moved = false;
  }

  move(event: { clientX: number; clientY: number }): void {
    if (!this.start) return;
    const dx = event.clientX - this.start.x;
    const dy = event.clientY - this.start.y;
    if (Math.hypot(dx, dy) > MOVE_LIMIT) this.moved = true;
  }

  /**
   * Whether a click counts. A click from the keyboard (Enter, Space) has no
   * pointer before it (`detail` 0) and always counts.
   */
  allows(event: { detail: number }): boolean {
    const moved = this.moved;
    this.start = undefined;
    this.moved = false;
    return event.detail === 0 || !moved;
  }
}
