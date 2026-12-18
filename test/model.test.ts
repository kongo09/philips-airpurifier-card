import { describe, expect, it } from "vitest";
import { buildView, watchedEntities } from "../src/model";
import type { CardView } from "../src/model";
import type { PhilipsAirpurifierCardConfig } from "../src/types";
import { DEVICES, makeHass } from "./fixtures";

const config = (
  entity: string,
  extra: Partial<PhilipsAirpurifierCardConfig> = {},
): PhilipsAirpurifierCardConfig => ({ type: "custom:philips-airpurifier-card", entity, ...extra });

/** The parts of a view a person sees, compact for comparison. */
function seen(view: CardView) {
  return {
    status: view.status,
    tone: view.tone,
    name: view.name,
    primary: view.primary && `${view.primary.key} ${view.primary.value}`,
    secondary: view.secondary.map((r) => `${r.key} ${r.value}`),
    maintenance: view.maintenance.map((m) => `${m.role} ${m.state} ${m.icon}`),
  };
}

describe("the nine test devices with only `entity` set", () => {
  const hass = makeHass();

  it("AC2729 matches the first reference screenshot", () => {
    expect(seen(buildView(hass, config(DEVICES.ac2729)))).toEqual({
      status: "on",
      // PM2.5 18 and IAI 4: both blue-purple.
      tone: "fair",
      name: "Bedroom",
      primary: "pm25 18",
      secondary: ["iai 4", "temperature 24 °C", "humidity 46 %"],
      maintenance: [
        "pre_filter alert mdi:air-filter",
        "hepa_filter alert pap:filter_replacement",
        "active_carbon_filter alert mdi:image-filter-none",
        "water_level alert pap:water_refill",
        "wick alert pap:prefilter_wick_cleaning",
      ],
    });
  });

  it("AC0850 matches the second reference screenshot", () => {
    expect(seen(buildView(hass, config(DEVICES.ac0850)))).toEqual({
      status: "on",
      tone: "fair",
      name: "Study",
      primary: "pm25 13",
      secondary: ["iai 4"],
      maintenance: ["nanoprotect_filter ok pap:nanoprotect_filter"],
    });
  });

  it.each([
    [
      "ac2889",
      {
        tone: "good",
        primary: "iai 3",
        secondary: ["pm25 11"],
        maintenance: [
          "pre_filter ok mdi:air-filter",
          "hepa_filter ok pap:filter_replacement",
          "active_carbon_filter ok mdi:image-filter-none",
        ],
      },
    ],
    [
      "ac3858",
      {
        // Gas L4 decides, though PM2.5 and IAI are at their best.
        tone: "very_poor",
        primary: "pm25 1",
        secondary: ["iai 1", "gas L4"],
      },
    ],
    [
      "ac3420",
      {
        tone: "good",
        primary: "pm25 1",
        secondary: ["iai 1", "temperature 18.7 °C", "humidity 54 %"],
        maintenance: [
          "pre_filter ok pap:prefilter_cleaning",
          "nanoprotect_filter ok pap:nanoprotect_filter",
          "water_tank ok pap:water_refill",
        ],
      },
    ],
    [
      "amf870",
      {
        tone: "good",
        primary: "iai 1",
        secondary: ["pm25 3", "gas L1", "temperature 23.6 °C", "humidity 42 %"],
      },
    ],
    [
      "cx5120",
      {
        tone: "heating",
        primary: "temperature 22.0 °C",
        secondary: ["target_temperature 37 °C"],
        maintenance: [],
      },
    ],
    ["cx3550", { tone: "neutral", primary: "speed 33 %", secondary: [], maintenance: [] }],
    [
      "hu1509",
      {
        tone: "humidifying",
        primary: "humidity 49 %",
        secondary: ["temperature 19.0 °C", "target_humidity 50 %"],
        maintenance: ["pre_filter ok pap:prefilter_cleaning", "water_tank ok pap:water_refill"],
      },
    ],
  ] as const)("%s", (device, expected) => {
    expect(seen(buildView(hass, config(DEVICES[device])))).toMatchObject(expected);
  });

  it("opens the main entity's details from the ring and each sensor's from its row", () => {
    const view = buildView(hass, config(DEVICES.ac2729));
    expect(view.entity).toBe("fan.bedroom");
    expect(view.primary?.entity).toBe("sensor.bedroom_pm2_5");
    expect(view.secondary.map((r) => r.entity)).toEqual([
      "sensor.bedroom_indoor_allergen_index",
      "sensor.bedroom_temperature",
      "sensor.bedroom_humidity",
    ]);
    expect(view.maintenance[0]?.entity).toBe("sensor.bedroom_pre_filter");
    const heater = buildView(hass, config(DEVICES.cx5120));
    expect(heater.secondary[0]?.entity).toBe("climate.workshop");
  });
});

