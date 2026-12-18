// Test states from the test Home Assistant (test/fixtures/ha-snapshot.json,
// written by "npm run ha:snapshot"): nine simulated devices with the
// entities, registry entries and states the real integration gives them.
import snapshot from "./fixtures/ha-snapshot.json";
import type {
  DeviceRegistryEntry,
  EntityRegistryDisplayEntry,
  HassEntity,
  HomeAssistant,
} from "../src/types";

/** The main entity of each simulated device. */
export const DEVICES = {
  ac2729: "fan.bedroom",
  ac0850: "fan.study",
  ac2889: "fan.living_room",
  ac3858: "fan.kitchen",
  ac3420: "fan.nursery",
  amf870: "fan.office",
  cx5120: "climate.workshop",
  cx3550: "fan.hallway",
  hu1509: "humidifier.guestroom",
} as const;

type Changes = Record<string, string | { state?: string; attributes?: Record<string, unknown> }>;

/**
 * A `hass` object from the snapshot. `changes` sets an entity's state, or
 * state and attributes; null removes the entity's state.
 */
export function makeHass(changes: Changes = {}, remove: string[] = []): HomeAssistant {
  const states: Record<string, HassEntity> = structuredClone(
    snapshot.states as unknown as Record<string, HassEntity>,
  );
  for (const [id, change] of Object.entries(changes)) {
    const current = states[id] ?? { entity_id: id, state: "", attributes: {} };
    if (typeof change === "string") {
      states[id] = { ...current, state: change };
    } else {
      states[id] = {
        ...current,
        state: change.state ?? current.state,
        attributes: { ...current.attributes, ...change.attributes },
      };
    }
  }
  for (const id of remove) Reflect.deleteProperty(states, id);
  return {
    states,
    entities: structuredClone(
      snapshot.entities as unknown as Record<string, EntityRegistryDisplayEntry>,
    ),
    devices: structuredClone(snapshot.devices as unknown as Record<string, DeviceRegistryEntry>),
    // Enough like Home Assistant's own: the state and its unit.
    formatEntityState: (stateObj) => {
      const unit = stateObj.attributes.unit_of_measurement;
      return unit ? `${stateObj.state} ${unit}` : stateObj.state;
    },
  };
}
