// The maintenance icons: filters and water (spec 3.5).
import { numeric } from "./level";
import type { HassEntity, HideKey, PhilipsAirpurifierCardConfig, SensorRole } from "./types";

export type MaintenanceState = "ok" | "warning" | "alert" | "unknown";

export type MaintenanceRole = Extract<
  SensorRole,
  | "pre_filter"
  | "hepa_filter"
  | "active_carbon_filter"
  | "nanoprotect_filter"
  | "water_level"
  | "water_tank"
  | "wick"
>;

/** The order of the icons in the row. */
export const MAINTENANCE_ORDER: MaintenanceRole[] = [
  "pre_filter",
  "hepa_filter",
  "active_carbon_filter",
  "nanoprotect_filter",
  "water_level",
  "water_tank",
  "wick",
];

export interface MaintenanceThresholds {
  hoursWarning: number;
  hoursAlert: number;
  percentWarning: number;
  percentAlert: number;
  waterWarning: number;
  waterAlert: number;
}

export const DEFAULT_THRESHOLDS: MaintenanceThresholds = {
  hoursWarning: 72,
  hoursAlert: 24,
  percentWarning: 10,
  percentAlert: 5,
  waterWarning: 30,
  waterAlert: 10,
};

export function thresholdsFrom(config: PhilipsAirpurifierCardConfig): MaintenanceThresholds {
  return {
    hoursWarning: config.filter_hours_warning ?? DEFAULT_THRESHOLDS.hoursWarning,
    hoursAlert: config.filter_hours_alert ?? DEFAULT_THRESHOLDS.hoursAlert,
    percentWarning: config.filter_percent_warning ?? DEFAULT_THRESHOLDS.percentWarning,
    percentAlert: config.filter_percent_alert ?? DEFAULT_THRESHOLDS.percentAlert,
    waterWarning: config.water_warning ?? DEFAULT_THRESHOLDS.waterWarning,
    waterAlert: config.water_alert ?? DEFAULT_THRESHOLDS.waterAlert,
  };
}

/** The `hide` key of a role: both water sensors are "water". */
export function hideKeyOf(role: MaintenanceRole): HideKey {
  return role === "water_level" || role === "water_tank" ? "water" : role;
}

function byLimits(value: number, warning: number, alert: number): MaintenanceState {
  if (value <= alert) return "alert";
  if (value <= warning) return "warning";
  return "ok";
}

/**
 * The state of one icon. Filters compare with the hour thresholds or the
 * percent thresholds, depending on the sensor's unit (owner's decision,
 * 2026-12-18); a filter without a unit reports hours.
 */
export function maintenanceState(
  role: MaintenanceRole,
  stateObj: HassEntity | undefined,
  t: MaintenanceThresholds,
): MaintenanceState {
  if (!stateObj) return "unknown";
  if (role === "water_tank") {
    if (stateObj.state === "on") return "ok";
    if (stateObj.state === "off") return "alert";
    return "unknown";
  }
  const value = numeric(stateObj.state);
  if (value === undefined) return "unknown";
  if (role === "water_level") return byLimits(value, t.waterWarning, t.waterAlert);
  if (stateObj.attributes.unit_of_measurement === "%") {
    return byLimits(value, t.percentWarning, t.percentAlert);
  }
  return byLimits(value, t.hoursWarning, t.hoursAlert);
}
