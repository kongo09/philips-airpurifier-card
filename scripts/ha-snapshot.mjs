// "npm run ha:snapshot": writes test/fixtures/ha-snapshot.json, the registries
// and states of the test Home Assistant's simulated devices, in the shape the
// frontend gives a card (hass.entities, hass.devices, hass.states). The unit
// tests build on it. Run it after "npm run sim -- <device> --reset" for every
// device, so the snapshot holds the status files as they are in dev/status.
import { writeFileSync } from "node:fs";

const BASE = process.env.HA_URL ?? "http://homeassistant:8123";
const CLIENT_ID = `${BASE}/`;
const PLATFORM = "philips_airpurifier_coap";
const OUT = "test/fixtures/ha-snapshot.json";

async function post(path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${path} failed: ${res.status} ${await res.text()}`);
  return res.json();
}

const flow = await post("/auth/login_flow", {
  client_id: CLIENT_ID,
  handler: ["homeassistant", null],
  redirect_uri: CLIENT_ID,
});
const done = await post(`/auth/login_flow/${flow.flow_id}`, {
  username: "dev",
  password: "dev-dev-dev",
  client_id: CLIENT_ID,
});
const tokenRes = await fetch(`${BASE}/auth/token`, {
  method: "POST",
  body: new URLSearchParams({
    grant_type: "authorization_code",
    code: done.result,
    client_id: CLIENT_ID,
  }),
});
const { access_token: token } = await tokenRes.json();

const ws = new WebSocket(`${BASE.replace(/^http/, "ws")}/api/websocket`);
let id = 0;
const waiting = new Map();
await new Promise((resolve, reject) => {
  ws.onerror = () => {
    reject(new Error("WebSocket to Home Assistant failed."));
  };
  ws.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.type === "auth_required") {
      ws.send(JSON.stringify({ type: "auth", access_token: token }));
    } else if (message.type === "auth_ok") resolve();
    else if (message.type === "result") {
      waiting.get(message.id)?.(message.result);
      waiting.delete(message.id);
    }
  };
});
const send = (message) =>
  new Promise((resolve) => {
    waiting.set(++id, resolve);
    ws.send(JSON.stringify({ id, ...message }));
  });

const display = await send({ type: "config/entity_registry/list_for_display" });
const deviceList = await send({ type: "config/device_registry/list" });
const stateList = await send({ type: "get_states" });
ws.close();

// The frontend's own mapping of list_for_display (short keys) to hass.entities.
const entities = {};
for (const e of display.entities) {
  if (e.pl !== PLATFORM) continue;
  entities[e.ei] = {
    entity_id: e.ei,
    device_id: e.di ?? null,
    platform: e.pl,
    translation_key: e.tk ?? null,
    ...(e.ec === undefined ? {} : { entity_category: display.entity_categories[e.ec] }),
    ...(e.en === undefined ? {} : { name: e.en }),
    ...(e.hb ? { hidden: true } : {}),
  };
}
const deviceIds = new Set(Object.values(entities).map((e) => e.device_id));
const devices = {};
for (const d of deviceList) {
  if (!deviceIds.has(d.id)) continue;
  devices[d.id] = {
    id: d.id,
    name: d.name,
    name_by_user: d.name_by_user,
    model: d.model,
    manufacturer: d.manufacturer,
  };
}
const states = {};
for (const s of stateList) {
  if (!(s.entity_id in entities)) continue;
  states[s.entity_id] = { entity_id: s.entity_id, state: s.state, attributes: s.attributes };
}

writeFileSync(OUT, `${JSON.stringify({ entities, devices, states }, null, 1)}\n`);
console.log(
  `${OUT}: ${Object.keys(devices).length} devices, ${Object.keys(entities).length} entities.`,
);
