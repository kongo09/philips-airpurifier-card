// The visual editor's form, the card picker's starting config and the entity
// suggestion (spec 5). The form is built for the chosen device, so that it
// offers only the indexes, rows, icons and thresholds that device has;
// editor-element.ts shows it with Home Assistant's own form element.
//
// The form shows every option with the value the card uses, defaults
// included, and the config it writes back leaves defaults out: a switch never
// reads "off" for something the card does, and the YAML stays short.
import { INDEX_KEYS, PLATFORM, discover } from "./discovery";
import { PM25_SCALES } from "./level";
import { localize, pageLanguage } from "./localize";
import type { StringKey } from "./localize";
import { DEFAULT_THRESHOLDS, MAINTENANCE_ORDER, hideKeyOf } from "./maintenance";
import { secondaryReadings } from "./readings";
import type {
  HideKey,
  HomeAssistant,
  IndexKey,
  PhilipsAirpurifierCardConfig,
  Pm25Scale,
  RingSource,
  Role,
  SensorRole,
} from "./types";

/** One entry of Home Assistant's form schema, as far as the card uses it. */
export interface FormSchema {
  name: string;
  type?: "grid" | "expandable";
  title?: string;
  flatten?: boolean;
  required?: boolean;
  selector?: Record<string, unknown>;
  schema?: readonly FormSchema[];
}

export interface ConfigForm {
  schema: readonly FormSchema[];
  computeLabel: (schema: FormSchema) => string | undefined;
  computeHelper: (schema: FormSchema) => string | undefined;
}

/** What the form needs to know about the chosen device. */
export interface FormDevice {
  /** The main entity belongs to the integration. */
  supported: boolean;
  indexes: IndexKey[];
  /** The rows below the primary reading the device can show. */
  rows: HideKey[];
  /** The maintenance icons it has. */
  icons: HideKey[];
  /** Which threshold pairs apply: filters in hours, in percent, a water level. */
  hours: boolean;
  percent: boolean;
  water: boolean;
  /** The entity found for each sensor role, for the helpers of the sensor fields. */
  found: Partial<Record<SensorRole, string>>;
}

export const ROW_KEYS: HideKey[] = [
  "iai",
  "pm25",
  "gas",
  "temperature",
  "target_temperature",
  "humidity",
  "target_humidity",
];

export const ICON_KEYS: HideKey[] = [
  "pre_filter",
  "hepa_filter",
  "active_carbon_filter",
  "nanoprotect_filter",
  "water",
  "wick",
];

/** The roles a sensor field in the form can replace, in the form's order. */
export const SENSOR_ROLES: SensorRole[] = [
  "iai",
  "pm25",
  "gas",
  "temperature",
  "humidity",
  "pre_filter",
  "hepa_filter",
  "active_carbon_filter",
  "nanoprotect_filter",
  "wick",
  "water_level",
  "water_tank",
  "preferred_index",
];

const SENSOR_DOMAINS: Partial<Record<SensorRole, string>> = {
  water_tank: "binary_sensor",
  preferred_index: "select",
};

/** Before a device is chosen, or for one the card does not know: everything. */
const ANY_DEVICE: FormDevice = {
  supported: false,
  indexes: INDEX_KEYS,
  rows: ROW_KEYS,
  icons: ICON_KEYS,
  hours: true,
  percent: true,
  water: true,
  found: {},
};

export function formDevice(hass: HomeAssistant, config: PhilipsAirpurifierCardConfig): FormDevice {
  const d = discover(hass, config.entity, config.entities);
  if (!d.supported) return ANY_DEVICE;
  const rows = secondaryReadings(hass, { ...config, hide: [], readings: [] }, d, undefined).map(
    (reading) => reading.key as HideKey,
  );
  const roles = MAINTENANCE_ORDER.filter((role) => d.roles[role]);
  const filters = roles.filter((role) => role !== "water_level" && role !== "water_tank");
  const unitOf = (role: SensorRole) => {
    const id = d.roles[role];
    return id ? hass.states[id]?.attributes.unit_of_measurement : undefined;
  };
  const found: Partial<Record<SensorRole, string>> = {};
  for (const role of SENSOR_ROLES) {
    const id = d.roles[role];
    if (id && d.source[role] === "device") found[role] = id;
  }
  return {
    supported: true,
    indexes: INDEX_KEYS.filter((key) => d.roles[key]),
    rows,
    icons: [...new Set(roles.map(hideKeyOf))],
    hours: filters.some((role) => unitOf(role) !== "%"),
    percent: filters.some((role) => unitOf(role) === "%"),
    water: Boolean(d.roles.water_level),
    found,
  };
}

