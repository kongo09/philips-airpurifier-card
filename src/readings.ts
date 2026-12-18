// Which readings the ring shows, in which order (spec 3.4).
import { INDEX_KEYS } from "./discovery";
import type { Discovery } from "./discovery";
import type { HideKey, HomeAssistant, IndexKey, PhilipsAirpurifierCardConfig } from "./types";

export type ReadingKey =
  | IndexKey
  | "temperature"
  | "humidity"
  | "target_temperature"
  | "target_humidity"
  | "speed"
  | "extra";

export interface Reading {
  key: ReadingKey;
  /** The entity whose state (or attribute) is shown and whose details a tap opens. */
  entity: string;
  /** Show this attribute of the entity instead of its state. */
  attribute?: string;
  /** Only for extra rows: the icon from the config. */
  icon?: string;
}

/** The fan's `preferred_index` and the select's states, as index keys. */
const PREFERRED: Record<string, IndexKey> = {
  indoor_allergen_index: "iai",
  pm25: "pm25",
  gas_level: "gas",
  // Older versions of the integration wrote the device's own words.
  IAI: "iai",
  "PM2.5": "pm25",
};

export function isIndexKey(value: string | undefined): value is IndexKey {
  return (INDEX_KEYS as string[]).includes(value ?? "");
}

/** The index the device shows on its own display. */
export function preferredIndex(hass: HomeAssistant, d: Discovery): IndexKey | undefined {
  const fan = d.roles.fan ? hass.states[d.roles.fan] : undefined;
  const attribute = fan?.attributes.preferred_index;
  if (typeof attribute === "string" && attribute in PREFERRED) return PREFERRED[attribute];
  const select = d.roles.preferred_index ? hass.states[d.roles.preferred_index] : undefined;
  if (select && select.state in PREFERRED) return PREFERRED[select.state];
  return undefined;
}

function indexReading(d: Discovery, key: IndexKey): Reading | undefined {
  const entity = d.roles[key];
  return entity ? { key, entity } : undefined;
}

function temperatureReading(hass: HomeAssistant, d: Discovery): Reading | undefined {
  if (d.roles.temperature) return { key: "temperature", entity: d.roles.temperature };
  const climate = d.roles.climate ? hass.states[d.roles.climate] : undefined;
  if (climate && typeof climate.attributes.current_temperature === "number") {
    return { key: "temperature", entity: climate.entity_id, attribute: "current_temperature" };
  }
  return undefined;
}

function humidityReading(hass: HomeAssistant, d: Discovery): Reading | undefined {
  if (d.roles.humidity) return { key: "humidity", entity: d.roles.humidity };
  const humidifier = d.roles.humidifier ? hass.states[d.roles.humidifier] : undefined;
  if (humidifier && typeof humidifier.attributes.current_humidity === "number") {
    return { key: "humidity", entity: humidifier.entity_id, attribute: "current_humidity" };
  }
  return undefined;
}

/**
 * The large reading in the middle. First match: the config's choice, the
 * device's preferred index, the first index it has, then by kind: a heater's
 * temperature, a humidifier's humidity, a fan's speed.
 */
export function primaryReading(
  hass: HomeAssistant,
  config: PhilipsAirpurifierCardConfig,
  d: Discovery,
): Reading | undefined {
  const choice = config.primary ?? "auto";
  if (isIndexKey(choice)) {
    const reading = indexReading(d, choice);
    if (reading) return reading;
  } else if (choice !== "auto" && choice.includes(".")) {
    return { key: "extra", entity: choice };
  }
  const preferred = preferredIndex(hass, d);
  if (preferred) {
    const reading = indexReading(d, preferred);
    if (reading) return reading;
  }
  for (const key of INDEX_KEYS) {
    const reading = indexReading(d, key);
    if (reading) return reading;
  }
  if (d.kind === "heater") return temperatureReading(hass, d);
  if (d.kind === "humidifier") return humidityReading(hass, d);
  const fan = d.roles.fan ? hass.states[d.roles.fan] : undefined;
  if (fan && typeof fan.attributes.percentage === "number") {
    return { key: "speed", entity: fan.entity_id, attribute: "percentage" };
  }
  return undefined;
}

/**
 * The rows below the primary reading. A target row only for a device whose
 * kind it is (a heater's target temperature, a humidifier's target humidity):
 * a purifier with a humidifier keeps its three rows, as in the reference.
 */
export function secondaryReadings(
  hass: HomeAssistant,
  config: PhilipsAirpurifierCardConfig,
  d: Discovery,
  primary: Reading | undefined,
): Reading[] {
  const candidates: (Reading | undefined)[] = [
    ...INDEX_KEYS.map((key) => indexReading(d, key)),
    temperatureReading(hass, d),
    d.kind === "heater" && d.roles.climate
      ? { key: "target_temperature", entity: d.roles.climate, attribute: "temperature" }
      : undefined,
    humidityReading(hass, d),
    d.kind === "humidifier" && d.roles.humidifier
      ? { key: "target_humidity", entity: d.roles.humidifier, attribute: "humidity" }
      : undefined,
  ];
  const hidden = new Set<string>(config.hide ?? ([] as HideKey[]));
  const rows = candidates.filter(
    (r): r is Reading =>
      r !== undefined &&
      !hidden.has(r.key) &&
      !(primary && r.key === primary.key && r.entity === primary.entity) &&
      !(primary?.key === "extra" && !r.attribute && r.entity === primary.entity),
  );
  for (const extra of config.readings ?? []) {
    if (extra.entity && extra.entity !== primary?.entity) {
      rows.push({ key: "extra", entity: extra.entity, icon: extra.icon });
    }
  }
  return rows;
}
