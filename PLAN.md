# Implementation plan: philips-airpurifier-card

Status: agreed on 2026-12-18; phases 1 to 7 done; 0.1.0 released on 2026-12-18; phase 8
waits for the Marketplace test and the catalog submission.
Product spec: [philips-airpurifier-card-spec.md](philips-airpurifier-card-spec.md).
Repository: `kongo09/philips-airpurifier-card` (owner `kongo09`), element
`custom:philips-airpurifier-card`. The README carries an "unofficial, not affiliated with
Philips" line.

Sources:

- Frontend docs: <https://contributors.home-assistant.io/frontend/> (custom cards)
- Card editor and picker: <https://contributors.home-assistant.io/frontend/custom-ui/card-editor/>
- Marketplace packaging: <https://contributors.home-assistant.io/marketplace/guides/dashboard/>
- Catalog and releases: <https://contributors.home-assistant.io/marketplace/guides/catalog/>,
  <https://contributors.home-assistant.io/marketplace/guides/releases/>
- Quality scale: <https://www.home-assistant.io/docs/quality_scale/> and the rule list at
  <https://contributors.home-assistant.io/core/quality-scale/rules/>
- Integration source: <https://github.com/kongo09/philips-airpurifier-coap> (0.25.0)
- Philips user manuals for the colour of the air quality light (spec 2.2)

The Home Assistant pages were not read again for this draft; section 3 states what is
known from them. Phase 1 reads them again, because the Marketplace rules are young and may
have changed.

## 1. Decisions taken with the owner (2026-12-18)

| Question                  | Decision                                                                 |
| ------------------------- | ------------------------------------------------------------------------ |
| Repository                | `kongo09/philips-airpurifier-card`.                                      |
| Interaction               | Version 1: a tap on a sensor (reading or maintenance icon) opens that sensor's details dialog; a tap on the ring opens the dialog of the main entity. Nothing else; further gestures come later, option names are reserved. |
| Ring colour               | Philips' real rule per index. Found: the light is the worst level of PM2.5, IAI and gas, and the PM2.5 thresholds differ by market (spec 2.2). Changed after 0.1.2: one palette for all models, from photos of an AC2729 at fair, poor and very poor air (0.1.4, spec 3.2); colours per model not taken. |
| Maintenance icons         | Always all the device has, in green, orange, blinking red; thresholds in the editor, separate for filters that report hours and percent. |
| Icons                     | The `pap:` icons of the integration at runtime; none bundled. The card draws the ring. |
| Small readings            | Found automatically; each can be hidden, extra sensors can be added.     |
| Off and unavailable       | Off: grey ring without glow, values stay. Unavailable: low contrast and the word. Changed after 0.1.1, on the owner's dashboard: a device that is off still measures, so the ring keeps the air quality colour and glow; only a device without air quality turns grey. |
| Test entities             | The real integration in the test Home Assistant, fed with status data.   |
| Devices                   | Every device of the integration: purifiers, purifier-humidifiers, heaters, fans, humidifiers. |

## 2. What "Gold" means for a card

A card cannot formally earn Gold. The quality scale grades Python integrations in core
(`manifest.json`, `quality_scale.yaml`, checked by hassfest). Marketplace content is
always in the "Custom" tier, and dashboard plugins have no tier at all.

Gold is therefore a self-imposed bar: each rule is either translated to its card
equivalent or marked not applicable. The table is published in the README.

| Quality scale theme        | Card equivalent                                                        |
| -------------------------- | ---------------------------------------------------------------------- |
| UI setup, reconfigure      | The visual editor covers every option; YAML is never required          |
| Discovery                  | Sensors found through the device by translation key; card suggested for the integration's entities |
| Translations               | `en` and `de` locale files with a lint; names, states and units from Home Assistant; open for community languages |
| Unavailable, no log spam   | Clean rendering of off, unavailable, unknown, missing; one console warning at most, not one per update |
| Repairs, stale devices     | Error card for a removed or renamed entity; a hint when the integration or its icons are missing; config migration if an option is ever renamed |
| Diagnostics                | `debug` option with a copyable block: versions, found entities, levels, no private data; version banner in the console |
| Test coverage              | 95 % gate on statements, branches, functions and lines                 |
| Docs for non-technical users | README: devices, every option, examples, limits, troubleshooting, install, removal |
| Owner                      | CODEOWNERS, issue forms, changelog, security policy                    |
| Not applicable             | Config entries, polling, reauthentication, firmware updates, entity creation, brands repository |

## 3. Known facts and rules for the build

Established in earlier card work by the owner and valid here. Each is something that cost
time to find out; none needs to be found out again.

### Home Assistant frontend

