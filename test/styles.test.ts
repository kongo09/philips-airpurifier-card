import { describe, expect, it } from "vitest";
import { cardStyles } from "../src/styles";

const REDUCED_MOTION = "@media (prefers-reduced-motion: reduce)";
const ALERT_MARK = '.maintenance button[data-state="alert"]::after';

/** The text of the block that follows `start`, without its braces. */
function blockAfter(css: string, start: string): string {
  const open = css.indexOf("{", css.indexOf(start));
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    if (css[i] === "{") depth++;
    if (css[i] === "}" && --depth === 0) return css.slice(open + 1, i);
  }
  throw new Error(`No closed block after ${start}`);
}

const occurrences = (text: string, part: string) => text.split(part).length - 1;

describe("styles", () => {
  const css = cardStyles.cssText;

  it("marks an alert icon with a dot only where it does not blink", () => {
    // The blinking and the dot are each a signal that does not depend on
    // colour; one at a time, so the dot is not left alone while the icon fades.
    expect(css).toContain(REDUCED_MOTION);
    const reduced = blockAfter(css, REDUCED_MOTION);
    expect(reduced).toContain("animation: none");
    expect(occurrences(reduced, ALERT_MARK)).toBe(1);
    expect(occurrences(css, ALERT_MARK)).toBe(1);
  });

  it("colours the air quality levels as the device's light does", () => {
    // Blue, blue-violet, red-purple, red (spec 3.2); fair was a pale
    // periwinkle before, which looked nothing like the device.
    expect(css).toContain("--_good: var(--pap-ring-good, #0000ff)");
    expect(css).toContain("--_fair: var(--pap-ring-fair, #b000ff)");
    expect(css).toContain("--_poor: var(--pap-ring-poor, #ff0080)");
    expect(css).toContain("--_very-poor: var(--pap-ring-very-poor, #ff0000)");
  });
});
