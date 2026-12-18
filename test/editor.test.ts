import { describe, expect, it } from "vitest";
import { discover } from "../src/discovery";
import {
  OTHER_ENTITY,
  assertConfig,
  configForm,
  configFromForm,
  entitySuggestion,
  formData,
  formDevice,
  stubConfig,
} from "../src/editor";
import type { FormDevice, FormSchema } from "../src/editor";
import type { HomeAssistant, PhilipsAirpurifierCardConfig } from "../src/types";
import { DEVICES, makeHass } from "./fixtures";

const TYPE = "custom:philips-airpurifier-card";
const config = (
  options: Partial<PhilipsAirpurifierCardConfig> = {},
): PhilipsAirpurifierCardConfig => ({ type: TYPE, entity: DEVICES.ac2729, ...options });

const deviceOf = (entity: string, hass = makeHass()) => formDevice(hass, config({ entity }));

/** Every field name in a schema, nested ones included. */
const names = (schema: readonly FormSchema[]): string[] =>
  schema.flatMap((s) => [s.name, ...names(s.schema ?? [])]).filter(Boolean);
const field = (schema: readonly FormSchema[], name: string): FormSchema | undefined => {
  for (const s of schema) {
    if (s.name === name) return s;
    const inner = field(s.schema ?? [], name);
    if (inner) return inner;
  }
  return undefined;
};
const options = (schema: readonly FormSchema[], name: string) =>
  (
    field(schema, name)?.selector as
      { select: { options: { value: string; label: string }[] } } | undefined
  )?.select.options.map((o) => o.value);

/** The config after a round trip through the form with no change. */
const roundTrip = (c: PhilipsAirpurifierCardConfig, hass = makeHass()) => {
  const device = formDevice(hass, c);
  return configFromForm(formData(c, device), device, c);
};

describe("the device the form is for", () => {
  it("knows what a purifier-humidifier has", () => {
    expect(deviceOf(DEVICES.ac2729)).toEqual({
      supported: true,
      indexes: ["iai", "pm25"],
      rows: ["iai", "pm25", "temperature", "humidity"],
      icons: ["pre_filter", "hepa_filter", "active_carbon_filter", "water", "wick"],
      hours: true,
      percent: false,
      water: true,
      found: expect.objectContaining({
        pm25: "sensor.bedroom_pm2_5",
        water_tank: "binary_sensor.bedroom_water_tank",
        preferred_index: "select.bedroom_preferred_index",
      }) as unknown,
    });
  });

  it("tells filters in percent from filters in hours", () => {
    const study = deviceOf(DEVICES.ac0850);
    expect(study).toMatchObject({ icons: ["nanoprotect_filter"], hours: false, percent: true });
    expect(study.water).toBe(false);
  });

  it("offers a heater its temperatures and nothing about air or filters", () => {
    expect(deviceOf(DEVICES.cx5120)).toMatchObject({
      indexes: [],
      rows: ["temperature", "target_temperature"],
      icons: [],
    });
  });

  it("does not count a sensor from the config as found", () => {
    const hass = makeHass();
    const device = formDevice(hass, config({ entities: { pm25: "sensor.study_pm2_5" } }));
    expect(device.found.pm25).toBeUndefined();
    expect(device.found.iai).toBe("sensor.bedroom_indoor_allergen_index");
  });

  it("offers everything before a device of the integration is chosen", () => {
    for (const entity of ["", "fan.gone"]) {
      expect(deviceOf(entity)).toMatchObject({
        supported: false,
        indexes: ["iai", "pm25", "gas"],
        hours: true,
        percent: true,
        water: true,
      });
    }
  });
});

describe("form data", () => {
  const device = deviceOf(DEVICES.ac2729);

  it("shows the defaults and keeps the config's own keys first", () => {
    const data = formData(config(), device);
    expect(Object.keys(data).slice(0, 2)).toEqual(["type", "entity"]);
    expect(data).toMatchObject({
      ring_source: "auto",
      pm25_scale: "standard",
      primary: "auto",
      show_name: false,
      show_maintenance: true,
      filter_hours_warning: 72,
      water_alert: 10,
      rows: device.rows,
      icons: device.icons,
      pm25_good: 12,
      pm25_fair: 35,
      pm25_poor: 55,
    });
  });

  it("shows hidden rows and icons as not ticked", () => {
    const data = formData(config({ hide: ["pm25", "wick", "gas"] }), device);
    expect(data.rows).toEqual(["iai", "temperature", "humidity"]);
    expect(data.icons).toEqual(["pre_filter", "hepa_filter", "active_carbon_filter", "water"]);
  });

  it("shows custom thresholds and an entity as the large reading", () => {
    const data = formData(
      config({ pm25_thresholds: [5, 10, 20], primary: "sensor.bedroom_rssi" }),
      device,
    );
    expect(data).toMatchObject({ pm25_good: 5, pm25_fair: 10, pm25_poor: 20 });
    expect(data).toMatchObject({ primary: OTHER_ENTITY, primary_entity: "sensor.bedroom_rssi" });
  });
});