/** The defaults the form shows and the written config leaves out. */
const DEFAULTS = {
  ring_source: "auto",
  pm25_scale: "standard",
  primary: "auto",
  show_name: false,
  show_maintenance: true,
  debug: false,
  filter_hours_warning: DEFAULT_THRESHOLDS.hoursWarning,
  filter_hours_alert: DEFAULT_THRESHOLDS.hoursAlert,
  filter_percent_warning: DEFAULT_THRESHOLDS.percentWarning,
  filter_percent_alert: DEFAULT_THRESHOLDS.percentAlert,
  water_warning: DEFAULT_THRESHOLDS.waterWarning,
  water_alert: DEFAULT_THRESHOLDS.waterAlert,
} as const;

/** Fields of the form that are not options of the card. */
const PM25_FIELDS = ["pm25_good", "pm25_fair", "pm25_poor"] as const;
const FORM_ONLY = ["rows", "icons", "primary_entity", ...PM25_FIELDS] as const;

/** The choice in the list of the large reading that shows a picker for any entity. */
export const OTHER_ENTITY = "entity";

export type FormData = Record<string, unknown>;

/** The config as the form shows it: defaults filled in, lists as check boxes. */
export function formData(config: PhilipsAirpurifierCardConfig, device: FormDevice): FormData {
  const hidden = new Set<string>(config.hide ?? []);
  const thresholds = config.pm25_thresholds ?? PM25_SCALES.standard;
  // The config's own keys first, so that the written config keeps their order.
  const data: FormData = { ...config };
  for (const [key, value] of Object.entries(DEFAULTS)) data[key] ??= value;
  data.rows = device.rows.filter((key) => !hidden.has(key));
  data.icons = device.icons.filter((key) => !hidden.has(key));
  PM25_FIELDS.forEach((field, i) => {
    data[field] = thresholds[i];
  });
  if (typeof config.primary === "string" && config.primary.includes(".")) {
    data.primary = OTHER_ENTITY;
    data.primary_entity = config.primary;
  }
  return data;
}

/**
 * The config from the form's value. Rows and icons the device does not have
 * keep their `hide` entry: the form does not show them, so it cannot have
 * changed them.
 */
export function configFromForm(
  data: FormData,
  device: FormDevice,
  previous: PhilipsAirpurifierCardConfig,
): PhilipsAirpurifierCardConfig {
  const config: Record<string, unknown> = { ...data };
  const shown = new Set([...asList(data.rows), ...asList(data.icons)]);
  const offered = new Set<string>([...device.rows, ...device.icons]);
  const hide = [
    ...(previous.hide ?? []).filter((key) => !offered.has(key)),
    ...[...device.rows, ...device.icons].filter((key) => !shown.has(key)),
  ];
  config.hide = hide.length > 0 ? hide : undefined;

  if (data.primary === OTHER_ENTITY) {
    // Until an entity is picked, the choice stays, so that the picker does.
    const entity = data.primary_entity;
    config.primary = typeof entity === "string" && entity !== "" ? entity : OTHER_ENTITY;
  }
  if (data.pm25_scale === "custom") {
    config.pm25_thresholds = PM25_FIELDS.map((field, i) => {
      const value = data[field];
      return typeof value === "number" ? value : PM25_SCALES.standard[i];
    });
  }
  for (const field of FORM_ONLY) Reflect.deleteProperty(config, field);
  for (const [key, value] of Object.entries(DEFAULTS)) {
    if (config[key] === value) Reflect.deleteProperty(config, key);
  }
  const entities = config.entities;
  if (isObject(entities)) {
    const set = Object.entries(entities).filter(([, id]) => typeof id === "string" && id !== "");
    config.entities = set.length > 0 ? Object.fromEntries(set) : undefined;
  }
  if (Array.isArray(config.readings) && config.readings.length === 0) config.readings = undefined;
  for (const [key, value] of Object.entries(config)) {
    if (value === undefined || value === "") Reflect.deleteProperty(config, key);
  }
  return config as unknown as PhilipsAirpurifierCardConfig;
}

const asList = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Labels of the card's own fields. Entity and name have Home Assistant's. */
const OWN_LABELS = new Set([
  "show_name",
  "ring_source",
  "pm25_scale",
  ...PM25_FIELDS,
  "primary",
  "primary_entity",
  "rows",
  "readings",
  "show_maintenance",
  "icons",
  "filter_hours_warning",
  "filter_hours_alert",
  "filter_percent_warning",
  "filter_percent_alert",
  "water_warning",
  "water_alert",
  "debug",
]);

const HELPERS = new Set([
  "readings",
  "debug",
  "filter_hours_warning",
  "filter_percent_warning",
  "water_warning",
]);

const isSensorRole = (name: string): name is SensorRole =>
  (SENSOR_ROLES as string[]).includes(name);