- **Editor.** `getConfigForm()` is the documented way: the card returns a schema and Home
  Assistant renders the form. But that form is fixed when the editor opens and gets
  neither the config nor `hass`. A form that depends on the chosen device (here: which
  rows and icons the device has) needs `getConfigElement()` with an own thin editor element
  that shows the schema with Home Assistant's `ha-form`. The element then has to do itself
  what the built-in form editor does: fall back to Home Assistant's labels for standard
  fields, refuse a damaging config (`assertConfig`, which sends the user to the YAML
  editor), and make sure `ha-form` is loaded (load another card's editor first).
- **Switches and defaults.** The form shows an option that was never set as "off". For an
  option whose default is "on", write it out in the config of a card created in the UI and
  state the default in the helper text for hand-written YAML.
- **Language of the editor.** Where no `hass` is at hand, read the language from Home
  Assistant's root element, then from the document.
- **Card picker.** `window.customCards` entry with `preview: true`, `documentationURL` and
  `getEntitySuggestion` (exists since Home Assistant 2026.6; older versions ignore it).
  The stub config must work in any home, so an empty `entity` has to render cleanly.
- **Updates.** Re-render only when one of the card's own entities changes (`shouldUpdate`
  on `hass`). This works on every version; the `states` context does not.
- **State texts arrive late.** Home Assistant's translations can load after the first
  render; the card must render again when they arrive.
- **Sizing.** Sections and panel views give the card a size, and container queries scale
  the content. Masonry views do not, so the card needs a fixed fallback size there.
- **Do not reach into Home Assistant's internals** (nested shadow roots of its form
  fields). Where a layout problem can only be solved that way, change the layout.
- **Caching.** Home Assistant serves `/local/` with a 31-day cache. In the test instance
  reload without the cache after a build. Marketplace installs carry the version in the
  URL.
- **Live demo.** Home Assistant's embed elements (`demo.home-assistant.io/embed.js`) can
  show a real card on a static page. Dialogs such as more-info do nothing there.

### Marketplace and releases

- Home Assistant blocks the HACS integration from 2026.11 on; the Marketplace replaces it.
  The README mentions HACS only for older versions.
- Repository name equal to the file name (`philips-airpurifier-card.js`), so `filename` in
  `hacs.json` is optional. One JS file as a release asset; no ZIP.
- A tag alone is not a release: publish a GitHub release with notes. Users read the notes
  in the update dialog.
- The HACS validation action (category `plugin`) runs eight checks: topics, licence,
  information, issues, archived, description, images, hacsjson. It fails with "Repository
  structure is not compliant" until the first release exists, because the built file is
  not in the repository.
- README: at least one image (checked); link images by their absolute
  `raw.githubusercontent.com` address; wrap the installation section in
  `<!-- ha-marketplace:exclude-start -->` and `exclude-end` so it does not show under the
  Marketplace's own install button; install badge as a My link of the form
  `marketplace_repository` (owner, repository, `category=plugin`).
- The Marketplace shows a generic symbol for dashboard plugins; brand images exist for
  integrations only.
- Catalog submission, after the first release: fork `hacs/default`, branch from `master`,
  add `kongo09/philips-airpurifier-card` to the `plugin` file in alphabetical order, open
  the pull request from the `kongo09` account (the owner must submit, not an
  organisation), fill in the template completely with links to the latest release and to
  a passing validation run without `ignore`, do not request reviewers. Expect a wait of
  months; until then the card installs from the link.
- Never delete a repository that is in the catalog; archive it or request removal.

### Development setup

- Every npm script runs inside the dev container. `scripts/guard.mjs` refuses to start
  without `/.dockerenv`; `GUIDE_ALLOW_HOST=1` overrides, and is meant for CI only.
- File change events do not cross the Windows-to-container mount. A watch mode never
  fires; rebuilding and the preview server must poll.
- The test Home Assistant listens on 127.0.0.1 only, with a known test user.
- Third-party code (the integration) is downloaded at a pinned commit into a Docker volume
  by the onboarding script. It is never copied into the repository.
- Unit tests do not show that the card works in Home Assistant. Rendering, discovery and
  the editor are also tried in the test Home Assistant with a real browser (Playwright in
  the dev container, not a project dependency), and the report says what was tried and
  what was not.
- Test data uses invented names and IDs. No real device ID, address or entity list from
  somebody's home enters the repository.
- Prettier does not touch `*.md`: wrap prose by hand at about 92 characters.

## 4. Phases

Each phase ends with a check that must pass before the next one starts.

### Phase 1: Scaffold and test setup

- Project frame: `package.json` (scripts `build`, `dev`, `typecheck`, `lint`, `format`,
  `test`, `coverage`, `check`, `demo`, `ha:onboard`, each behind the guard),
  `tsconfig.json` (strict), `vite.config.ts` (library build to one file, Vitest with
  happy-dom and coverage thresholds), `eslint.config.js` (strict type-checked, Lit plugin),
  Prettier config, `.gitignore`, `.gitattributes`, `scripts/guard.mjs`, `scripts/dev.mjs`
  (polls `src` and rebuilds).
- `.devcontainer` with a compose file: `dev` (Node 22, project at `/workspace`) and
  `homeassistant` (loads the built card from `/local/`, dashboard in YAML mode with one
  card per test device).
- `npm run ha:onboard`: creates the test user, downloads the integration at a pinned commit
  into the `custom_components` volume, and sets up one config entry per test device.
- **Feeding status data.** A dev-only component in `dev/` replaces the integration's CoAP
  client inside the test Home Assistant with one that serves status documents from files
  and writes control commands back into them. No network device, no CoAP encryption. A
  `pap_sim.set` action changes values from the test dashboard (index values, filter hours,
  water level, power, preferred index, availability). How the client is replaced, and
  whether config entries can be created through the config flow or must be written to
  storage, is found out in this phase by reading `coordinator.py` and `config_flow.py`.