describe("config from the form", () => {
  const device = deviceOf(DEVICES.ac2729);

  it("gives back the same config when nothing changed", () => {
    const configs: PhilipsAirpurifierCardConfig[] = [
      config(),
      config({ name: "Sleep", show_name: true, ring_source: "pm25", hide: ["wick"] }),
      config({ pm25_scale: "custom", pm25_thresholds: [5, 10, 20] }),
      config({ primary: "sensor.bedroom_rssi", readings: [{ entity: "sensor.x", icon: "mdi:a" }] }),
      config({ entities: { pm25: "sensor.study_pm2_5" }, filter_hours_warning: 100 }),
      config({ entity: DEVICES.cx5120, hide: ["target_temperature"] }),
    ];
    for (const c of configs) expect(roundTrip(c)).toEqual(c);
  });

  it("leaves defaults out", () => {
    const data = { ...formData(config(), device), show_maintenance: true, water_alert: 10 };
    expect(configFromForm(data, device, config())).toEqual(config());
  });

  it("hides what is not ticked and keeps what the form does not show", () => {
    const previous = config({ hide: ["gas", "pm25"] });
    const data = { ...formData(previous, device), rows: ["iai", "pm25"], icons: ["water"] };
    expect(configFromForm(data, device, previous).hide).toEqual([
      "gas",
      "temperature",
      "humidity",
      "pre_filter",
      "hepa_filter",
      "active_carbon_filter",
      "wick",
    ]);
  });

  it("writes custom thresholds only for the custom scale", () => {
    const data = { ...formData(config(), device), pm25_scale: "custom", pm25_fair: 30 };
    expect(configFromForm(data, device, config())).toMatchObject({
      pm25_scale: "custom",
      pm25_thresholds: [12, 30, 55],
    });
    const cleared = { ...data, pm25_good: undefined };
    expect(configFromForm(cleared, device, config()).pm25_thresholds).toEqual([12, 30, 55]);
    const china = { ...formData(config(), device), pm25_scale: "china" };
    expect(configFromForm(china, device, config())).not.toHaveProperty("pm25_thresholds");
  });

  it("writes the picked entity as the large reading, and keeps the choice until then", () => {
    const data = { ...formData(config(), device), primary: OTHER_ENTITY };
    expect(configFromForm(data, device, config()).primary).toBe(OTHER_ENTITY);
    const picked = { ...data, primary_entity: "sensor.bedroom_rssi" };
    expect(configFromForm(picked, device, config()).primary).toBe("sensor.bedroom_rssi");
  });

  it("drops empty sensors, empty lists and empty text", () => {
    const data = {
      ...formData(config(), device),
      name: "",
      entities: { pm25: "", iai: "sensor.x" },
      readings: [],
    };
    expect(configFromForm(data, device, config())).toEqual(
      config({ entities: { iai: "sensor.x" } }),
    );
    const none = { ...data, entities: { pm25: "" } };
    expect(configFromForm(none, device, config())).toEqual(config());
  });
});

describe("the form", () => {
  it("has a section per topic for a purifier", () => {
    const { schema } = configForm("en", deviceOf(DEVICES.ac2729));
    expect(schema.map((s) => s.name)).toEqual([
      "entity",
      "",
      "air_quality",
      "readings_section",
      "maintenance",
      "entities",
      "debug",
    ]);
    expect(options(schema, "ring_source")).toEqual(["auto", "preferred", "iai", "pm25"]);
    expect(options(schema, "primary")).toEqual(["auto", "iai", "pm25", OTHER_ENTITY]);
    expect(options(schema, "rows")).toEqual(["iai", "pm25", "temperature", "humidity"]);
    expect(names(schema)).toContain("filter_hours_warning");
    expect(names(schema)).toContain("water_warning");
    expect(names(schema)).not.toContain("filter_percent_warning");
    expect(names(schema)).not.toContain("pm25_good");
    expect(names(schema)).not.toContain("primary_entity");
  });

  it("leaves out what a heater does not have", () => {
    const { schema } = configForm("en", deviceOf(DEVICES.cx5120));
    expect(names(schema)).not.toContain("air_quality");
    expect(names(schema)).not.toContain("maintenance");
    expect(options(schema, "primary")).toEqual(["auto", OTHER_ENTITY]);
  });

  it("offers no PM2.5 scale and no preferred index with a single index", () => {
    const device: FormDevice = { ...deviceOf(DEVICES.ac2729), indexes: ["iai"] };
    const { schema } = configForm("en", device);
    expect(options(schema, "ring_source")).toEqual(["auto", "iai"]);
    expect(names(schema)).not.toContain("pm25_scale");
  });

  it("shows the custom thresholds and the entity picker with their choice", () => {
    const { schema } = configForm("en", deviceOf(DEVICES.ac2729), {
      scale: "custom",
      primary: OTHER_ENTITY,
    });
    expect(names(schema)).toEqual(
      expect.arrayContaining(["pm25_good", "pm25_fair", "pm25_poor", "primary_entity"]),
    );
  });

  it("offers every option before a device is chosen", () => {
    const { schema } = configForm("en");
    expect(names(schema)).toEqual(
      expect.arrayContaining(["filter_hours_warning", "filter_percent_warning", "water_warning"]),
    );
    expect(options(schema, "rows")).toHaveLength(7);
  });

  it("names its own fields and leaves entity and name to Home Assistant", () => {
    const form = configForm("en", deviceOf(DEVICES.ac2729));
    const label = (name: string) => form.computeLabel({ name });
    expect(label("entity")).toBeUndefined();
    expect(label("name")).toBeUndefined();
    expect(label("show_name")).toBe("Show the name below the ring");
    expect(label("iai")).toBe("Indoor allergen index (IAI)");
    expect(label("filter_hours_alert")).toBe("Red at");
  });

  it("says which sensor discovery found", () => {
    const form = configForm("en", deviceOf(DEVICES.ac2729));
    const helper = (name: string) => form.computeHelper({ name });
    expect(helper("pm25")).toBe("Found: sensor.bedroom_pm2_5");
    expect(helper("gas")).toBe("Not found on this device");
    expect(helper("filter_hours_warning")).toBe("Filters that count hours");
    expect(helper("ring_source")).toBeUndefined();
    expect(configForm("en").computeHelper({ name: "pm25" })).toBeUndefined();
  });
});