export function configForm(
  language: string,
  device: FormDevice = ANY_DEVICE,
  chosen: { scale?: unknown; primary?: unknown } = {},
): ConfigForm {
  const t = (key: StringKey, values?: Record<string, string>) => localize(key, language, values);
  const role = (key: Role | HideKey) => t(`editor.role.${key}` as StringKey);
  const select = (options: { value: string; label: string }[], extra = {}) => ({
    select: { mode: "dropdown", options, ...extra },
  });
  const checklist = (keys: HideKey[]) => ({
    select: {
      multiple: true,
      mode: "list",
      options: keys.map((value) => ({ value, label: role(value) })),
    },
  });
  const number = (unit: string, max: number) => ({
    number: { min: 0, max, step: 1, mode: "box", unit_of_measurement: unit },
  });
  const pair = (warning: string, alert: string, unit: string, max: number): FormSchema => ({
    type: "grid",
    name: "",
    schema: [
      { name: warning, selector: number(unit, max) },
      { name: alert, selector: number(unit, max) },
    ],
  });
  const ringSources: RingSource[] = [
    "auto",
    ...(device.indexes.length > 1 ? (["preferred"] as const) : []),
    ...device.indexes,
  ];
  const scales: Pm25Scale[] = ["standard", "china", "india", "custom"];

  const airQuality: FormSchema[] = [
    {
      name: "ring_source",
      selector: select(
        ringSources.map((value) => ({
          value,
          label:
            value === "auto" || value === "preferred"
              ? t(`editor.ring_source.${value}`)
              : role(value),
        })),
      ),
    },
    ...(device.indexes.includes("pm25")
      ? [
          {
            name: "pm25_scale",
            selector: select(
              scales.map((value) => ({ value, label: t(`editor.pm25_scale.${value}`) })),
            ),
          },
        ]
      : []),
    ...(chosen.scale === "custom"
      ? [
          {
            type: "grid" as const,
            name: "",
            schema: PM25_FIELDS.map((name) => ({ name, selector: number("µg/m³", 1000) })),
          },
        ]
      : []),
  ];

  const maintenance: FormSchema[] = [
    { name: "show_maintenance", selector: { boolean: {} } },
    { name: "icons", selector: checklist(device.icons) },
    ...(device.hours ? [pair("filter_hours_warning", "filter_hours_alert", "h", 10000)] : []),
    ...(device.percent ? [pair("filter_percent_warning", "filter_percent_alert", "%", 100)] : []),
    ...(device.water ? [pair("water_warning", "water_alert", "%", 100)] : []),
  ];

  return {
    schema: [
      {
        name: "entity",
        required: true,
        selector: {
          entity: { filter: [{ integration: PLATFORM, domain: ["fan", "humidifier", "climate"] }] },
        },
      },
      {
        type: "grid",
        name: "",
        schema: [
          { name: "name", selector: { text: {} } },
          { name: "show_name", selector: { boolean: {} } },
        ],
      },
      ...(device.indexes.length > 0
        ? [
            {
              type: "expandable" as const,
              name: "air_quality",
              title: t("editor.section.air_quality"),
              flatten: true,
              schema: airQuality,
            },
          ]
        : []),
      {
        type: "expandable",
        name: "readings_section",
        title: t("editor.section.readings"),
        flatten: true,
        schema: [
          {
            name: "primary",
            selector: select([
              { value: "auto", label: t("editor.primary.auto") },
              ...device.indexes.map((value) => ({ value, label: role(value) })),
              { value: OTHER_ENTITY, label: t("editor.primary.entity") },
            ]),
          },
          ...(chosen.primary === OTHER_ENTITY
            ? [{ name: "primary_entity", selector: { entity: {} } }]
            : []),
          { name: "rows", selector: checklist(device.rows) },
          {
            name: "readings",
            selector: {
              object: {
                multiple: true,
                label_field: "entity",
                fields: {
                  entity: {
                    label: t("editor.readings.entity"),
                    required: true,
                    selector: { entity: {} },
                  },
                  icon: { label: t("editor.readings.icon"), selector: { icon: {} } },
                },
              },
            },
          },
        ],
      },
      ...(device.icons.length > 0
        ? [
            {
              type: "expandable" as const,
              name: "maintenance",
              title: t("editor.section.maintenance"),
              flatten: true,
              schema: maintenance,
            },
          ]
        : []),
      {
        type: "expandable",
        // Not flattened: the fields are the keys of `entities`.
        name: "entities",
        title: t("editor.section.entities"),
        schema: SENSOR_ROLES.map((key) => ({
          name: key,
          selector: { entity: { filter: { domain: SENSOR_DOMAINS[key] ?? "sensor" } } },
        })),
      },
      { name: "debug", selector: { boolean: {} } },
    ],
    computeLabel: ({ name }) => {
      if (isSensorRole(name)) return role(name);
      return OWN_LABELS.has(name) ? t(`editor.${name}` as StringKey) : undefined;
    },
    computeHelper: ({ name }) => {
      if (isSensorRole(name)) {
        const found = device.found[name];
        if (!device.supported) return undefined;
        return found ? t("editor.found", { entity: found }) : t("editor.not_found");
      }
      return HELPERS.has(name) ? t(`editor.${name}.helper` as StringKey) : undefined;
    },
  };
}

