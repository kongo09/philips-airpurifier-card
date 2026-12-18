import { describe, expect, it } from "vitest";
import { debugText } from "../src/debug";
import { buildView } from "../src/model";
import type { HomeAssistant, PhilipsAirpurifierCardConfig } from "../src/types";
import { DEVICES, makeHass } from "./fixtures";

const TYPE = "custom:philips-airpurifier-card";

const text = (entity: string, hass: HomeAssistant = makeHass(), papIcons = true) => {
  const config: PhilipsAirpurifierCardConfig = { type: TYPE, entity };
  return debugText("1.2.3", hass, config, buildView(hass, config), papIcons);
};

describe("diagnostics", () => {
  it("lists what the card found and decided", () => {
    const hass = { ...makeHass(), config: { version: "2026.12.2" }, language: "de" };
    const lines = text(DEVICES.ac2729, hass).split("\n");
    expect(lines.slice(0, 6)).toEqual([
      "philips-airpurifier-card 1.2.3",
      "Home Assistant 2026.12.2, language de",
      "entity: fan.bedroom = on",
      "integration: philips_airpurifier_coap",
      "model: AC2729/10, kind: purifier",
      "pap icons: loaded",
    ]);
    expect(lines).toContain("pm25: sensor.bedroom_pm2_5 = 18 (device)");
    expect(lines).toContain("fan: fan.bedroom = on (config)");
    expect(lines).toContain("primary: pm25 sensor.bedroom_pm2_5");
    expect(lines).toContain("rows: iai, temperature, humidity");
    expect(lines.at(-1)).toMatch(/^maintenance: pre_filter alert, /);
  });

  it("says when the entity is not the integration's and the icons are missing", () => {
    const lines = text("fan.gone", makeHass(), false).split("\n");
    expect(lines).toContain("Home Assistant ?, language ?");
    expect(lines).toContain("entity: fan.gone = (no state)");
    expect(lines).toContain("integration: none (not philips_airpurifier_coap: nothing is found)");
    expect(lines).toContain("model: ?, kind: fan");
    expect(lines).toContain("pap icons: missing (fallback icons shown)");
    expect(lines).toContain("primary: none");
    expect(lines).toContain("rows: none");
    expect(lines).toContain("maintenance: none");
  });
});