describe("configs the form cannot show", () => {
  const valid: Record<string, unknown> = {
    type: TYPE,
    entity: "fan.x",
    name: "X",
    primary: "pm25",
    show_name: true,
    show_maintenance: false,
    debug: true,
    filter_hours_warning: 1,
    ring_source: "preferred",
    pm25_scale: "custom",
    pm25_thresholds: [1, 2, 3],
    hide: ["wick", "gas"],
    readings: [{ entity: "sensor.x" }, { entity: "sensor.y", icon: "mdi:a" }],
    entities: { pm25: "sensor.z", fan: "fan.y" },
  };

  it("lets a valid config through", () => {
    expect(() => {
      assertConfig(valid);
    }).not.toThrow();
  });

  it.each([
    ["name", 5, "must be text"],
    ["show_name", "yes", "true or false"],
    ["water_alert", "10", "must be a number"],
    ["ring_source", "best", "does not know"],
    ["pm25_scale", 3, "does not know"],
    ["pm25_thresholds", [1, 2], "three numbers"],
    ["pm25_thresholds", "1,2,3", "three numbers"],
    ["hide", ["fan"], "known names"],
    ["hide", "wick", "known names"],
    ["readings", [{ icon: "mdi:a" }], "needs an entity"],
    ["readings", [{ entity: "sensor.x", name: "X" }], "needs an entity"],
    ["readings", [{ entity: "sensor.x", icon: 1 }], "needs an entity"],
    ["readings", { entity: "sensor.x" }, "needs an entity"],
    ["entities", { co2: "sensor.x" }, "does not know"],
    ["entities", { pm25: 1 }, "must be text"],
    ["entities", ["sensor.x"], "known names"],
  ])("refuses %s: %j", (key, value, message) => {
    expect(() => {
      assertConfig({ ...valid, [key]: value });
    }).toThrow(message);
  });
});

describe("card picker", () => {
  it("starts with a purifier of the integration", () => {
    expect(stubConfig(makeHass())).toEqual({ entity: expect.stringMatching(/^fan\./) as unknown });
    expect(discover(makeHass(), stubConfig(makeHass()).entity).kind).toBe("purifier");
  });

  it("prefers the entities Home Assistant suggests", () => {
    expect(stubConfig(makeHass(), [DEVICES.ac0850])).toEqual({ entity: DEVICES.ac0850 });
    expect(stubConfig(makeHass(), [], [DEVICES.ac3858, "sensor.x"])).toEqual({
      entity: DEVICES.ac3858,
    });
  });

  it("takes another device when there is no purifier, and nothing when there is no device", () => {
    const only = (ids: string[]): HomeAssistant => {
      const hass = makeHass();
      return {
        ...hass,
        entities: Object.fromEntries(
          Object.entries(hass.entities).filter(([id, e]) => ids.includes(id) || !e?.device_id),
        ),
      };
    };
    expect(stubConfig(only([DEVICES.cx5120]))).toEqual({ entity: DEVICES.cx5120 });
    expect(stubConfig(only([]))).toEqual({ entity: "" });
  });

  it("suggests the card for the integration's devices only", () => {
    const hass = makeHass();
    expect(entitySuggestion(hass, DEVICES.hu1509, TYPE)).toEqual({
      config: { type: TYPE, entity: DEVICES.hu1509 },
    });
    expect(entitySuggestion(hass, "sensor.bedroom_pm2_5", TYPE)).toBeNull();
    expect(entitySuggestion(hass, "light.bedroom_display_backlight", TYPE)).toBeNull();
    expect(entitySuggestion(hass, "fan.gone", TYPE)).toBeNull();
  });
});
