// From Home Assistant's state to what the card shows: one view object that
// the element renders without further decisions.
import { deviceName, discover } from "./discovery";
import type { Discovery } from "./discovery";
import { numeric, pm25Thresholds, ringLevel } from "./level";
import type { Level } from "./level";
import { MAINTENANCE_ORDER, hideKeyOf, maintenanceState, thresholdsFrom } from "./maintenance";
import type { MaintenanceRole, MaintenanceState } from "./maintenance";
import { preferredIndex, primaryReading, secondaryReadings } from "./readings";
import type { Reading, ReadingKey } from "./readings";
import type {
  DeviceKind,
  HassEntity,
  HomeAssistant,
  IndexKey,
  PhilipsAirpurifierCardConfig,
} from "./types";

export type Status = "on" | "off" | "unavailable" | "missing" | "empty";

/** The ring's look. The level tones follow the device's air quality light. */
export type Tone =
  | "good"
  | "fair"
  | "poor"
  | "very_poor"
  | "neutral"
  | "heating"
  | "humidifying"
  | "off"
  | "unavailable";

const LEVEL_TONES: Record<Level, Tone> = { 1: "good", 2: "fair", 3: "poor", 4: "very_poor" };

export interface ReadingView {
  key: ReadingKey;
  /** The entity whose details a tap opens. */
  entity: string;
  /** A Material Design or `pap:` icon; undefined: the entity's own icon. */
  icon?: string;
  /** Used when the `pap:` icon set is not there. */
  fallbackIcon?: string;
  value: string;
  /** False when the entity does not exist: no tap then. */
  exists: boolean;
}

export interface MaintenanceView {
  role: MaintenanceRole;
  entity: string;
  icon: string;
  fallbackIcon: string;
  state: MaintenanceState;
  value: string;
}

export interface CardView {
  status: Status;
  kind: DeviceKind;
  tone: Tone;
  level?: Level;
  /** The index that decided the level. */
  levelIndex?: IndexKey;
  preferred?: IndexKey;
  name: string;
  /** The entity whose details a tap on the ring opens. */
  entity: string;
  primary?: ReadingView;
  secondary: ReadingView[];
  maintenance: MaintenanceView[];
  discovery: Discovery;
}

const READING_ICONS: Record<Exclude<ReadingKey, "extra">, [string, string]> = {
  iai: ["pap:iai", "mdi:blur"],
  pm25: ["pap:pm25b", "mdi:blur"],
  gas: ["pap:gas", "mdi:molecule"],
  temperature: ["mdi:thermometer", "mdi:thermometer"],
  humidity: ["pap:humidity_button", "mdi:water-percent"],
  target_temperature: ["mdi:thermostat", "mdi:thermostat"],
  target_humidity: ["mdi:water-check", "mdi:water-check"],
  speed: ["mdi:fan", "mdi:fan"],
};

/** Icons of the old dashboard setup, where they exist (spec 2.3). */
function maintenanceIcon(role: MaintenanceRole, stateObj: HassEntity | undefined): string {
  switch (role) {
    case "pre_filter":
      // The NanoProtect pre-filter of newer models reports percent.
      return stateObj?.attributes.unit_of_measurement === "%"
        ? "pap:prefilter_cleaning"
        : "mdi:air-filter";
    case "hepa_filter":
      return "pap:filter_replacement";
    case "active_carbon_filter":
      return "mdi:image-filter-none";
    case "nanoprotect_filter":
      return "pap:nanoprotect_filter";
    case "water_level":
    case "water_tank":
      return "pap:water_refill";
    case "wick":
      return "pap:prefilter_wick_cleaning";
  }
}

export const NO_VALUE = "–";

const isUnavailable = (state: string) => state === "unavailable" || state === "unknown";

function formatAttribute(hass: HomeAssistant, stateObj: HassEntity, attribute: string): string {
  const value = stateObj.attributes[attribute];
  // The attributes the card shows are numbers (percentage, humidity, temperature).
  if (typeof value !== "number") return NO_VALUE;
  if (hass.formatEntityAttributeValue) {
    return hass.formatEntityAttributeValue(stateObj, attribute, value);
  }
  const tempUnit = stateObj.attributes.temperature_unit;
  const unit =
    attribute === "percentage" || attribute.endsWith("humidity")
      ? " %"
      : attribute.endsWith("temperature")
        ? ` ${typeof tempUnit === "string" ? tempUnit : "°C"}`
        : "";
  return `${String(value)}${unit}`;
}

