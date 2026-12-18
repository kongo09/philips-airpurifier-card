// "npm run sim -- <device> [key=value ...] [--offline | --online | --reset]"
//
// Changes a simulated device of the test Home Assistant through the pap_sim
// actions. <device> is a file name in dev/status without ".json". Values are
// read as JSON where they parse ("40", "true", '"PM2.5"'), else as text.
//
//   npm run sim -- ac2729 pm25=40 iaql=7
//   npm run sim -- ac0850 D05-14=50
//   npm run sim -- ac2889 --offline
//   npm run sim -- ac2729 --reset
const BASE = process.env.HA_URL ?? "http://homeassistant:8123";
const CLIENT_ID = `${BASE}/`;

const [device, ...rest] = process.argv.slice(2);
if (!device || device.startsWith("-")) {
  console.error("Usage: npm run sim -- <device> [key=value ...] [--offline | --online | --reset]");
  process.exit(1);
}

const values = {};
let offline;
let reset = false;
for (const arg of rest) {
  if (arg === "--offline") offline = true;
  else if (arg === "--online") offline = false;
  else if (arg === "--reset") reset = true;
  else {
    const at = arg.indexOf("=");
    if (at < 1) throw new Error(`Not key=value: ${arg}`);
    const raw = arg.slice(at + 1);
    let value;
    try {
      value = JSON.parse(raw);
    } catch {
      value = raw;
    }
    values[arg.slice(0, at)] = value;
  }
}

async function post(path, body, headers = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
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
const auth = { Authorization: `Bearer ${token}` };

if (reset) {
  await post("/api/services/pap_sim/reset", { device }, auth);
  console.log(`${device}: reset to dev/status/${device}.json`);
} else {
  await post(
    "/api/services/pap_sim/set",
    { device, values, ...(offline === undefined ? {} : { offline }) },
    auth,
  );
  console.log(
    `${device}: ${JSON.stringify(values)}${offline === undefined ? "" : ` offline=${offline}`}`,
  );
}
