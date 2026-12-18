import { describe, expect, it } from "vitest";
import { deviceName, discover, kindOf } from "../src/discovery";
import { DEVICES, makeHass } from "./fixtures";

describe("discovery on the nine test devices", () => {
  const hass = makeHass();

  it.each([
    [
      "ac2729",
      "purifier",
      {
        fan: "fan.bedroom",
        humidifier: "humidifier.bedroom",
        iai: "sensor.bedroom_indoor_allergen_index",
        pm25: "sensor.bedroom_pm2_5",
        temperature: "sensor.bedroom_temperature",
        humidity: "sensor.bedroom_humidity",
        pre_filter: "sensor.bedroom_pre_filter",
        hepa_filter: "sensor.bedroom_hepa_filter",
        active_carbon_filter: "sensor.bedroom_active_carbon_filter",
        wick: "sensor.bedroom_wick",
        water_level: "sensor.bedroom_water_level",
        water_tank: "binary_sensor.bedroom_water_tank",
        preferred_index: "select.bedroom_preferred_index",
      },
    ],
    [
      "ac0850",
      "purifier",
      {
        fan: "fan.study",
        iai: "sensor.study_indoor_allergen_index",
        pm25: "sensor.study_pm2_5",
        nanoprotect_filter: "sensor.study_nanoprotect_filter",
        preferred_index: "select.study_preferred_index",
      },
    ],
    ["ac3858", "purifier", { gas: "sensor.kitchen_total_volatile_organic_compounds" }],
    // The gas sensor without a name of its own: found by its key, not its ID.
    ["amf870", "purifier", { gas: "sensor.office" }],
    ["ac3420", "purifier", { pre_filter: "sensor.nursery_pre_filter" }],
    [
      "cx5120",
      "heater",
      {
        climate: "climate.workshop",
        fan: "fan.workshop",
        temperature: "sensor.workshop_temperature",
      },
    ],
    ["cx3550", "fan", { fan: "fan.hallway" }],
    [
      "hu1509",
      "humidifier",
      {
        humidifier: "humidifier.guestroom",
        humidity: "sensor.guestroom_humidity",
        water_tank: "binary_sensor.guestroom_water_tank",
      },
    ],
  ] as const)("%s is a %s with its sensors", (device, kind, roles) => {
    const d = discover(hass, DEVICES[device]);
    expect(d.supported).toBe(true);
    expect(d.kind).toBe(kind);
    expect(d.roles).toMatchObject(roles);
  });

  it("finds exactly the roles of the owner's simple purifier", () => {
    expect(Object.keys(discover(hass, DEVICES.ac0850).roles).sort()).toEqual(
      ["fan", "iai", "nanoprotect_filter", "pm25", "preferred_index"].sort(),
    );
  });

  it("starts from any of the device's control entities", () => {
    const d = discover(hass, "humidifier.bedroom");
    expect(d.roles.fan).toBe("fan.bedroom");
    expect(d.roles.humidifier).toBe("humidifier.bedroom");
    expect(d.source.humidifier).toBe("config");
    expect(d.source.fan).toBe("device");
    expect(discover(hass, "fan.workshop").kind).toBe("heater");
  });

  it("does not depend on the entity IDs", () => {
    const renamed = makeHass();
    const entry = renamed.entities["sensor.bedroom_pm2_5"];
    if (!entry) throw new Error("fixture");
    Reflect.deleteProperty(renamed.entities, "sensor.bedroom_pm2_5");
    renamed.entities["sensor.anything"] = { ...entry, entity_id: "sensor.anything" };
    expect(discover(renamed, DEVICES.ac2729).roles.pm25).toBe("sensor.anything");
  });

  it("lets the config replace a role", () => {
    const d = discover(hass, DEVICES.ac2729, { pm25: "sensor.other", temperature: undefined });
    expect(d.roles.pm25).toBe("sensor.other");
    expect(d.source.pm25).toBe("config");
    expect(d.roles.temperature).toBe("sensor.bedroom_temperature");
  });

  it("finds nothing for an entity of another integration or none at all", () => {
    const other = makeHass();
    other.entities["fan.other"] = { entity_id: "fan.other", platform: "demo", device_id: "x" };
    expect(discover(other, "fan.other")).toMatchObject({
      supported: false,
      kind: "fan",
      roles: { fan: "fan.other" },
    });
    expect(discover(hass, "")).toMatchObject({ supported: false, roles: {} });
    expect(discover(hass, "sensor.unknown").roles).toEqual({});
  });

  it("names the device as the user named it", () => {
    const named = makeHass();
    const d = discover(named, DEVICES.ac2729);
    expect(deviceName(named, d)).toBe("Bedroom");
    const device = named.devices[d.deviceId ?? ""];
    if (!device) throw new Error("fixture");
    device.name_by_user = "Schlafzimmer";
    expect(deviceName(named, d)).toBe("Schlafzimmer");
    expect(deviceName(named, discover(named, "fan.nothing"))).toBeUndefined();
  });

  it("knows the kind from the roles", () => {
    expect(kindOf({ pm25: "x", climate: "y" })).toBe("purifier");
    expect(kindOf({ climate: "y" })).toBe("heater");
    expect(kindOf({ humidifier: "h" })).toBe("humidifier");
    expect(kindOf({ humidifier: "h", fan: "f" })).toBe("fan");
    expect(kindOf({})).toBe("fan");
  });
});