- **Status documents.** Nine real status dumps are in `dev/status/`, with invented names
  and IDs (done on 2026-12-18). Three were read from the owner's devices with `aioairctrl`
  0.3.1: `ac2729.json` (purifier-humidifier, filters in hours, all at 0, water empty,
  prefers PM2.5), `ac2889.json` (purifier, filters in hours, prefers IAI) and
  `ac0850.json` (simple purifier, filter with a total, so in percent). Six come from the
  integration's issue tracker: `ac3858.json` (purifier with gas as `tvoc`, at level 4,
  issue 66), `ac3420.json` (purifier-humidifier, newer protocol, 201), `amf870.json` (fan
  and heater with gas as `D03122`, 251), `cx5120.json` (heater, 95), `cx3550.json` (fan,
  137) and `hu1509.json` (humidifier only, 200).
- The tracker holds dumps of 45 models in all. More can be taken the same way: download
  the issues and comments through the GitHub API, take the largest JSON object per model
  ID, replace the name, `DeviceId` and `ProductId`. A dump from the tracker is what a user
  posted, sometimes from a device with a fault; check it against the integration's key
  lists before relying on it.
- `AGENTS.md` for coding agents and contributors: what the card is, where everything
  runs, the layout, the rules for a change (section 3 and spec 7), texts and translations,
  test data and privacy, commits and releases.

Done when: an empty card builds and loads in the test Home Assistant, the nine test
devices show their entities there with `pap:` icons, and `pap_sim.set` changes a value.

**Done on 2026-12-18.** How to use it:

- Start: `docker compose -f .devcontainer/docker-compose.yml up -d --build`, or "Reopen in
  Container" in VS Code. Containers `philips-airpurifier-card-dev-1` (Node) and
  `philips-airpurifier-card-homeassistant-1`. Ports differ from the defaults so the
  project can run next to another one: Home Assistant <http://127.0.0.1:8124/pap-dev/0>,
  preview page on 5174.
- Inside the dev container: `npm run check`, `npm run dev`, `npm run ha:onboard` (once per
  fresh Home Assistant volume; needs network access to GitHub and PyPI), `npm run sim`.
- **How the integration is fed.** Home Assistant puts its config folder on the import path
  only for a moment, so a stand-in module there would not replace the library. Instead the
  test image (`dev/ha/image`) installs a stand-in package under the name and version the
  integration requires, `aioairctrl` 0.3.1. Home Assistant considers the requirement met
  and never fetches the real library; the integration runs unchanged. The stand-in reads
  `/pap-sim/<host>.json` and pushes a changed file to the integration within half a
  second, like CoAP observe; commands from Home Assistant are written into the file. The
  onboarding adds every device through the integration's own config flow with the file
  name as host. `pap_sim` (`dev/ha/pap_sim`) offers `pap_sim.set` and `pap_sim.reset`;
  `npm run sim` calls them.
- **Unavailable.** The integration marks an entity unavailable only when it cannot reach
  the device while its entry is set up; afterwards it keeps the last status even when the
  device goes silent. The simulation does the same: `--offline` makes the client fail and
  reloads the entry.
- **Checked:** all nine devices were added through the config flow and show their
  entities; `sim` changed PM2.5 and IAI within two seconds, made the AC2889 unavailable
  and available again, and reset the AC2729. In a headless browser (Playwright in the dev
  container under `/tmp/pw`, not part of the project) the dashboard shows nine
  placeholder cards, the `pap:` icon set answers for `pap:iai`, and the console has no
  error or warning. `npm run check`: 8 tests, 100 % coverage.
- The integration looks up a MAC address for each host and logged an error with a five
  second wait for each simulated host name. The compose file maps the names to loopback,
  for which the integration accepts having no MAC.

Found in the test Home Assistant, corrected in spec 2.1: the gas sensor's translation key
is `gas_level`, not `gas`; the NanoProtect pre-filter uses the key `pre_filter`, in percent;
the AC3420 and HU1509 report water only through the binary `water_tank` sensor.

### Phase 2: Core logic, no UI

Pure modules with table-driven tests:

- `discovery.ts`: from the main entity to its device, then the roles by platform and
  translation key (spec 2.1); device kind (purifier, heater, humidifier, fan); `entities`
  overrides from the config.
- `level.ts`: level 1 to 4 per index, PM2.5 scales, `ring_source`, worst level (spec 3.3).
- `readings.ts`: primary reading and the ordered secondary rows, `hide`, extra rows
  (spec 3.4).
- `maintenance.ts`: state of each icon from value, unit and thresholds (spec 3.5).
- `model.ts`: glue from `hass` to one view object that the element renders.

Done when: acceptance criteria 2, 3 and 4 pass as unit tests, and the view object printed
by a placeholder card is right for all nine test devices.

**Done on 2026-12-18.** 121 tests; coverage 99.7 % statements, 97.6 % branches, 100 %
functions and lines.

- **Test data.** `npm run ha:snapshot` writes `test/fixtures/ha-snapshot.json` from the test
  Home Assistant: registries and states of the nine devices, in the shape the frontend
  gives a card. `test/fixtures.ts` builds `hass` from it. Unit tests therefore run on what
  the real integration produces, not on hand-made entities.
