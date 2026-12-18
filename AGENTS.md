# Notes for coding agents

This file is for AI coding agents, and the people who run them, working on a contribution
to the Philips Air Purifier Card. [README.md](README.md) explains the card to its users,
[philips-airpurifier-card-spec.md](philips-airpurifier-card-spec.md) defines its
behaviour, and [PLAN.md](PLAN.md) records the setup and the decisions taken, with dates.

## What this is

A custom dashboard card for Home Assistant (`custom:philips-airpurifier-card`) that shows a
Philips air purifier, humidifier, heater or fan as a glowing ring with its readings. It is
written in TypeScript with Lit and built by Vite into one file,
`dist/philips-airpurifier-card.js`. That file is not in the repository; the release
workflow builds it and attaches it to the GitHub release.

The card needs the custom integration
[philips-airpurifier-coap](https://github.com/kongo09/philips-airpurifier-coap)
(`philips_airpurifier_coap`). It supplies the entities and the `pap:` icons. The card
holds no Philips artwork.

## Where everything runs

Every npm script runs inside the dev container. `scripts/guard.mjs` stops a script that is
started on the host. `GUIDE_ALLOW_HOST=1` overrides this; it is meant for CI, which has no
container, so do not set it to get around the guard.

```sh
docker compose -f .devcontainer/docker-compose.yml up -d --build
# inside the "dev" container, in /workspace:
npm install
npm run check        # types, lint, tests with coverage, build
npm run ha:onboard   # once: prepares the test Home Assistant
```

The compose file starts two containers:

| Container       | What it is                                                                   |
| --------------- | ---------------------------------------------------------------------------- |
| `dev`           | Node 22, the project at `/workspace`. All npm scripts run here.              |
| `homeassistant` | A test Home Assistant at `http://127.0.0.1:8124` that loads the built card.  |

The test Home Assistant runs the real integration, downloaded at a pinned commit by
`npm run ha:onboard`. Only its client library is replaced: the image in `dev/ha/image`
installs a stand-in for `aioairctrl` that reads and writes status files instead of talking
to a device. Each file in `dev/status` is one simulated device; the onboarding copies them
into the `pap_sim` volume and adds each through the integration's config flow, with the
file name as its host. Change a device with

```sh
npm run sim -- ac2729 pm25=40 iaql=7    # set status keys
npm run sim -- ac2889 --offline         # unreachable; --online brings it back
npm run sim -- ac2729 --reset           # back to dev/status/ac2729.json
```

or with the `pap_sim.set` and `pap_sim.reset` actions in Home Assistant. The keys are the
device's own (`pm25`, `iaql`, `D03-33`, `D03221`); see the status files and the
integration's `const.py`.

Other scripts:

| Script           | What it does                                                                |
| ---------------- | --------------------------------------------------------------------------- |
| `npm run dev`    | Rebuilds `dist/philips-airpurifier-card.js` when a file in `src` changes.   |
| `npm run demo`   | Serves a preview page with every state at `http://127.0.0.1:5174`.          |
| `npm test`       | Runs the unit tests once; `npm run test:watch` keeps them running.          |
| `npm run format` | Formats the code with Prettier.                                             |

The preview page takes the `pap:` icons from the test Home Assistant through a proxy; when
it is not running, the page shows the card's fallback icons. The README's images of the
states are taken from its "Overview" section. The public demo is `site/index.html`; it runs
the built card on Home Assistant's embed elements and is published to GitHub Pages by
`.github/workflows/pages.yml`.

After a rebuild, reload the Home Assistant page without the cache to get the new card.
File change events do not cross the Windows-to-container mount, so `dev` and the preview
server poll for changes.

## Rules for a change

- `npm run check` has to pass. CI runs the same command on every push and pull request.
- Coverage stays at 95 % or above for statements, branches, functions and lines. New
  behaviour comes with tests; a bug fix comes with a test that fails without the fix.
- Logic goes into pure modules, where it can be tested without a browser. The card element
  stays thin.
- ESLint runs with the strict type-checked rules. Fix the cause instead of disabling a rule.
- The only runtime dependency is Lit. Do not add another one without discussing it in an
  issue first; the card is a single file that users download.
- The card has no dependency on Home Assistant's frontend types. What it needs is typed in
  `src/types.ts`.
- Discovery goes through the device and the entities' translation keys, never through
  entity IDs: users rename entities.
- Do not reach into Home Assistant's internals (the shadow roots of its own elements).
- Unit tests do not show that the card works in Home Assistant. Try a change to rendering,
  discovery or the editor on the "Air purifier card" dashboard of the test Home Assistant,
  with the devices it touches, and say in the pull request what you tried.

## Texts and translations

- No user-visible text in the code. Texts are keys in `src/translations/en.json`, which is
  the reference; every other language file has the same keys and placeholders.
  `npm run lint` fails otherwise.
- Sensor names, states, numbers and units come from Home Assistant
  (`hass.formatEntityState`). Do not add translations for them.
- A new or changed option is described in the README's option tables and, if users will
  notice the change, in `CHANGELOG.md`.

## Test data and privacy

- The status files in `dev/status` carry invented names and device IDs. Three come from
  the maintainer's devices, the others from status dumps that users posted in the
  integration's issue tracker. Never put a real device ID, address, MAC or Wi-Fi detail
  into the repository, an issue or a pull request.
- The test Home Assistant listens on 127.0.0.1 only and has a known password. Do not change
  the compose file to expose it.
- The integration is downloaded by `npm run ha:onboard` and is not part of this repository.
  Do not copy its code or its icons here.

## Markdown

Prettier does not touch `*.md`. Wrap prose by hand at about 92 characters and keep tables
aligned.

## Commits, releases and security

- Commit and push only when the person you work for asks. A commit message says in one
  imperative sentence what the change does; details follow in the body.
- A release is the maintainer's job: the version in `package.json`, an entry in
  `CHANGELOG.md` and a GitHub release whose tag is `v` plus that version. The release
  workflow refuses a tag that does not match, then builds and attaches the card.
- Do not edit `philips-airpurifier-card-spec.md` as part of another change. If the code and
  the spec disagree, raise it in the issue or pull request.
- A security problem is reported privately, as `SECURITY.md` describes, not in a public
  issue.
