// The `debug` option: a block of text on the card to copy into a bug report.
// It holds entity IDs, states and the device model, never tokens, addresses
// or user names. Left in English on purpose: it is read by the maintainer.
import type { CardView } from "./model";
import type { HomeAssistant, PhilipsAirpurifierCardConfig, Role } from "./types";

export function debugText(
  version: string,
  hass: HomeAssistant,
  config: PhilipsAirpurifierCardConfig,
  view: CardView,
  papIcons: boolean,
): string {
  const d = view.discovery;
  const stateOf = (id: string) => hass.states[id]?.state ?? "(no state)";
  const entry = hass.entities[config.entity];
  const device = d.deviceId ? hass.devices[d.deviceId] : undefined;

  const lines = [
    `philips-airpurifier-card ${version}`,
    `Home Assistant ${hass.config?.version ?? "?"}, language ${hass.language ?? "?"}`,
    `entity: ${config.entity} = ${stateOf(config.entity)}`,
    `integration: ${entry?.platform ?? "none"}${d.supported ? "" : " (not philips_airpurifier_coap: nothing is found)"}`,
    `model: ${device?.model ?? "?"}, kind: ${view.kind}`,
    `pap icons: ${papIcons ? "loaded" : "missing (fallback icons shown)"}`,
  ];
  for (const [role, id] of Object.entries(d.roles) as [Role, string][]) {
    lines.push(`${role}: ${id} = ${stateOf(id)} (${d.source[role] ?? "?"})`);
  }
  lines.push(
    `status: ${view.status}, tone: ${view.tone}, level: ${String(view.level ?? "none")} from ${view.levelIndex ?? "none"}`,
    `preferred index: ${view.preferred ?? "none"}, ring_source: ${config.ring_source ?? "auto"}, pm25_scale: ${config.pm25_scale ?? "standard"}`,
    `primary: ${view.primary ? `${view.primary.key} ${view.primary.entity}` : "none"}`,
    `rows: ${view.secondary.map((r) => r.key).join(", ") || "none"}`,
    `maintenance: ${view.maintenance.map((m) => `${m.role} ${m.state}`).join(", ") || "none"}`,
  );
  return lines.join("\n");
}