describe("acceptance criterion 2: the ring colour", () => {
  it("is the worst level of the three indexes", () => {
    const hass = makeHass({ "sensor.office": "3" });
    expect(buildView(hass, config(DEVICES.amf870))).toMatchObject({
      tone: "poor",
      level: 3,
      levelIndex: "gas",
    });
  });

  it("changes with pm25_scale", () => {
    const hass = makeHass({
      "sensor.bedroom_pm2_5": "30",
      "sensor.bedroom_indoor_allergen_index": "1",
    });
    expect(buildView(hass, config(DEVICES.ac2729)).tone).toBe("fair");
    expect(buildView(hass, config(DEVICES.ac2729, { pm25_scale: "china" })).tone).toBe("good");
    expect(
      buildView(
        hass,
        config(DEVICES.ac2729, { pm25_scale: "custom", pm25_thresholds: [5, 10, 20] }),
      ).tone,
    ).toBe("very_poor");
  });

  it("changes with ring_source", () => {
    const hass = makeHass();
    expect(buildView(hass, config(DEVICES.ac3858, { ring_source: "preferred" })).tone).toBe("good");
    expect(buildView(hass, config(DEVICES.ac3858, { ring_source: "gas" })).tone).toBe("very_poor");
    expect(buildView(hass, config(DEVICES.ac3858, { ring_source: "iai" })).tone).toBe("good");
  });

  it("ignores an index sensor without a number, and is neutral with none", () => {
    const hass = makeHass({
      "sensor.bedroom_pm2_5": "unavailable",
      "sensor.bedroom_indoor_allergen_index": "unknown",
    });
    const view = buildView(hass, config(DEVICES.ac2729));
    expect(view.tone).toBe("neutral");
    expect(view.primary?.value).toBe("–");
  });

  it("keeps the air quality colour when the device is off, as it still measures", () => {
    const view = buildView(makeHass({ "fan.bedroom": "off" }), config(DEVICES.ac2729));
    expect(seen(view)).toMatchObject({ status: "off", tone: "fair", primary: "pm25 18" });
    expect(view.level).toBe(2);
    expect(view.secondary).toHaveLength(3);
  });

  it("is grey when a device without air quality is off", () => {
    const hass = makeHass({
      "climate.workshop": "off",
      "humidifier.guestroom": "off",
      "fan.hallway": "off",
    });
    for (const entity of [DEVICES.cx5120, DEVICES.hu1509, DEVICES.cx3550]) {
      expect(buildView(hass, config(entity)).tone).toBe("off");
    }
  });

  it("is grey when off and no index has a value", () => {
    const hass = makeHass({
      "fan.bedroom": "off",
      "sensor.bedroom_pm2_5": "unavailable",
      "sensor.bedroom_indoor_allergen_index": "unavailable",
    });
    expect(buildView(hass, config(DEVICES.ac2729)).tone).toBe("off");
  });

  it("follows the function of heater and humidifier when idle", () => {
    const hass = makeHass({
      "climate.workshop": { attributes: { hvac_action: "idle" } },
      "humidifier.guestroom": { attributes: { action: "idle" } },
    });
    expect(buildView(hass, config(DEVICES.cx5120)).tone).toBe("neutral");
    expect(buildView(hass, config(DEVICES.hu1509)).tone).toBe("neutral");
  });
});

