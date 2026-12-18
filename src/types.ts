// The parts of Home Assistant's frontend API the card uses. Typed here so the
// card has no dependency on the frontend's own (unpublished) types.

export interface HassEntity {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown> & {
    friendly_name?: string;
    unit_of_measurement?: string;
    icon?: string;
  };
}

/** An entry of `hass.entities`, the entity registry as the frontend sees it. */
export interface EntityRegistryDisplayEntry {
  entity_id: string;
  device_id?: string | null;
  platform?: string;
  translation_key?: string | null;
  /** "config" or "diagnostic" for the entity categories, absent otherwise. */
  entity_category?: string | null;
  name?: string | null;
  hidden?: boolean;
}

/** An entry of `hass.devices`. */
export interface DeviceRegistryEntry {
  id: string;
  model?: string | null;
  manufacturer?: string | null;
  name?: string | null;
  name_by_user?: string | null;
}

export interface HomeAssistant {
  states: Record<string, HassEntity | undefined>;
  entities: Record<string, EntityRegistryDisplayEntry | undefined>;
  devices: Record<string, DeviceRegistryEntry | undefined>;
  formatEntityState(stateObj: HassEntity, state?: string): string;
  /** Since Home Assistant 2023.9. */
  formatEntityAttributeValue?(stateObj: HassEntity, attribute: string, value?: unknown): string;
  config?: { version?: string };
  /** The user's language, e.g. "de". */
  language?: string;
  /** Home Assistant's own texts. Changes identity when translations load. */
  localize?: (key: string, values?: Record<string, string>) => string;
  themes?: { darkMode?: boolean };
}

/** The three air quality indexes a Philips device can measure. */
export type IndexKey = "iai" | "pm25" | "gas";

/** The roles the card fills from the device's entities. */
export type SensorRole =
  | IndexKey
  | "temperature"
  | "humidity"
  | "pre_filter"
  | "hepa_filter"
  | "active_carbon_filter"
  | "nanoprotect_filter"
  | "wick"
  | "water_level"
  | "water_tank"
  | "preferred_index";

/** The device's entities that can be the card's main entity. */
export type ControlRole = "fan" | "humidifier" | "climate";

export type Role = SensorRole | ControlRole;

/** What the device is, for the ring and the primary reading (spec 3.6). */
export type DeviceKind = "purifier" | "heater" | "humidifier" | "fan";

export type Pm25Scale = "standard" | "china" | "india" | "custom";

export type RingSource = "auto" | "preferred" | IndexKey;

/** Rows and icons that `hide` can name. */
export type HideKey =
  | IndexKey
  | "temperature"
  | "humidity"
  | "target_temperature"
  | "target_humidity"
  | "pre_filter"
  | "hepa_filter"
  | "active_carbon_filter"
  | "nanoprotect_filter"
  | "wick"
  | "water";

export interface ExtraReading {
  entity: string;
  icon?: string;
}

export interface PhilipsAirpurifierCardConfig {
  type: string;
  entity: string;
  name?: string;
  show_name?: boolean;
  ring_source?: RingSource;
  pm25_scale?: Pm25Scale;
  /** Upper limits of blue, blue-purple and purple-red, with pm25_scale: custom. */
  pm25_thresholds?: [number, number, number];
  /** "auto", an index, or an entity ID. */
  primary?: string;
  show_maintenance?: boolean;
  filter_hours_warning?: number;
  filter_hours_alert?: number;
  filter_percent_warning?: number;
  filter_percent_alert?: number;
  water_warning?: number;
  water_alert?: number;
  hide?: HideKey[];
  readings?: ExtraReading[];
  /** Replaces what discovery found, per role. */
  entities?: Partial<Record<Role, string>>;
  debug?: boolean;
}

export interface GridOptions {
  columns?: number | "full";
  rows?: number | "auto";
  min_columns?: number;
  max_columns?: number;
  min_rows?: number;
  max_rows?: number;
}

export interface CustomCardEntry {
  type: string;
  name?: string;
  description?: string;
  preview?: boolean;
  documentationURL?: string;
  /** Since Home Assistant 2026.6: a card for an entity the user picked first. */
  getEntitySuggestion?: (
    hass: HomeAssistant,
    entityId: string,
  ) => { config: PhilipsAirpurifierCardConfig } | null;
}

/** Home Assistant's card helpers, used to load its form element. */
export interface CardHelpers {
  createCardElement: (config: { type: string }) => unknown;
}

declare global {
  const __VERSION__: string;

  interface Window {
    customCards?: CustomCardEntry[];
    /** Icon sets registered by integrations; the integration's is "pap". */
    customIcons?: Record<string, unknown>;
    loadCardHelpers?: () => Promise<CardHelpers>;
  }
}
