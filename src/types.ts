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
  config?: { version?: string };
  /** The user's language, e.g. "de". */
  language?: string;
  /** Home Assistant's own texts. Changes identity when translations load. */
  localize?: (key: string) => string;
  themes?: { darkMode?: boolean };
}

export interface PhilipsAirpurifierCardConfig {
  type: string;
  entity: string;
  name?: string;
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
}

declare global {
  const __VERSION__: string;

  interface Window {
    customCards?: CustomCardEntry[];
  }
}