describe("acceptance criterion 3: the primary reading follows the preferred index", () => {
  it("from the fan's attribute", () => {
    const hass = makeHass({
      "fan.bedroom": { attributes: { preferred_index: "indoor_allergen_index" } },
    });
    const view = buildView(hass, config(DEVICES.ac2729));
    expect(view.primary?.key).toBe("iai");
    expect(view.secondary.map((r) => r.key)).toEqual(["pm25", "temperature", "humidity"]);
  });

  it("from the select when the fan has no such attribute", () => {
    const hass = makeHass({
      "fan.bedroom": { attributes: { preferred_index: undefined } },
      "select.bedroom_preferred_index": "indoor_allergen_index",
    });
    expect(buildView(hass, config(DEVICES.ac2729)).primary?.key).toBe("iai");
  });

  it("from the device's own words in older versions of the integration", () => {
    const hass = makeHass({ "fan.living_room": { attributes: { preferred_index: "PM2.5" } } });
    expect(buildView(hass, config(DEVICES.ac2889)).primary?.key).toBe("pm25");
  });

  it("falls back to the first index when the preferred one is missing", () => {
    const hass = makeHass({ "fan.nursery": { attributes: { preferred_index: "gas_level" } } });
    expect(buildView(hass, config(DEVICES.ac3420)).primary?.key).toBe("iai");
    const none = makeHass({ "fan.study": { attributes: { preferred_index: "other" } } });
    Reflect.deleteProperty(none.states, "select.study_preferred_index");
    expect(buildView(none, config(DEVICES.ac0850)).primary?.key).toBe("iai");
  });

  it("unless the config fixes it", () => {
    const hass = makeHass();
    expect(buildView(hass, config(DEVICES.ac2729, { primary: "iai" })).primary?.key).toBe("iai");
    // An index the device lacks: as without the option.
    expect(buildView(hass, config(DEVICES.ac2729, { primary: "gas" })).primary?.key).toBe("pm25");
    const own = buildView(hass, config(DEVICES.ac2729, { primary: "sensor.bedroom_temperature" }));
    expect(own.primary).toMatchObject({ key: "extra", value: "24 °C" });
    expect(own.secondary.map((r) => r.key)).toEqual(["iai", "pm25", "humidity"]);
  });
});

describe("acceptance criterion 4: maintenance icons", () => {
  it("turn orange and red at the thresholds, per unit", () => {
    const hass = makeHass({
      "sensor.bedroom_pre_filter": "100",
      "sensor.bedroom_hepa_filter": "72",
      "sensor.bedroom_active_carbon_filter": "24",
      "sensor.bedroom_water_level": "30",
      "sensor.bedroom_wick": "unavailable",
      "sensor.study_nanoprotect_filter": "8",
    });
    expect(buildView(hass, config(DEVICES.ac2729)).maintenance.map((m) => m.state)).toEqual([
      "ok",
      "warning",
      "alert",
      "warning",
      "unknown",
    ]);
    expect(buildView(hass, config(DEVICES.ac0850)).maintenance[0]?.state).toBe("warning");
  });

  it("are absent for sensors the device lacks, and can be hidden", () => {
    const hass = makeHass();
    const view = buildView(hass, config(DEVICES.ac2729, { hide: ["wick", "water", "iai"] }));
    expect(view.maintenance.map((m) => m.role)).toEqual([
      "pre_filter",
      "hepa_filter",
      "active_carbon_filter",
    ]);
    expect(view.secondary.map((r) => r.key)).toEqual(["temperature", "humidity"]);
    expect(
      buildView(hass, config(DEVICES.ac2729, { show_maintenance: false })).maintenance,
    ).toEqual([]);
  });

  it("use the water tank only where no water level exists", () => {
    const hass = makeHass({ "binary_sensor.nursery_water_tank": "off" });
    const tank = buildView(hass, config(DEVICES.ac3420)).maintenance.at(-1);
    expect(tank).toMatchObject({ role: "water_tank", state: "alert", fallbackIcon: "mdi:water" });
  });

  it("show a dash for a sensor named in the config that does not exist", () => {
    const view = buildView(
      makeHass(),
      config(DEVICES.ac0850, { entities: { wick: "sensor.gone" } }),
    );
    expect(view.maintenance.at(-1)).toMatchObject({ role: "wick", state: "unknown", value: "–" });
  });
});

describe("status", () => {
  it("is unavailable without readings", () => {
    const view = buildView(makeHass({ "fan.bedroom": "unavailable" }), config(DEVICES.ac2729));
    expect(view).toMatchObject({ status: "unavailable", tone: "unavailable", secondary: [] });
    expect(view.primary).toBeUndefined();
    expect(view.maintenance).toEqual([]);
  });

  it("knows a missing and an empty entity", () => {
    expect(buildView(makeHass(), config("fan.gone"))).toMatchObject({
      status: "missing",
      name: "fan.gone",
    });
    expect(buildView(makeHass(), config("")).status).toBe("empty");
  });

  it("takes the name from the config", () => {
    expect(buildView(makeHass(), config(DEVICES.ac2729, { name: "Schlafen" })).name).toBe(
      "Schlafen",
    );
  });

  it("falls back to the friendly name off the integration", () => {
    const hass = makeHass({
      "fan.plain": { state: "on", attributes: { friendly_name: "Plain fan" } },
    });
    expect(buildView(hass, config("fan.plain"))).toMatchObject({ name: "Plain fan", kind: "fan" });
  });
});

