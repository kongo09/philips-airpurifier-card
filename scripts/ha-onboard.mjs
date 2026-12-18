// Prepares the dev container's Home Assistant: completes the onboarding, so
// the dashboard is reachable without clicking through the wizard, downloads the
// philips_airpurifier_coap integration, and adds one simulated device per file
// in dev/status through the integration's own config flow. Safe to run again:
// it only does what is still missing.
//
// The account is for the local test instance only (published on 127.0.0.1).
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";

const BASE = process.env.HA_URL ?? "http://homeassistant:8123";
const CLIENT_ID = `${BASE}/`;
const USER = { name: "Dev", username: "dev", password: "dev-dev-dev", language: "en" };

// https://github.com/kongo09/philips-airpurifier-coap, version 0.25.0, pinned
// by commit. Downloaded into Home Assistant's custom_components, which the dev
// container sees as /ha-custom.
const INTEGRATION = "philips_airpurifier_coap";
const INTEGRATION_COMMIT = "964ef214fc7de1aa6d98f9e392b7c404426f6ee5";
const INTEGRATION_DIR = `/ha-custom/${INTEGRATION}`;

// The status files: the repository's copies in dev/status, the live ones in
// the pap_sim volume that the integration's stand-in client reads.
const STATUS_SOURCE = "dev/status";
const SIM_DIR = "/pap-sim";

async function waitForHa() {
  for (let attempt = 0; attempt < 90; attempt++) {
    try {
      const res = await fetch(`${BASE}/api/onboarding`);
      if (res.ok) return await res.json();
      // 404 means onboarding is finished and the endpoint is gone.
      if (res.status === 404) return [];
    } catch {
      // Not up yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  throw new Error(`Home Assistant did not answer at ${BASE} within 3 minutes.`);
}

async function post(path, body, token) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body ?? {}),
  });
  if (!res.ok) {
    throw new Error(`${path} failed: ${res.status} ${await res.text()}`);
  }
  return res.headers.get("content-type")?.includes("json") ? res.json() : undefined;
}

async function get(path, token) {
  const res = await fetch(`${BASE}${path}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`${path} failed: ${res.status} ${await res.text()}`);
  return res.json();
}

async function tokenFor(code) {
  const res = await fetch(`${BASE}/auth/token`, {
    method: "POST",
    body: new URLSearchParams({ grant_type: "authorization_code", code, client_id: CLIENT_ID }),
  });
  if (!res.ok) throw new Error(`/auth/token failed: ${res.status} ${await res.text()}`);
  return (await res.json()).access_token;
}

async function login() {
  const flow = await post("/auth/login_flow", {
    client_id: CLIENT_ID,
    handler: ["homeassistant", null],
    redirect_uri: CLIENT_ID,
  });
  const done = await post(`/auth/login_flow/${flow.flow_id}`, {
    username: USER.username,
    password: USER.password,
    client_id: CLIENT_ID,
  });
  return tokenFor(done.result);
}

/** Downloads the integration when it is missing. True when Home Assistant must restart. */
async function downloadIntegration() {
  if (existsSync(`${INTEGRATION_DIR}/manifest.json`)) return false;
  if (!existsSync("/ha-custom")) {
    throw new Error("/ha-custom is missing: recreate the containers (docker compose up -d).");
  }
  const repo = "kongo09/philips-airpurifier-coap";
  const url = `https://github.com/${repo}/archive/${INTEGRATION_COMMIT}.tar.gz`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download of the integration failed: ${res.status} ${url}`);
  const archive = "/tmp/pap.tar.gz";
  writeFileSync(archive, Buffer.from(await res.arrayBuffer()));
  rmSync(INTEGRATION_DIR, { recursive: true, force: true });
  mkdirSync(INTEGRATION_DIR, { recursive: true });
  execFileSync("tar", [
    "-xzf",
    archive,
    "-C",
    INTEGRATION_DIR,
    "--strip-components=3",
    `philips-airpurifier-coap-${INTEGRATION_COMMIT}/custom_components/${INTEGRATION}`,
  ]);
  rmSync(archive);
  console.log(`Downloaded ${INTEGRATION} (${INTEGRATION_COMMIT.slice(0, 7)}).`);
  return true;
}

/** Copies the status files that are not in the volume yet. Returns all device names. */
function prepareStatusFiles() {
  if (!existsSync(SIM_DIR)) {
    throw new Error(`${SIM_DIR} is missing: recreate the containers (docker compose up -d).`);
  }
  const devices = [];
  for (const file of readdirSync(STATUS_SOURCE).sort()) {
    if (!file.endsWith(".json")) continue;
    devices.push(file.slice(0, -".json".length));
    if (!existsSync(`${SIM_DIR}/${file}`)) {
      copyFileSync(`${STATUS_SOURCE}/${file}`, `${SIM_DIR}/${file}`);
    }
  }
  return devices;
}

async function restartHa(token) {
  console.log("Restarting Home Assistant so that it finds the integration ...");
  // The answer may be cut off by the restart itself.
  await post("/api/services/homeassistant/restart", {}, token).catch(() => undefined);
  await new Promise((resolve) => setTimeout(resolve, 10_000));
  await waitForHa();
  for (let attempt = 0; attempt < 90; attempt++) {
    try {
      const config = await get("/api/config", token);
      if (config.state === "RUNNING") return;
    } catch {
      // Not up yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  throw new Error("Home Assistant did not come back after the restart.");
}

/** One config entry per device, through the config flow, as a user would add it. */
async function addDevices(token, devices) {
  const entries = await get("/api/config/config_entries/entry", token);
  const hosts = new Set(
    entries.filter((entry) => entry.domain === INTEGRATION).map((entry) => entry.title),
  );
  for (const device of devices) {
    if ([...hosts].some((title) => title.toLowerCase().startsWith(device))) continue;
    const flow = await post("/api/config/config_entries/flow", { handler: INTEGRATION }, token);
    const result = await post(
      `/api/config/config_entries/flow/${flow.flow_id}`,
      { host: device },
      token,
    );
    if (result.type === "create_entry") {
      console.log(`Added ${device}: ${result.title}.`);
    } else if (result.type === "abort" && result.reason === "already_configured") {
      console.log(`${device} is already set up.`);
    } else {
      throw new Error(`Adding ${device} failed: ${JSON.stringify(result)}`);
    }
  }
}

async function setUp(token) {
  const devices = prepareStatusFiles();
  if (await downloadIntegration()) await restartHa(token);
  await addDevices(token, devices);
}

const steps = await waitForHa();
const pending = new Set(steps.filter((s) => !s.done).map((s) => s.step));

if (!pending.has("user")) {
  console.log("Onboarding is already done.");
  await setUp(await login());
  process.exit(0);
}

const { auth_code: code } = await post("/api/onboarding/users", {
  client_id: CLIENT_ID,
  ...USER,
});
const token = await tokenFor(code);

if (pending.has("core_config")) await post("/api/onboarding/core_config", {}, token);
if (pending.has("analytics")) await post("/api/onboarding/analytics", {}, token);
if (pending.has("integration")) {
  await post(
    "/api/onboarding/integration",
    { client_id: CLIENT_ID, redirect_uri: `${CLIENT_ID}?auth_callback=1` },
    token,
  );
}

console.log(`Onboarding done. User "${USER.username}", password "${USER.password}".`);
await setUp(token);
