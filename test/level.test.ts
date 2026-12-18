import { describe, expect, it } from "vitest";
import { PM25_SCALES, indexLevel, numeric, pm25Thresholds, ringLevel } from "../src/level";

describe("index levels from the Philips manuals", () => {
  const standard = PM25_SCALES.standard;

  it.each([
    [1, 1],
    [3, 1],
    [4, 2],
    [6, 2],
    [7, 3],
    [9, 3],
    [10, 4],
    [12, 4],
  ])("IAI %i is level %i", (value, level) => {
    expect(indexLevel("iai", value, standard)).toBe(level);
  });

  it.each([
    [1, 1],
    [2, 2],
    [3, 3],
    [4, 4],
  ])("gas L%i is level %i", (value, level) => {
    expect(indexLevel("gas", value, standard)).toBe(level);
  });

  it.each([
    ["standard", 12, 1],
    ["standard", 13, 2],
    ["standard", 35, 2],
    ["standard", 36, 3],
    ["standard", 55, 3],
    ["standard", 56, 4],
    ["china", 35, 1],
    ["china", 36, 2],
    ["china", 75, 2],
    ["china", 76, 3],
    ["china", 115, 3],
    ["china", 116, 4],
    ["india", 60, 1],
    ["india", 61, 2],
    ["india", 120, 2],
    ["india", 121, 3],
    ["india", 250, 3],
    ["india", 251, 4],
  ] as const)("PM2.5 on the %s scale: %i is level %i", (scale, value, level) => {
    expect(indexLevel("pm25", value, pm25Thresholds(scale))).toBe(level);
  });

  it("takes custom thresholds only when they rise", () => {
    expect(pm25Thresholds("custom", [5, 10, 20])).toEqual([5, 10, 20]);
    expect(pm25Thresholds("custom", [20, 10, 5])).toEqual(standard);
    expect(pm25Thresholds("custom")).toEqual(standard);
    expect(pm25Thresholds()).toEqual(standard);
  });

  it("reads numbers only", () => {
    expect(numeric("4")).toBe(4);
    expect(numeric("12.5")).toBe(12.5);
    expect(numeric("unavailable")).toBeUndefined();
    expect(numeric(" ")).toBeUndefined();
    expect(numeric(undefined)).toBeUndefined();
  });
});

describe("the ring's level", () => {
  const t = PM25_SCALES.standard;

  it("is the worst level, as the device's light (owner's AC2889: PM2.5 11, IAI 4)", () => {
    expect(ringLevel({ pm25: 11, iai: 4 }, "auto", "pm25", t)).toEqual({ level: 2, index: "iai" });
    expect(ringLevel({ pm25: 1, iai: 1, gas: 4 }, "auto", "pm25", t)).toEqual({
      level: 4,
      index: "gas",
    });
  });

  it("keeps the first index on a tie", () => {
    expect(ringLevel({ pm25: 13, iai: 4 }, "auto", undefined, t)).toEqual({
      level: 2,
      index: "iai",
    });
  });

  it("follows the preferred index or a fixed one", () => {
    expect(ringLevel({ pm25: 11, iai: 4 }, "preferred", "pm25", t)).toEqual({
      level: 1,
      index: "pm25",
    });
    expect(ringLevel({ pm25: 80, iai: 1 }, "iai", "pm25", t)).toEqual({ level: 1, index: "iai" });
  });

  it("falls back to the worst level when the chosen index has no value", () => {
    expect(ringLevel({ pm25: 80 }, "gas", "pm25", t)).toEqual({ level: 4, index: "pm25" });
    expect(ringLevel({ pm25: 80 }, "preferred", undefined, t)).toEqual({
      level: 4,
      index: "pm25",
    });
  });

  it("has no level without values", () => {
    expect(ringLevel({}, "auto", undefined, t)).toBeUndefined();
  });
});
