import { describe, expect, it } from "vitest";
import {
  DEFAULT_THRESHOLDS,
  hideKeyOf,
  maintenanceState,
  thresholdsFrom,
} from "../src/maintenance";
import type { HassEntity } from "../src/types";

const sensor = (state: string, unit?: string): HassEntity => ({
  entity_id: "sensor.x",
  state,
  attributes: unit ? { unit_of_measurement: unit } : {},
});

describe("maintenance states", () => {
  const t = DEFAULT_THRESHOLDS;

  it.each([
    ["73", "h", "ok"],
    ["72", "h", "warning"],
    ["25", "h", "warning"],
    ["24", "h", "alert"],
    ["0", "h", "alert"],
    ["100", undefined, "ok"],
    ["24", undefined, "alert"],
    ["11", "%", "ok"],
    ["10", "%", "warning"],
    ["6", "%", "warning"],
    ["5", "%", "alert"],
    // 69 % of a filter is fine, though 69 hours would not be.
    ["69", "%", "ok"],
    ["unavailable", "h", "unknown"],
  ])("filter at %s %s is %s", (state, unit, expected) => {
    expect(maintenanceState("hepa_filter", sensor(state, unit), t)).toBe(expected);
  });

  it.each([
    ["31", "ok"],
    ["30", "warning"],
    ["10", "alert"],
    ["0", "alert"],
    ["unknown", "unknown"],
  ])("water level %s %% is %s", (state, expected) => {
    expect(maintenanceState("water_level", sensor(state, "%"), t)).toBe(expected);
  });

  it.each([
    ["on", "ok"],
    ["off", "alert"],
    ["unavailable", "unknown"],
  ])("water tank %s is %s", (state, expected) => {
    expect(maintenanceState("water_tank", sensor(state), t)).toBe(expected);
  });

  it("is unknown without a state", () => {
    expect(maintenanceState("wick", undefined, t)).toBe("unknown");
  });

  it("takes the thresholds from the config", () => {
    const own = thresholdsFrom({
      type: "x",
      entity: "fan.x",
      filter_hours_warning: 100,
      filter_hours_alert: 50,
      filter_percent_warning: 20,
      filter_percent_alert: 15,
      water_warning: 50,
      water_alert: 25,
    });
    expect(maintenanceState("wick", sensor("90", "h"), own)).toBe("warning");
    expect(maintenanceState("wick", sensor("15", "%"), own)).toBe("alert");
    expect(maintenanceState("water_level", sensor("40", "%"), own)).toBe("warning");
    expect(thresholdsFrom({ type: "x", entity: "fan.x" })).toEqual(DEFAULT_THRESHOLDS);
  });

  it("hides both water sensors with one key", () => {
    expect(hideKeyOf("water_level")).toBe("water");
    expect(hideKeyOf("water_tank")).toBe("water");
    expect(hideKeyOf("wick")).toBe("wick");
  });
});