/** Index values show no unit; gas shows as on the device, "L1" to "L4". */
function formatReading(hass: HomeAssistant, reading: Reading, stateObj: HassEntity): string {
  if (reading.attribute) return formatAttribute(hass, stateObj, reading.attribute);
  if (isUnavailable(stateObj.state)) return NO_VALUE;
  if (reading.key === "iai" || reading.key === "pm25" || reading.key === "gas") {
    const value = numeric(stateObj.state);
    if (value === undefined) return NO_VALUE;
    return reading.key === "gas" ? `L${String(value)}` : String(value);
  }
  return hass.formatEntityState(stateObj);
}

function readingView(hass: HomeAssistant, reading: Reading): ReadingView {
  const stateObj = hass.states[reading.entity];
  const [icon, fallbackIcon] =
    reading.key === "extra" ? [reading.icon, undefined] : READING_ICONS[reading.key];
  return {
    key: reading.key,
    entity: reading.entity,
    icon,
    fallbackIcon,
    value: stateObj ? formatReading(hass, reading, stateObj) : NO_VALUE,
    exists: stateObj !== undefined,
  };
}

function statusOf(entity: string, stateObj: HassEntity | undefined): Status {
  if (entity === "") return "empty";
  if (!stateObj) return "missing";
  if (isUnavailable(stateObj.state)) return "unavailable";
  if (stateObj.state === "off") return "off";
  return "on";
}

function functionTone(hass: HomeAssistant, d: Discovery): Tone {
  if (d.kind === "heater" && d.roles.climate) {
    return hass.states[d.roles.climate]?.attributes.hvac_action === "heating"
      ? "heating"
      : "neutral";
  }
  if (d.kind === "humidifier" && d.roles.humidifier) {
    return hass.states[d.roles.humidifier]?.attributes.action === "humidifying"
      ? "humidifying"
      : "neutral";
  }
  return "neutral";
}

export function buildView(hass: HomeAssistant, config: PhilipsAirpurifierCardConfig): CardView {
  const d = discover(hass, config.entity, config.entities);
  const main = hass.states[config.entity];
  const status = statusOf(config.entity, main);
  const name =
    config.name ?? deviceName(hass, d) ?? main?.attributes.friendly_name ?? config.entity;
  const base = { status, kind: d.kind, name, entity: config.entity, discovery: d };

  if (status !== "on" && status !== "off") {
    return { ...base, tone: "unavailable", secondary: [], maintenance: [] };
  }

  const preferred = preferredIndex(hass, d);
  const values: Partial<Record<IndexKey, number>> = {};
  for (const index of ["iai", "pm25", "gas"] as const) {
    const id = d.roles[index];
    const value = id ? numeric(hass.states[id]?.state) : undefined;
    if (value !== undefined) values[index] = value;
  }
  const ring = ringLevel(
    values,
    config.ring_source ?? "auto",
    preferred,
    pm25Thresholds(config.pm25_scale, config.pm25_thresholds),
  );
  // A device that is off still measures, so the ring keeps the air quality
  // (owner's decision); without it, an off device has a grey ring.
  const tone: Tone = ring
    ? LEVEL_TONES[ring.level]
    : status === "off"
      ? "off"
      : functionTone(hass, d);

  const primary = primaryReading(hass, config, d);
  const secondary = secondaryReadings(hass, config, d, primary).map((r) => readingView(hass, r));

  const thresholds = thresholdsFrom(config);
  const hidden = new Set<string>(config.hide ?? []);
  const maintenance: MaintenanceView[] = [];
  if (config.show_maintenance !== false) {
    for (const role of MAINTENANCE_ORDER) {
      const entity = d.roles[role];
      // The tank only stands in where the device reports no water level.
      if (!entity || hidden.has(hideKeyOf(role))) continue;
      if (role === "water_tank" && d.roles.water_level) continue;
      const stateObj = hass.states[entity];
      maintenance.push({
        role,
        entity,
        icon: maintenanceIcon(role, stateObj),
        fallbackIcon: role.startsWith("water") ? "mdi:water" : "mdi:air-filter",
        state: maintenanceState(role, stateObj, thresholds),
        value: stateObj ? hass.formatEntityState(stateObj) : NO_VALUE,
      });
    }
  }

  return {
    ...base,
    tone,
    level: ring?.level,
    levelIndex: ring?.index,
    preferred,
    primary: primary ? readingView(hass, primary) : undefined,
    secondary,
    maintenance,
  };
}

/**
 * The entities whose changes the card shows: every role found, the main
 * entity and the extra rows. The card renders again only when one of them
 * changes (or the registries do).
 */
export function watchedEntities(view: CardView, config: PhilipsAirpurifierCardConfig): string[] {
  const ids = new Set<string>([config.entity, ...Object.values(view.discovery.roles)]);
  if (view.primary) ids.add(view.primary.entity);
  for (const extra of config.readings ?? []) ids.add(extra.entity);
  return [...ids].filter((id) => id !== "");
}
