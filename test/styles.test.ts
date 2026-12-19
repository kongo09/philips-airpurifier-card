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

  it("centres the large reading on the ring whatever the width of its value", () => {
    // Anchored on the left, a one-digit value left the reading off-centre.
    const primary = blockAfter(css, ".primary {");
    expect(primary).toContain("left: 50%");
    expect(primary).toContain("transform: translate(-50%, -50%)");
  });

  it("puts the rows' icons and values the same distance from the middle", () => {
    const left = Number(/left: ([\d.]+)cqw/.exec(blockAfter(css, ".rows {"))?.[1]);
    const columns = /grid-template-columns: ([\d.]+)cqw ([\d.]+)cqw/.exec(
      blockAfter(css, ".rows button {"),
    );
    const icon = Number(columns?.[1]);
    const value = Number(columns?.[2]);
    const iconCentre = left + icon / 2;
    const valueCentre = left + icon + value / 2;
    expect((iconCentre + valueCentre) / 2).toBeCloseTo(50, 2);
  });

  it("keeps the ring square where a section gives the card no height", () => {
    // With the height "auto" in a sections view, an area that only fills the
    // card's height (a flex basis of 0, no aspect ratio) collapsed to nothing.
    expect(blockAfter(css, ".area {")).toContain("aspect-ratio: 1");
    const fitted = blockAfter(css, ':host([layout="panel"]) .area {');
    expect(fitted).toContain("flex: 1 1 auto");
    expect(fitted).not.toContain("aspect-ratio");
    // The name keeps its height; only the ring gives way in a short card.
    expect(blockAfter(css, ".name {")).toContain("flex: none");
  });

  it("colours the air quality levels as the device's light does", () => {
    // Azure blue, lavender-violet, violet, pink-red: the hues photographed on
    // an AC2729 and an AC2889 (spec 3.2).
    expect(css).toContain("--_good: var(--pap-ring-good, #0055ff)");
    expect(css).toContain("--_fair: var(--pap-ring-fair, #8f4dff)");
    expect(css).toContain("--_poor: var(--pap-ring-poor, #cc33ff)");
    expect(css).toContain("--_very-poor: var(--pap-ring-very-poor, #ff0048)");
  });
});
