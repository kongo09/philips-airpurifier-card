import { describe, expect, it } from "vitest";
import { MOVE_LIMIT, TapGuard } from "../src/tap";

const at = (clientX: number, clientY = 0) => ({ clientX, clientY });

describe("tap guard", () => {
  it("allows a tap without a press before it", () => {
    expect(new TapGuard().allows({ detail: 1 })).toBe(true);
  });

  it("ignores a move without a press", () => {
    const guard = new TapGuard();
    guard.move(at(500));
    expect(guard.allows({ detail: 1 })).toBe(true);
  });

  it("allows a tap that moved up to the limit", () => {
    const guard = new TapGuard();
    guard.down(at(0));
    guard.move(at(6, 8));
    expect(Math.hypot(6, 8)).toBe(MOVE_LIMIT);
    expect(guard.allows({ detail: 1 })).toBe(true);
  });

  it("refuses a tap that moved further, once", () => {
    const guard = new TapGuard();
    guard.down(at(0));
    guard.move(at(20));
    guard.move(at(0));
    expect(guard.allows({ detail: 1 })).toBe(false);
    expect(guard.allows({ detail: 1 })).toBe(true);
  });

  it("always allows a click from the keyboard", () => {
    const guard = new TapGuard();
    guard.down(at(0));
    guard.move(at(50));
    expect(guard.allows({ detail: 0 })).toBe(true);
  });

  it("starts again with each press", () => {
    const guard = new TapGuard();
    guard.down(at(0));
    guard.move(at(50));
    guard.down(at(50));
    expect(guard.allows({ detail: 1 })).toBe(true);
  });
});