type Problem = "text" | "boolean" | "number" | "choice" | "list" | "thresholds" | "readings";

const RING_SOURCES = new Set(["auto", "preferred", ...INDEX_KEYS]);
const SCALES = new Set(["standard", "china", "india", "custom"]);
const HIDE_KEYS = new Set<string>([...ROW_KEYS, ...ICON_KEYS]);
const ROLES = new Set<string>([...SENSOR_ROLES, "fan", "humidifier", "climate"]);

/**
 * Whether the form can show this config. If not, Home Assistant offers the
 * YAML editor instead of a form that would lose the value.
 */
export function assertConfig(config: Record<string, unknown>): void {
  const fail = (option: string, problem: Problem): never => {
    throw new Error(localize(`error.option_${problem}`, pageLanguage(), { option }));
  };
  for (const key of ["entity", "name", "primary"]) {
    if (config[key] !== undefined && typeof config[key] !== "string") fail(key, "text");
  }
  for (const key of ["show_name", "show_maintenance", "debug"]) {
    if (config[key] !== undefined && typeof config[key] !== "boolean") fail(key, "boolean");
  }
  for (const key of Object.keys(DEFAULTS).filter((k) => /warning|alert/.test(k))) {
    if (config[key] !== undefined && typeof config[key] !== "number") fail(key, "number");
  }
  const choice = (key: string, allowed: Set<string>) => {
    const value = config[key];
    if (value !== undefined && (typeof value !== "string" || !allowed.has(value))) {
      fail(key, "choice");
    }
  };
  choice("ring_source", RING_SOURCES);
  choice("pm25_scale", SCALES);
  const thresholds = config.pm25_thresholds;
  if (
    thresholds !== undefined &&
    !(
      Array.isArray(thresholds) &&
      thresholds.length === 3 &&
      thresholds.every((v) => typeof v === "number")
    )
  ) {
    fail("pm25_thresholds", "thresholds");
  }
  const hide = config.hide;
  if (
    hide !== undefined &&
    !(Array.isArray(hide) && hide.every((v) => typeof v === "string" && HIDE_KEYS.has(v)))
  ) {
    fail("hide", "list");
  }
  const readings = config.readings;
  if (
    readings !== undefined &&
    !(
      Array.isArray(readings) &&
      readings.every(
        (r) =>
          isObject(r) &&
          typeof r.entity === "string" &&
          (r.icon === undefined || typeof r.icon === "string") &&
          Object.keys(r).every((k) => k === "entity" || k === "icon"),
      )
    )
  ) {
    fail("readings", "readings");
  }
  const entities = config.entities;
  if (entities === undefined) return;
  if (!isObject(entities)) return fail("entities", "list");
  for (const [key, value] of Object.entries(entities)) {
    if (!ROLES.has(key)) fail(`entities.${key}`, "choice");
    if (typeof value !== "string") fail(`entities.${key}`, "text");
  }
}

const CONTROL_DOMAINS = ["fan", "humidifier", "climate"];

/** One of the integration's fan, humidifier or climate entities. */
function isMainEntity(hass: HomeAssistant, entityId: string): boolean {
  const entry = hass.entities[entityId];
  return (
    entry?.platform === PLATFORM &&
    entry.translation_key === "pap" &&
    CONTROL_DOMAINS.includes(entityId.split(".", 1)[0] ?? "")
  );
}

/**
 * The config the card picker starts with: a device of the integration, one
 * with air quality sensors first; an empty card to fill in if there is none.
 */
export function stubConfig(
  hass: HomeAssistant,
  entities: readonly string[] = [],
  entitiesFallback: readonly string[] = [],
): Omit<PhilipsAirpurifierCardConfig, "type"> {
  const candidates = [...entities, ...entitiesFallback, ...Object.keys(hass.entities)].filter(
    (id) => isMainEntity(hass, id),
  );
  const purifier = candidates.find((id) => discover(hass, id).kind === "purifier");
  return { entity: purifier ?? candidates[0] ?? "" };
}

/** Offered when the user picks an entity first: only for the integration's devices. */
export function entitySuggestion(
  hass: HomeAssistant,
  entityId: string,
  type: string,
): { config: PhilipsAirpurifierCardConfig } | null {
  if (!isMainEntity(hass, entityId)) return null;
  return { config: { type, entity: entityId } };
}
