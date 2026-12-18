// Finds the entities that belong to the card's device (spec 2.1, 4).
//
// The card is given one entity of the philips_airpurifier_coap integration:
// the fan, the humidifier or the climate entity. Everything else is found
// through the device registry: the entities of the same device and platform,
// matched by their translation key. Entity IDs are never used to match,
// because users rename entities.
import type { ControlRole, DeviceKind, HomeAssistant, IndexKey, Role, SensorRole } from "./types";

export const PLATFORM = "philips_airpurifier_coap";

/** Translation key and domain per role. A role may have several keys. */
const SENSOR_KEYS: Record<SensorRole, { domain: string; keys: string[] }> = {
  iai: { domain: "sensor", keys: ["indoor_allergen_index"] },
  pm25: { domain: "sensor", keys: ["pm25"] },
  // Newer protocol: "gas_level" (the strings file says "gas"); older: "tvoc".
  gas: { domain: "sensor", keys: ["gas_level", "gas", "total_volatile_organic_compounds"] },
  temperature: { domain: "sensor", keys: ["temperature"] },
  humidity: { domain: "sensor", keys: ["humidity"] },
  pre_filter: { domain: "sensor", keys: ["pre_filter"] },
  hepa_filter: { domain: "sensor", keys: ["hepa_filter"] },
  active_carbon_filter: { domain: "sensor", keys: ["active_carbon_filter"] },
  nanoprotect_filter: { domain: "sensor", keys: ["nanoprotect_filter"] },
  wick: { domain: "sensor", keys: ["wick"] },
  water_level: { domain: "sensor", keys: ["water_level"] },
  water_tank: { domain: "binary_sensor", keys: ["water_tank"] },
  preferred_index: { domain: "select", keys: ["preferred_index"] },
};

const CONTROL_DOMAINS: ControlRole[] = ["fan", "humidifier", "climate"];

export const INDEX_KEYS: IndexKey[] = ["iai", "pm25", "gas"];

export interface Discovery {
  /** The card's main entity, as configured. */
  entity: string;
  /** The device of the main entity, if it has one. */
  deviceId?: string;
  /** True when the main entity belongs to the integration. */
  supported: boolean;
  kind: DeviceKind;
  /** The entity per role: configured, else found on the device. */
  roles: Partial<Record<Role, string>>;
  /** How each role was filled, for the diagnostics. */
  source: Partial<Record<Role, "config" | "device">>;
}

const domainOf = (entityId: string) => entityId.split(".", 1)[0] ?? "";

/** The device kind from the roles found (spec 3.6). */
export function kindOf(roles: Partial<Record<Role, string>>): DeviceKind {
  if (INDEX_KEYS.some((key) => roles[key])) return "purifier";
  if (roles.climate) return "heater";
  if (roles.humidifier && !roles.fan) return "humidifier";
  return "fan";
}

export function discover(
  hass: HomeAssistant,
  entity: string,
  overrides: Partial<Record<Role, string>> = {},
): Discovery {
  const roles: Partial<Record<Role, string>> = {};
  const source: Partial<Record<Role, "config" | "device">> = {};
  const main = hass.entities[entity];
  const deviceId = main?.device_id ?? undefined;
  const supported = main?.platform === PLATFORM;

  const mainDomain = domainOf(entity);
  if ((CONTROL_DOMAINS as string[]).includes(mainDomain)) {
    roles[mainDomain as ControlRole] = entity;
    source[mainDomain as ControlRole] = "config";
  }

  if (deviceId && supported) {
    // Sorted, so that the result does not depend on the registry's order.
    const siblings = Object.values(hass.entities)
      .filter((e) => e?.device_id === deviceId && e.platform === PLATFORM)
      .sort((a, b) => (a?.entity_id ?? "").localeCompare(b?.entity_id ?? ""));
    for (const sibling of siblings) {
      if (!sibling) continue;
      const domain = domainOf(sibling.entity_id);
      if (sibling.translation_key === "pap" && (CONTROL_DOMAINS as string[]).includes(domain)) {
        const role = domain as ControlRole;
        if (!roles[role]) {
          roles[role] = sibling.entity_id;
          source[role] = "device";
        }
        continue;
      }
      for (const [role, match] of Object.entries(SENSOR_KEYS) as [
        SensorRole,
        (typeof SENSOR_KEYS)[SensorRole],
      ][]) {
        if (
          !roles[role] &&
          domain === match.domain &&
          match.keys.includes(sibling.translation_key ?? "")
        ) {
          roles[role] = sibling.entity_id;
          source[role] = "device";
        }
      }
    }
  }

  for (const [role, id] of Object.entries(overrides) as [Role, string | undefined][]) {
    if (id) {
      roles[role] = id;
      source[role] = "config";
    }
  }

  return { entity, deviceId, supported, kind: kindOf(roles), roles, source };
}

/** The device's name: the user's, else the integration's. */
export function deviceName(hass: HomeAssistant, discovery: Discovery): string | undefined {
  const device = discovery.deviceId ? hass.devices[discovery.deviceId] : undefined;
  return device?.name_by_user ?? device?.name ?? undefined;
}