- **Modules:** `src/discovery.ts` (roles by translation key, device kind), `src/level.ts`
  (levels, PM2.5 scales, ring level), `src/readings.ts` (primary and secondary rows),
  `src/maintenance.ts` (icon states), `src/model.ts` (one view object for the element,
  and the entities it watches).
- **Checked in the test Home Assistant:** the placeholder card prints its view; all nine
  match the unit tests. Live through `npm run sim`: PM2.5 80 turned the AC2729's ring to
  very poor, switching the AC2889's preferred index to PM2.5 moved PM2.5 to the middle,
  and the AC0850 switched off kept its readings with the "off" ring. The two reference
  devices give exactly the readings and icons of the reference screenshots.
- **The card renders again only when one of its entities changes** (every role found, the
  main entity, extra rows), or the registries or the language do.

Decisions taken in this phase, beyond or against the spec:

- **Target rows only by kind.** Spec 3.4 adds the target humidity for every humidifier.
  That would give the owner's AC2729 a fourth row the reference screenshot does not have.
  A heater shows its target temperature and a humidifier-only device its target humidity;
  a purifier with a humidifier does not.
- **A chosen ring index without a value falls back to the worst level** (`ring_source` set
  to an index the device lacks, or "preferred" without a preferred index), instead of a
  neutral ring.
- **`primary` naming an index the device lacks** behaves as `auto`.
- **Index values show the sensor's raw number**, gas as "L1" to "L4". Everything else goes
  through Home Assistant's formatting, so temperatures show its display precision
  ("24.0 °C", where the old setup showed "24 °C"); users change that per entity in Home
  Assistant.
- **Icons:** those of the old setup (pre-filter `mdi:air-filter`, HEPA
  `pap:filter_replacement`, carbon `mdi:image-filter-none`, water `pap:water_refill`, wick
  `pap:prefilter_wick_cleaning`); NanoProtect `pap:nanoprotect_filter`, a pre-filter in
  percent (NanoProtect pre-filter) `pap:prefilter_cleaning`. Each has a Material Design
  fallback for criterion 8.
- **Older versions of the integration** wrote the preferred index as "IAI" and "PM2.5";
  both are understood.

### Phase 3: Card

- Ring in SVG with glow, scaling by container queries, the three zones inside the ring,
  theme variables, light and dark, reduced motion.
- `getGridOptions()`, `getCardSize()`; off, unavailable and error rendering; icon fallback
  when `pap:` is not there (criterion 8); accessible label with name, level and alerts.
- Tap on a reading or maintenance icon opens its details dialog, tap on the ring that of
  the main entity (spec 3.7): each is a button with keyboard support and focus ring;
  `hass-more-info` event; the 10 px rule. The sensor buttons lie on top of the ring's
  button, not inside it (a button inside a button is invalid).
  Unit tests check the event and its entity; the dialog itself is tried in the test Home
  Assistant with real mouse and keyboard input.
- Local preview page (`npm run demo`, served by Vite with polling) that reuses the test
  fixtures and shows every state, level, device kind and size.
- Geometry measured from the two reference screenshots and the sizes in spec 2.3: ring
  diameter and stroke, glow radius, position of the three zones, type sizes.

Done when: the preview page matches the reference screenshots for the two reference
devices in a dark theme, every other state renders in both themes, acceptance criterion 10
passes in the test Home Assistant, and the owner has
confirmed or corrected the proposals for heater, humidifier and fan (spec 3.6).

**Done on 2026-12-18.** The owner confirmed the heater, humidifier and fan designs and
the scaling of large cards on the preview page the same day. 140 tests; coverage 99.7 % statements, 97.2 % branches, 100 % functions and
lines.

- **Element:** `src/philips-airpurifier-card.ts` renders the view object from phase 2;
  `src/styles.ts` holds the geometry, `src/tap.ts` the 10 px rule, `src/localize.ts` and
  `src/translations/en.json` the texts.