describe("readings", () => {
  it("adds extra rows from the config, with their icon", () => {
    const view = buildView(
      makeHass(),
      config(DEVICES.ac0850, {
        readings: [
          { entity: "sensor.bedroom_temperature", icon: "mdi:home-thermometer" },
          { entity: "sensor.gone" },
          { entity: "" },
        ],
      }),
    );
    expect(view.secondary.slice(1)).toMatchObject([
      { key: "extra", value: "24 °C", icon: "mdi:home-thermometer", exists: true },
      { key: "extra", value: "–", exists: false },
    ]);
  });

  it("uses Home Assistant's attribute formatting where it exists", () => {
    const hass = makeHass();
    hass.formatEntityAttributeValue = (stateObj, attribute) =>
      `${String(stateObj.attributes[attribute])}·`;
    expect(buildView(hass, config(DEVICES.cx3550)).primary?.value).toBe("33·");
  });

  it("shows a dash for an empty attribute and an unavailable sensor", () => {
    const hass = makeHass({
      "climate.workshop": { attributes: { temperature: null } },
      "sensor.bedroom_temperature": "unavailable",
    });
    expect(buildView(hass, config(DEVICES.cx5120)).secondary[0]?.value).toBe("–");
    expect(buildView(hass, config(DEVICES.ac2729)).secondary[1]?.value).toBe("–");
  });

  it("reads temperature and humidity from the climate and humidifier entities without sensors", () => {
    const hass = makeHass(
      {
        "climate.workshop": { attributes: { current_temperature: 21 } },
        "humidifier.guestroom": { attributes: { current_humidity: 44 } },
      },
      [],
    );
    for (const id of ["sensor.workshop_temperature", "sensor.guestroom_humidity"]) {
      Reflect.deleteProperty(hass.entities, id);
    }
    expect(buildView(hass, config(DEVICES.cx5120)).primary).toMatchObject({
      key: "temperature",
      entity: "climate.workshop",
      value: "21 °C",
    });
    expect(buildView(hass, config(DEVICES.hu1509)).primary).toMatchObject({
      key: "humidity",
      entity: "humidifier.guestroom",
      value: "44 %",
    });
  });

  it("has no primary reading for a fan without speed, nor temperature for a heater without one", () => {
    const hass = makeHass({
      "fan.hallway": { attributes: { percentage: null } },
      "humidifier.guestroom": { attributes: { current_humidity: null } },
    });
    expect(buildView(hass, config(DEVICES.cx3550)).primary).toBeUndefined();
    Reflect.deleteProperty(hass.entities, "sensor.workshop_temperature");
    expect(buildView(hass, config(DEVICES.cx5120)).primary).toBeUndefined();
    Reflect.deleteProperty(hass.entities, "sensor.guestroom_humidity");
    expect(buildView(hass, config(DEVICES.hu1509)).primary).toBeUndefined();
  });

  it("shows a dash for a gas level that is not a number", () => {
    const hass = makeHass({ "sensor.kitchen_total_volatile_organic_compounds": "n/a" });
    expect(buildView(hass, config(DEVICES.ac3858)).secondary[1]?.value).toBe("–");
  });

  it("formats a target temperature in the climate's unit without Home Assistant's helper", () => {
    const hass = makeHass({ "climate.workshop": { attributes: { temperature_unit: "°F" } } });
    expect(buildView(hass, config(DEVICES.cx5120)).secondary[0]?.value).toBe("37 °F");
    const other = makeHass({ "climate.workshop": { attributes: { temperature_unit: undefined } } });
    expect(buildView(other, config(DEVICES.cx5120)).secondary[0]?.value).toBe("37 °C");
  });
});

describe("watched entities", () => {
  it("are the main entity, every role and the extra rows", () => {
    const hass = makeHass();
    const cfg = config(DEVICES.ac0850, { readings: [{ entity: "sensor.bedroom_temperature" }] });
    expect(watchedEntities(buildView(hass, cfg), cfg).sort()).toEqual(
      [
        "fan.study",
        "select.study_preferred_index",
        "sensor.study_indoor_allergen_index",
        "sensor.study_pm2_5",
        "sensor.study_nanoprotect_filter",
        "sensor.bedroom_temperature",
      ].sort(),
    );
    const own = config(DEVICES.ac0850, { primary: "sensor.other" });
    expect(watchedEntities(buildView(hass, own), own)).toContain("sensor.other");
    expect(watchedEntities(buildView(hass, config("")), config(""))).toEqual([]);
  });
});