- **Geometry, measured on the reference screenshots** (D is the ring's outer diameter,
  88.8 % of the card width): stroke 3.8 % D, glow 4.4 % D; maintenance row centred 23.5 % D
  above the middle, icons 7.5 % D, 15.4 % D apart; primary value with cap height 12.6 % D,
  its icon centred 17 % D left of the middle; rows centred 13.7, 23.1 and 32.3 % D below the
  middle, icon 9.5 % D left, value 6 % D right. Everything is in container units, so the
  content scales with the ring. A side-by-side comparison of the card at the reference size
  with both screenshots shows the same layout. Remaining differences come from Home
  Assistant's formatting: "24.0 °C" for "24 °C" (the entity's display precision) and "45%"
  for "45 %" (the user's language).
- **Checked in the test Home Assistant** (Playwright, real mouse and keyboard): a click on
  the primary reading, a row and a maintenance icon opens that sensor's dialog; a click on
  the ring and on the empty space inside it opens the main entity's; Enter on a row and
  Space on the ring do the same; a 40 px drag opens nothing (criterion 10). Tab order: ring,
  maintenance icons, primary, rows. All nine devices render in the dark and the light
  theme, at 390 px phone width, in a masonry view, in sections cells from 3 × 3 to 12 × 6
  and in a panel view; the missing entity shows Home Assistant's own warning text; no
  console errors.
- **Preview page:** `npm run demo`, <http://127.0.0.1:5174>. It renders the card from the
  test fixtures with stand-ins for `ha-card`, `ha-icon`, `ha-state-icon` and `ha-alert`
  (`demo/ha-stubs.ts`), in sections for the reference devices, air quality levels,
  maintenance states, all nine devices, off, unavailable, missing and empty states, and
  sizes from 120 to 480 px, with a switch for the light theme. Material Design icons come
  from `@mdi/js` (a dev dependency, not bundled into the card). The `pap:` icons come from
  the test Home Assistant: the preview server proxies `/philips_airpurifier_coap` to it and
  the page loads the integration's own icon loader, so the repository holds no Philips
  artwork. Without the test Home Assistant the page shows the card's fallback icons, which
  is criterion 8's case.

Decisions taken in this phase, beyond or against the spec:

- **Default size 12 columns × 6 rows** instead of spec 6's 6 × 6. At 6 columns a sections
  view with four sections gives the card about 150 px, where the rows become hard to read.
  Twelve columns is a full section, like the reference dashboard. The minimum stays 3 × 3.
  Accepted by the owner, to be tried in practice; spec 6 updated.
- **Two more CSS variables**, `--pap-ring-heating` (`#ff6f22`) and
  `--pap-ring-humidifying` (`#26c6da`), for spec 3.6's warm and blue-green rings. Spec 6
  lists the others only. Accepted with spec 3.6; spec 6 updated.
- **Fan ring** in the theme's primary colour, as spec 3.6 says; with Home Assistant's
  default theme that is light blue.
- **Small cards:** row text never goes below 9 px where there is room, but never above the
  row pitch; in a ring under 150 px (a 3 × 3 cell) only the first two rows are shown, the
  others are one tap away in the dialog. The owner finds 120 px tiny and barely readable;
  to be judged in practice (open points).
- **Light theme:** the glow shrinks to a third (`--pap-ring-glow` 0.8 % of the card
  width), set when Home Assistant reports `themes.darkMode` false.
- **An alert icon** carries a small dot besides its colour and blinking (spec 3.5, not by
  colour alone). Changed after 0.1.0 at the owner's request: the dot appears only where
  the icon does not blink (reduced motion), because the blinking is already a signal that
  does not depend on colour, and the dot stood alone while the icon faded.
- **Unavailable** hides the readings and the maintenance icons and shows Home Assistant's
  own word for the state, as spec 3.2 says.

### Phase 4: Editor and picker

- An own thin editor element around `ha-form` (section 3), with the schema built in a pure
  module for the chosen device. `getStubConfig` prefers an entity of the integration;
  `window.customCards` entry with `preview`, `documentationURL` and `getEntitySuggestion`.
- `assertConfig` sends a config the form would damage to the YAML editor.
- The `debug` block with a Copy button.

Done when: acceptance criterion 7 passes on a storage dashboard of the test Home
Assistant.

**Done on 2026-12-18.** 199 tests; coverage 99.7 % statements, 97.2 % branches, 100 %
functions and lines.

- **Modules:** `src/editor.ts` (the form for a device, form data in both directions,
  `assertConfig`, the picker's stub config and the entity suggestion), `src/editor-element.ts`
  (the element around `ha-form`, and loading `ha-form` through the button card's editor),
  `src/debug.ts` (the diagnostics text).
- **Checked in the test Home Assistant 2026.12.2** (Playwright, on a storage dashboard
  created over the websocket API): "Add to dashboard", "By card", search "Philips" shows
  the card with a live preview; picking it opens the visual editor with a purifier of the
  integration; switching on the name, unticking the PM2.5 row and setting the hour warning
  to 100 changes the preview, and Home Assistant stores exactly
  `{type, entity, show_name: true, hide: [pm25], filter_hours_warning: 100}`
  (criterion 7). "By entity" on `fan.bedroom` offers the card under "Community"
  (`getEntitySuggestion`). "Another entity" as the large reading shows an entity picker.
  The diagnostics block lists every role found, the decisions and whether the `pap:`
  icons loaded (criterion 8's hint). No console errors.
- **The form, per section:** entity (only the integration's fan, humidifier and climate
  entities), name and "show the name"; air quality (ring colour, PM2.5 scale, three
  number fields for a custom scale); readings (large reading, the rows as check boxes,
  extra rows as a list with entity and icon); filters and water (on/off, the icons as check
  boxes, threshold pairs only for the kinds the device has: hours, percent, water level);
  sensors (one picker per role, the helper names the entity discovery found); diagnostics.
  A section the device has nothing for is left out (a heater has no air quality and no
  filters).

Decisions taken in this phase, beyond or against the plan:

- **Defaults are shown, not written.** The form fills in every default, so a switch never
  reads "off" for something the card does, and the config it writes leaves values equal
  to the default out. This replaces section 3's rule of writing out default-on options in a
  new card's config: a card from the picker is just `type` and `entity`.
- **Rows and icons are ticked when shown** and written as `hide`. A `hide` entry for a row
  or icon the device does not have stays untouched, since the form cannot show it.
- **Large reading from another entity:** the list ends with "Another entity", which shows
  an entity picker. Until one is picked the config holds `primary: entity`, which the card
  treats as `auto`; otherwise the picker would vanish with the choice. A select that
  accepts typed values was tried first and showed raw values instead of labels.
- **Extra rows** use the object selector with `fields` and `multiple`, present in Home
  Assistant 2026.12. On a version without it Home Assistant shows that field as YAML; to be
  checked with the minimum version in phase 8.
- **Threshold labels** are "Orange at" and "Red at", with the kind ("Filters that count
  hours") as the helper: the longer labels were cut off in the number fields.
- **Diagnostics** take at most half of a card with a fixed height and scroll, so the ring
  stays visible. The Copy button needs a secure page (HTTPS); on plain HTTP, like the test
  Home Assistant, the text can be selected by hand.
- **Picker's stub config:** the first purifier of the integration in registry order,
  else any of its devices, else an empty card. A purifier-humidifier has a fan and a
  humidifier entity; both are offered and both give the same card.

### Phase 5: Translations

- `src/translations/en.json` (the reference) and `de.json`, flat keys. A community
  language is one new file named after its language tag, picked up at build time.
- Fallback key by key: language with region, the language alone, English.
- `scripts/check-translations.mjs`, part of `npm run lint`: fails on a missing key, a key
  English lacks, an empty string, a lost `{placeholder}` and a badly named file.
- Left in English on purpose: the product name, option names inside error messages, the
  `debug` block and the console banner.
- German follows Home Assistant's German and the integration's German strings.

Done when: card and editor show no hard-coded string in either language.

**Done on 2026-12-18.** 216 tests; coverage unchanged.

- `src/translations/de.json` with all 85 keys. Sensor and role names follow the
  integration's German (`Allergene (IAI)`, `Vorfilter`, `Aktivkohle-Filter`,
  `Befeuchtungselement`, `Bevorzugter Index`); the levels follow Philips' German manuals
  (Gut, Mäßig, Schlecht, Sehr schlecht); the editor addresses the user with "du", as Home
  Assistant's German does.
- `scripts/check-translations.mjs` runs at the end of `npm run lint`. Its five failures
  (missing key, key too many, empty text, lost placeholder, badly named file) are tests in
  `test/localize.test.ts`, run on a temporary folder.
- **Checked in the test Home Assistant in German:** the dashboard, the card's accessible
  labels ("Ein, Luftqualität Mäßig", "jetzt fällig") and every section of the editor. Numbers
  and units come from Home Assistant ("24,0 °C", "46 %"). Entity names stay in the
  language of the Home Assistant server, which is English in the test instance; that is
  Home Assistant's behaviour, not the card's.
- A search of `src` for visible text outside the translation files finds only the
  diagnostics block, which stays English on purpose.
- Three unused keys for the main entities' roles were removed.

### Phase 6: Tests to Gold

- Component tests for the card, the editor element, the picker entry and the debug block.
- Coverage gate at 95 % in `vite.config.ts`; files that hold types only are left out.
  `.github/workflows/ci.yml` runs `npm ci` and `npm run check` on every push and pull
  request, with `GUIDE_ALLOW_HOST=1`.

Done when: the check fails below the gate and passes on the main branch.

**Done on 2026-12-18, except the run on GitHub**, which waits for the repository (open
points). 216 tests in 11 files; coverage 99.7 % statements, 97.2 % branches, 100 %
functions and lines.

- Component tests: the card (`test/card.test.ts`: rendering, states, icons, taps,
  keyboard, updates, picker entry, diagnostics), the editor element, the form module, the
  diagnostics text and the translations.
- `.github/workflows/ci.yml`: on every push and pull request, Node 22, `npm ci`,
  `npm run check` with `GUIDE_ALLOW_HOST=1`.
- **Checked like CI would:** a fresh `node:22` container cloned the committed repository,
  ran `npm ci` and `npm run check`: all passed, which also shows that nothing depends on
  files outside the repository. In the same setup with the editor's two test files
  removed, `npm run coverage` stopped with exit code 1 and "Coverage for lines (76.72%)
  does not meet global threshold (95%)".

### Phase 7: Documentation

- README: what the card shows, the requirement (the integration), installation, every
  option with its name in the form and in YAML, the colour rule with the PM2.5 scales, CSS
  variables, examples, limits, troubleshooting, removal, the Gold table, development.
- Images in `docs/images`; live demo in `site/`, published to GitHub Pages by a workflow.
  To find out: whether the embed can show `pap:` icons; if not, the demo page registers
  the icon set itself from the integration's repository at load time, so the card's
  repository still holds no Philips artwork.
- "Unofficial, not affiliated with Philips" in README, description and card picker text.

Done when: a non-technical reader can install, configure and remove the card from the
README alone.

**Done on 2026-12-18, except the first run of the Pages workflow**, which waits for the
repository (open points). 217 tests; coverage 99.7 % statements, 97.3 % branches, 100 %
functions and lines.

- `README.md` follows the structure of the plan: the ring with the colour rule and the
  three PM2.5 scales, what is inside the ring, the maintenance limits, the taps, the
  requirements, installation (Marketplace badge, HACS for older versions, by hand), adding
  the card, every option with its form label, YAML name and default, the CSS variables,
  examples, known limits, troubleshooting, removal, the Gold table, development and the
  licence. The requirement says Home Assistant 2026.12, the version the card is tested on;
  phase 8 lowers it if an older version passes.
- `LICENSE` (MIT) was brought forward from phase 8, because the README links to it.
- Images in `docs/images`: the six states in light and dark come from a new "Overview"
  section of the preview page, taken at twice the pixel density with reduced motion, so a
  blinking icon is caught in full colour; the editor comes from the test Home Assistant
  with the simulated AC2729 given healthy filters for the shot and reset afterwards.
- **Live demo** in `site/index.html`, published by `.github/workflows/pages.yml` together
  with the built card. Found while building it:
  - The embed elements' entity registry keeps `platform` and `device_id` but drops
    `translation_key`, so discovery finds nothing there. The demo cards name their sensors
    with `entities`, and the page says why.
  - The `pap:` icons: the page registers the icon set itself from the integration's
    repository at the pinned commit (raw.githubusercontent.com allows this), so the card's
    repository still holds no Philips artwork.
  - The simulated thermostat computes its own `hvac_action` and reports "preheating"; the
    page replaces that computation for its one heater. If the simulation changes, the
    heater only loses its warm colour.
  - **A bug in the card:** it did not render again when Home Assistant replaced
    `formatEntityState` without a state change, which the demo does once its translations
    have loaded; the rows stayed empty. Fixed in `shouldUpdate`, with a test that failed
    before the fix.
- Checked on a local static server in the dev container, which serves the page and the
  built card as Pages will: the three cards render with the integration's icons, the
  buttons change the air quality, the filters and the power, and the heater and the
  humidifier show their colours. The browser console stays free of errors.

### Phase 8: Release and listing

- `hacs.json` (`name`, `homeassistant`), `validate.yml` with the HACS action (category
  `plugin`, on push, pull request and nightly, no check ignored), CODEOWNERS, two issue
  forms, `SECURITY.md` pointing to GitHub's private vulnerability reporting (the owner
  switches it on), `CHANGELOG.md`, MIT licence, GitHub description and topics.
- Release flow: set `version` in `package.json`, add the notes to `CHANGELOG.md`, push,
  publish a GitHub release tagged `v` plus the version. `release.yml` refuses a tag that
  does not match `package.json`, runs `npm run check` and attaches the built file. The
  card shows its version in the console and in its diagnostics.
- Minimum Home Assistant version: candidate 2024.11, where the sections view and its grid
  sizing became the default. Test it on that version with the integration, not assume it;
  the integration's own minimum may be higher and then decides.
- Test install through the Marketplace link on the owner's Home Assistant, then the
  catalog submission (section 3).
- A line in the integration's README that points to the card.

Done when: acceptance criterion 9 passes and the card installs from a link on a clean Home
Assistant.

**Released on 2026-12-18 as 0.1.0; the install through the Marketplace link, the catalog
submission and the line in the integration's README are still open** (open points).

- On GitHub, at the owner's request: the repository was pushed; the description, the
  homepage (the live demo), nine topics and private vulnerability reporting were set; the
  version went to 0.1.0 and the release `v0.1.0` was published with the notes from
  `CHANGELOG.md`. The release workflow attached `philips-airpurifier-card.js`, and the
  validation that runs after it passed all eight checks without an ignored one. CI passed
  on every push. The Pages workflow published the demo, and the demo probe passed against
  the published page.
- The first validation run, before the release, failed with "Repository structure is not
  compliant", and the first Pages run failed until Pages was switched on; both as
  expected.

Prepared before that:

- In the repository: `hacs.json`, `.github/workflows/validate.yml` (HACS action, category
  `plugin`, on branch pushes, pull requests, nightly and after the release workflow, no
  check ignored), `.github/workflows/release.yml` (refuses a tag that does not match
  `package.json`, runs `npm run check`, attaches `philips-airpurifier-card.js`),
  `.github/CODEOWNERS`, two issue forms (a bug form that asks for the diagnostics and the
  model, and reminds people to leave out addresses and device IDs; an idea form), a link
  to the integration's issues for device problems, `SECURITY.md` and `CHANGELOG.md` with a
  prepared entry for 0.1.0. `package.json` stays at 0.0.0: setting the version is the
  release step.
- **Minimum Home Assistant version: 2025.2.0,** set in `hacs.json` and stated in the
  README. Tested, not assumed:
  - On 2024.11.3, the plan's candidate, the integration at the pinned commit does not
    load: it imports `homeassistant.helpers.service_info.dhcp`, which 2025.1.4 lacks and
    2025.2.5 has. The integration's own `hacs.json` claims 2024.8.0; that is a matter for
    the integration.
  - On 2025.2.5, a temporary instance next to the test setup, built from the same image
    recipe and onboarded by the same script: the nine simulated devices, every card of the
    devices, sizes and masonry views with the same values as on 2026.12, taps on the large
    reading, a maintenance icon and the ring opening the right dialogs, the card picker
    with its preview, and the editor with all sections, its preview and a change written
    to the config. No errors in the browser console.
  - What needs a newer version: the "By entity" suggestion (2026.6), and "More rows",
    which 2025.2 shows as a YAML box because its object selector has no `fields`. Both are
    in the README.
  - Found on the way: Home Assistant 2025.2 merges devices that report the same MAC
    address. The simulated devices all report the placeholder MAC of the loopback address,
    so the test instance gave each host its own unreachable address instead; 2026.12 keeps
    them apart either way. The temporary instance, its volume and the images were removed
    afterwards.

### Phase 9: Migration of the reference dashboard

Swap the button-cards for the new card on the owner's dashboard, device by device, then
remove the templates `ac_state`, `ac_readings`, `ac_notifications` and the icon set used
for the ring. Findings from real use go back into the card.

Findings so far:

- 2026-12-18: a purifier that is off turned grey; it keeps measuring, so its ring keeps
  the air quality colour (0.1.2).
- 2026-12-19: next to an AC2889 at fair air, the card's pale blue `#6666ff` looked wrong.
  The lit ring in the owner's photo averages `#e844fc`, a hue of about 293°. Fair became
  `#b000ff` (281°) and poor `#ff0080` (330°), so the levels step evenly from blue (240°)
  to red. Only fair is measured; poor and very poor wait for a sighting on a device. The
  owner has never seen the colour cycle the manuals describe at switch-on.
- 2026-12-19, later: photos of the owner's AC2729 at PM2.5 14 and 20 (fair, 247° and
  252°), 39 (poor, 276°) and 113 (very poor, 343°). They fit the standard PM2.5 scale and
  show that the 0.1.3 colours were too pink for this model; the AC2889's fair (293°) is a
  different LED, not a camera error. The owner chose one shared palette over colours per
  model: fair `#8f4dff` (262°), poor `#cc33ff` (285°), very poor `#ff0048` (343°), released
  as 0.1.4. Still open: a photo at good air, and the AC2889's other levels.
- 2026-12-19, later still: photos of both devices in clean air show an azure blue, 213°
  on the AC2729 at PM2.5 8 and 220° on the AC2889, not the card's `#0000ff` (240°). Good
  became `#1a5cff` (223°), applied under the owner's palette decision. Still open: the
  AC2889 at poor and very poor air.
- 2026-12-19, 0.1.6: the owner found `#1a5cff` pale; it has a little white mixed in.
  Good became `#0055ff`, the AC2889's 220° at full saturation, with a contrast of 3.0:1
  on a dark card. The README's editor image, out of date since 0.1.3, was retaken with
  the other two.
- 2026-12-19: in a sections view a card with the height "auto" disappeared. The ring area
  only filled the height the grid gave it (flex basis 0, no aspect ratio), and "auto"
  gives none. The area is now square from its width and shrinks or grows to a given
  height; the name below it keeps its height. The Sizes view of the test dashboard has
  cards with "auto" heights.

Done when: the owner's dashboard runs on the new card only.

### Later: more gestures

Version 1 only opens details dialogs on tap (spec 3.7). Later: tap, double tap and hold
on the ring, each with a standard Home Assistant action and an optional confirmation, set
from lists in the editor. Defaults to be agreed: tap stays the main entity's details, and
for example hold for power. Design points known in advance: hold after 500 ms; a second tap
within 250 ms is a double tap, so a single tap acts 250 ms late when a double-tap action
is set; moving more than 10 px cancels; Enter and Space act as a tap; haptic feedback.

## 5. Open points

None block phase 1.

| Point | Decide by |
| --- | --- |
| ~~Repository name~~ Settled on 2026-12-18: `kongo09/philips-airpurifier-card` | Done |
| ~~Filter thresholds~~ Settled on 2026-12-18: they adapt to the type of the sensor's state, hours or percent (spec 3.5) | Done |
| ~~The templates `ac_state`, `ac_readings` and `ac_notifications`~~ Received on 2026-12-18 and recorded in spec 2.3: `ac_state` has no visible effect, the other two give the sizes | Done |
| ~~Value range of the `gas` and TVOC sensors~~ Settled on 2026-12-18 from the dumps: both are the gas level 1 to 4, a device has one of them, and both count towards the ring (spec 2.1, 3.3) | Done |
| Defaults for filters that report percent: 10 % warning and 5 % alert are a proposal | Phase 2 |
| ~~Size above 360 px card width~~ Settled on 2026-12-18: everything scales with the ring, no caps (spec 6) | Done |
| ~~Design for heater, humidifier and fan (spec 3.6)~~ Confirmed by the owner on 2026-12-18 | Done |
| Default size 12 × 6 and the two-row layout of a 3 × 3 cell: accepted, to be tried on the owner's dashboard | Phase 9 |
| Whether `preferred_index` is reported by every model with more than one index | Phase 2, from status data |
| Which PM2.5 scale the owner's devices use: compare the device's light with the card at PM2.5 between 13 and 35 | Phase 9 |
| ~~Whether the public demo can show `pap:` icons~~ Settled on 2026-12-18: the demo page registers them from the integration's repository | Done |
| ~~The GitHub repository~~ Created by the owner and pushed on 2026-12-18; CI and the Pages workflow passed, which closes phases 6 and 7 | Done |
| Left of phase 8: the install through the Marketplace link on a clean Home Assistant, the catalog submission from the `kongo09` account (section 3), a line in the integration's README | Phase 8 |
| The integration's `hacs.json` says 2024.8.0, but it needs Home Assistant 2025.2 (see phase 8) | The integration's owner |
