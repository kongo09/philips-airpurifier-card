# Product spec: Air Purifier Card for Philips devices (Home Assistant custom card)

Working name: `philips-airpurifier-card` (element `custom:philips-airpurifier-card`).
Unofficial, not affiliated with Philips or Versuni. The repository contains no Philips
artwork: the icons come from the integration at runtime, and the card draws its own ring.

## 1. Goal

A standalone dashboard card that shows a Philips air purifier the way the device's own
display does: a glowing ring in the colour of the air quality, the preferred index as a large
number inside, the other readings below it, and a row of maintenance icons for filters and
water. It replaces a hand-built `custom:button-card` setup (about 190 lines of YAML per
device, three templates and a separate icon set for the ring). It must be installable from
the Home Assistant Marketplace with no other card as a dependency.

The card depends on the custom integration
[philips-airpurifier-coap](https://github.com/kongo09/philips-airpurifier-coap) (domain
`philips_airpurifier_coap`, read at version 0.25.0). It supplies the entities and the `pap:`
icon set.

## 2. Background (verified facts, don't re-research)

### 2.1 What the integration exposes

Read from the integration's source on 2026-12-18.

- **Main entity.** Most devices have a `fan` entity. It has no name of its own, so it carries
  the device name. Humidifier-only models (HU1509, HU1510, HU4209, HU4210, HU5710) have no
  fan, only a `humidifier` entity. Heaters (CX3120, CX5120) have a `fan` and a `climate`
  entity. Purifier-humidifiers (AC2729, AC3420, AC3421, AC3737, AC3829) have a `fan` and a
  `humidifier` entity.
- **Preferred index.** The fan's attribute `preferred_index` is `indoor_allergen_index`,
  `pm25` or `gas_level`. Devices that can change it also have a `select` entity with
  translation key `preferred_index`. Not every model reports it.
- **Sensors**, each with a stable translation key in the entity registry:
  `indoor_allergen_index` (1 to 12), `pm25` (µg/m³), `gas_level` (unit `L`; the
  integration's strings file calls it `gas`, so the entity has no name of its own and is
  called after the device, e.g. `sensor.office`; seen in the test Home Assistant on
  2026-12-18),
  `total_volatile_organic_compounds` (unit `L`), `humidity` (%), `temperature` (°C),
  `time_remaining` (min), and the diagnostic sensors `water_level` (%) and `rssi`.
- **The main entities' attributes.** The fan has `preferred_index` (`pm25`,
  `indoor_allergen_index` or `gas_level`), `preset_mode` and `percentage`. The humidifier
  has `current_humidity`, `humidity` (target) and `action`. The climate entity has
  `temperature` (target), `hvac_action` and `current_temperature`, which the CX5120 leaves
  empty; its temperature comes from the temperature sensor.
- **Gas is one of two sensors, never both.** Seen in the status dumps of the integration's
  issue tracker (2026-12-18): devices on the older protocol (AC2939, AC3021, AC3033,
  AC3039, AC3055, AC3836, AC3858, AC4231, AC4236, AC4550, AC4558, AC5660) report the gas
  level as `tvoc`, values 1 to 4, which the integration exposes as
  `total_volatile_organic_compounds`. Devices on the newer protocol (AC4221, AMF765,
  AMF870, AMF970) report it as `D03122`, exposed as `gas`. A preferred index of `gas_level`
  refers to whichever the device has.
- **Filter sensors** (diagnostic): `pre_filter`, `hepa_filter`, `active_carbon_filter`,
  `wick`, `nanoprotect_filter`. The NanoProtect pre-filter of newer models has the key
  `pre_filter` as well, in percent. The state is a percentage when the device reports the
  filter's total life, with the attributes `total` and `time_remaining` (hours);
  otherwise the state is the remaining hours. All of them are diagnostic entities.
- **Binary sensors**: `water_tank` (device class `moisture`: on = water in the tank, off =
  empty), `humidification`. Some humidifiers (AC3420, HU1509) have the water tank sensor
  but no `water_level`; the card then shows the tank as its water icon (green when on,
  blinking red when off).
- **Water level** reads 0 when the device reports its "no water" errors.
- **Icons.** The integration registers the icon set `pap:` with Home Assistant's frontend,
  so `<ha-icon icon="pap:iai">` works wherever the integration is installed. Used by the
  card: `pap:iai`, `pap:pm25b`, `pap:gas`, `pap:humidity_button`, `pap:filter_replacement`,
  `pap:prefilter_cleaning`, `pap:prefilter_wick_cleaning`, `pap:nanoprotect_filter`,
  `pap:water_refill`, `pap:heating`.
- A card can see `platform`, `translation_key`, `device_id` and `entity_category` of every
  entity in `hass.entities`. Discovery uses these, never the entity ID.

### 2.2 The colour of the air quality light

From the Philips user manuals (AC3033, AC3036, AC3059, AC3854, AC4236, AC4558), read on
2026-12-18:

- The light has four colours: blue (good), blue-purple (fair), purple-red (poor), red (very
  poor).
- **The colour is the worst level among PM2.5, IAI and gas.** It does not follow the
  preferred index; that only decides which number the display shows.
- IAI: 1 to 3 blue, 4 to 6 blue-purple, 7 to 9 purple-red, 10 to 12 red. The same on every
  model.
- Gas: L1 blue, L2 blue-purple, L3 purple-red, L4 red. The same on every model.
- PM2.5 differs by model and market:

  | Scale                | Blue | Blue-purple | Purple-red | Red   | Seen in the manuals of   |
  | -------------------- | ---- | ----------- | ---------- | ----- | ------------------------ |
  | `standard` (default) | ≤ 12 | 13 to 35    | 36 to 55   | > 55  | AC3033, AC4236, AC4558   |
  | `china`              | ≤ 35 | 36 to 75    | 76 to 115  | > 115 | AC3036, AC3854           |
  | `india`              | ≤ 60 | 61 to 120   | 121 to 250 | > 250 | AC3059                   |

- The indexes do not move together. A Philips support page maps IAI levels to PM2.5 ranges,
  but the owner's devices report otherwise (2026-12-18): PM2.5 18 with IAI 4, PM2.5 13 with
  IAI 4, PM2.5 11 with IAI 3. So the worst-level rule matters in daily use: at PM2.5 11 and
  IAI 4 the light is blue-purple although PM2.5 alone would be blue.

### 2.3 The setup this card replaces

Per device one `custom:button-card` with the ring as an icon (`kongo09:circle`) coloured by
the IAI (≤ 3 `blue`, ≤ 6 `#6666ff`, ≤ 9 `#ff00ff`, above `red`) with a glow
(`drop-shadow(0 0 0.7rem)`), and three nested cards placed over it: the maintenance icons at
25 % from the top, the preferred index at the centre, and the rows for the other index,
temperature and humidity below. Maintenance icons are dark green, dark orange at ≤ 72 and
blinking dark red at ≤ 24 (water level: ≤ 30 and ≤ 10). The old card takes no input
(`pointer-events: none`).

The three templates, shared by the owner on 2026-12-18:

- `ac_state` only defines variables (`is_on`, `has_iai`, `has_days_pre` and so on) and none
  of them is used by the cards. They read attributes of an older version of the integration
  (`filter_pre_remaining_raw`, a preferred index of `"PM2.5"`). So the current card looks
  the same whether the purifier is on or off. The new card does the same for a purifier
  (3.2).
- Sizes, in percent of the card's width (`cqw`), each with a pixel cap that is reached at a
  card width of 360 px:

  | Part                    | Size                                             | Cap           |
  | ----------------------- | ------------------------------------------------ | ------------- |
  | Maintenance icon cell   | 11.1 % wide, 8.3 % high                          | 40 × 30 px    |
  | Secondary reading row   | 27.8 % wide, 8.3 % high, icon left, text 3.9 %   | 100 × 30 px, text 100 % |
  | Primary reading         | text 15.6 %, icon half the cell                  | text 400 %    |

- Positions over the ring: maintenance row at 25 % from the top, primary reading centred and
  moved up by 60 % of its own height, secondary rows from 58 % down, no gap between rows.

## 3. Behaviour

### 3.1 Layout

A square card with one ring. Inside the ring, from top to bottom:

1. **Maintenance row**: one icon per filter and water sensor the device has.
2. **Primary reading**: the icon of the index on the left, its value large on the right.
3. **Secondary readings**: one row per reading, icon and value with unit.

A device with few sensors shows fewer rows and no empty space is reserved, as in the
reference screenshot of the simple purifier. Below the ring there is nothing by default; the
name is optional (`show_name`).

### 3.2 Ring

| Situation                                   | Ring                                                    |
| ------------------------------------------- | ------------------------------------------------------- |
| On, air quality known                       | Colour of the level (3.3), with glow                    |
| On, no air quality sensor (heater, fan, HU) | Colour of the function (3.6), with glow                 |
| Off, air quality known                      | Colour of the level, with glow: the device still measures |
| Off, no air quality                         | Grey, no glow; readings stay as long as they are reported |
| Unavailable or unknown                      | Very low contrast, no glow, the word "Unavailable", no readings |
| Entity missing                              | Home Assistant's error card look, with the entity ID    |

A purifier that is off keeps its air quality colour (owner's decision, 2026-12-18, after
seeing the grey ring on the dashboard): the device keeps measuring, and the old cards kept
the colour as well.

Default colours, all replaceable through CSS variables: good `#0055ff`, fair `#8f4dff`,
poor `#cc33ff`, very poor `#ff0048`. One palette for every model (owner's decision,
2026-12-19), taken from photos of an AC2729 at good (hue about 213°), fair (250°), poor
(276°) and very poor (343°) air, more saturated than the photos so the ring stands out on
light and dark cards. Models differ: an AC2889 lights good at about 220° and fair at about
293°. Colours per model were considered and not taken; the variables adjust the colours
instead. Good is the AC2889's hue at full saturation (owner's decision, 2026-12-19, after
`#1a5cff` in 0.1.5 looked pale).

History: the old cards' colours (fair `#6666ff`, poor `#ff00ff`) looked unlike an AC2889;
0.1.3 took fair from one photo of it (`#b000ff`) and set poor `#ff0080`, which was too
pink for the AC2729 on every level.

### 3.3 Air quality level

1. For each index sensor found (IAI, PM2.5, gas), work out its level 1 to 4 from the tables
   in 2.2. PM2.5 uses the scale from `pm25_scale`.
2. A sensor that is unavailable, unknown or not a number gives no level.
3. `ring_source: auto` (default): the ring shows the worst level, as the device does.
   `ring_source: preferred`: the level of the preferred index only. `iai`, `pm25`, `gas`:
   that index only.
4. No level at all: the ring of the function (3.6).

"Gas" here means whichever of the two gas sensors the device has (2.1): `gas` on the newer
protocol, `total_volatile_organic_compounds` on the older one. Both report the level 1 to 4
and both count towards the ring. The card shows the value as on the device, "L1" to "L4".

### 3.4 Readings

**Primary reading**, first match wins:

1. `primary` from the config, if set to an index or an entity.
2. The preferred index, read from the fan's `preferred_index` attribute, else from the
   state of the `preferred_index` select.
3. The first index the device has, in the order IAI, PM2.5, gas.
4. Heater: the current temperature. Humidifier-only: the current humidity.
5. Otherwise the fan's speed in percent.

**Secondary readings**, in this order, each only if the device has it and it is not the
primary reading: IAI, PM2.5, gas, temperature, humidity. A heater adds the target
temperature after the temperature, a humidifier the target humidity after the humidity.
In the editor each automatic row can be hidden, and rows for any other sensor can be added
with an optional icon.

Values are shown through `hass.formatEntityState()`, so number format and unit follow the
user's settings. The index values in the ring show no unit. A reading that is unavailable
shows a dash.

### 3.5 Maintenance icons

One icon per sensor found, in this order: pre-filter, HEPA filter, active carbon filter,
NanoProtect filter, NanoProtect pre-filter, water level, wick.

| State   | Filter in hours | Filter in percent | Water level | Look                            |
| ------- | --------------- | ----------------- | ----------- | ------------------------------- |
| OK      | above 72 h      | above 10 %        | above 30 %  | Green                           |
| Warning | ≤ 72 h          | ≤ 10 %            | ≤ 30 %      | Orange                          |
| Alert   | ≤ 24 h          | ≤ 5 %             | ≤ 10 %      | Red, blinking with a 3 s period |
| Unknown | no number       | no number         | no number   | Grey                            |

- The thresholds adapt to the type of the filter sensor's state (owner's decision,
  2026-12-18): a sensor whose unit is hours uses the hour thresholds, one whose unit is
  percent the percent thresholds. The type is read from the unit of measurement.
- 72 h and 24 h are today's values. The percent defaults of 10 and 5 are a proposal: the
  integration rounds to whole percent, and 72 h of a 4800 h filter would be 2 %.
- All six values can be changed in the editor (`filter_hours_warning`,
  `filter_hours_alert`, `filter_percent_warning`, `filter_percent_alert`, `water_warning`,
  `water_alert`).
- Each icon can be hidden (`hide`), and the whole row with `show_maintenance: false`.
- Colour is not the only signal: warning and alert icons get a tooltip and an accessible
  label with the sensor's name and value, and an alert blinks.
- With `prefers-reduced-motion` the alert does not blink and carries a small mark on the
  icon instead. Only one of the two at a time (owner's decision, 2026-12-18): a mark next
  to a blinking icon stood alone while the icon faded.

### 3.6 Devices without air quality sensors

"Every device of the integration" is in scope for version 1. No reference screenshots exist
for these; the owner confirmed the design below on the preview page on 2026-12-18.

| Device                 | Main entity  | Ring when on                                      | Primary reading     |
| ---------------------- | ------------ | ------------------------------------------------- | ------------------- |
| Heater (CX3120, CX5120)| `climate`, with its `fan` | Warm colour (`#ff6f22`) while heating, neutral while idle or fan only | Current temperature |
| Humidifier (HU models) | `humidifier` | Neutral; blue-green (`#26c6da`) while humidifying | Current humidity    |
| Fan (CX3550, AMF without sensors) | `fan` | Neutral (theme's primary colour)             | Speed in percent    |

A fan or heater that does have PM2.5 or gas sensors (AMF765, AMF870) is treated as a
purifier: its ring follows the air quality.

### 3.7 Interaction

Version 1 only opens Home Assistant's details dialogs (more-info); owner's decisions of
2026-12-18:

- **A tap on a sensor opens the dialog of that sensor.** Tappable are the primary reading,
  each secondary row and each maintenance icon. Each opens the dialog of its own entity; a
  target temperature or target humidity row opens the dialog of the climate or humidifier
  entity.
- **A tap on the ring opens the dialog of the card's main entity** (`entity`: the fan,
  humidifier or climate entity), where the device can be switched and its mode set. "The
  ring" is the ring and everything inside it that is not a sensor, so the target is large
  and a tap that just misses a small icon still does something sensible. The name under
  the ring, if shown, does the same.
- The card itself never switches the device or changes a setting.
- Each tappable part is a button: reachable with Tab, activated with Enter or Space, with
  a visible focus ring and a label made of the name and value. The ring comes first in the
  Tab order, its label holds the device name, state and air quality level. The touch area
  of a maintenance icon is its whole cell, not only the drawing.
- The dialog opens through the `hass-more-info` event. Moving more than 10 px between
  press and release cancels the tap, so that scrolling over the card opens nothing.
- A reading whose entity is missing is not tappable.

Further gestures (double tap and hold, other actions on the ring such as power, each with a
standard Home Assistant action and an optional confirmation) are planned for a later
version; the option names `tap_action`, `double_tap_action` and `hold_action` are reserved
for them.

## 4. Configuration

```yaml
type: custom:philips-airpurifier-card
entity: fan.schlafzimmer           # required: fan, humidifier or climate of the integration
name: Schlafzimmer                 # optional, default the device name
show_name: false
ring_source: auto                  # auto | preferred | iai | pm25 | gas
pm25_scale: standard               # standard | china | india | custom
pm25_thresholds: [12, 35, 55]      # only with pm25_scale: custom
primary: auto                      # auto | iai | pm25 | gas | an entity ID
show_maintenance: true
filter_hours_warning: 72           # for filter sensors that report hours
filter_hours_alert: 24
filter_percent_warning: 10         # for filter sensors that report percent
filter_percent_alert: 5
water_warning: 30
water_alert: 10
hide: [temperature, wick]          # automatic rows and icons to leave out
readings:                          # extra rows
  - entity: sensor.schlafzimmer_co2
    icon: mdi:molecule-co2
entities:                          # replaces what discovery found, per role
  pm25: sensor.other_pm2_5
debug: false
```

Only `entity` is needed. Everything else is found through the device: the card takes the
entities of the same device and platform and matches them by translation key (2.1).

## 5. Editor

A visual editor that covers every option; YAML is never required. Entity picker limited to
the integration's fan, humidifier and climate entities, lists for `ring_source`,
`pm25_scale` and `primary`, switches for the rows and icons the chosen device has, number
fields for the thresholds, a list editor for extra readings, and the diagnostics switch.
The card is in the card picker with a live preview and is suggested for the integration's
entities (`getEntitySuggestion`).

## 6. Layout and theming

- Works in sections views: `getGridOptions()` (default 12 columns × 6 rows, a full
  section; minimum 3 × 3) and `getCardSize()`. The default is to be tried in practice by
  the owner.
- The ring scales with the card and keeps a 1:1 aspect ratio; icons and text scale with the
  ring at every size, also above 360 px (owner's decision, 2026-12-18) (container queries,
  with a fixed-size fallback for masonry views). Row text stays at 9 px or more where a row
  has room for it; a ring under 150 px shows the first two rows only.
- Light and dark themes. The glow is made for dark themes; in a light theme it is weaker so
  the ring stays crisp.
- CSS variables: `--pap-ring-good`, `--pap-ring-fair`, `--pap-ring-poor`,
  `--pap-ring-very-poor`, `--pap-ring-neutral`, `--pap-ring-heating`,
  `--pap-ring-humidifying`, `--pap-ring-off`, `--pap-ring-glow`,
  `--pap-ok-color`, `--pap-warning-color`, `--pap-alert-color`, each with a theme fallback.
- `prefers-reduced-motion`: no blinking.

## 7. Tech

- TypeScript (strict) and Lit, built by Vite into one file
  `dist/philips-airpurifier-card.js`. Lit is the only runtime dependency, bundled. No
  `custom-card-helpers` (unmaintained) and no dependency on Home Assistant's frontend
  types: the parts of the frontend API the card uses are typed in `src/types.ts`.
- The built file is not in the repository; the release workflow builds it and attaches it
  to the GitHub release.
- Logic in pure modules (discovery, air quality level, readings, maintenance) that are
  tested without a browser; the card element stays thin. Table-driven unit tests with
  Vitest and happy-dom, coverage gate at 95 % for statements, branches, functions and
  lines.
- ESLint with the strict type-checked rules, Prettier, `tsc --noEmit`. One command,
  `npm run check`, runs types, lint, tests with coverage and the build, locally and in CI.
- All texts in locale files, `en` and `de`, with a lint for missing keys. Sensor names,
  states, numbers and units come from Home Assistant (`hass.formatEntityState`).
- The card renders again only when one of its own entities changes (`shouldUpdate`), not
  on every state change in the home.
- Accessibility: readings are real text, the drawing is hidden from screen readers, no
  state is conveyed by colour alone.
- Dev container with a test Home Assistant. The real integration is installed there at a
  pinned commit and fed with recorded status data instead of a device on the network.
- A local preview page with every state, and a public demo on GitHub Pages.
- GitHub Actions: check, HACS validation with no check ignored, release with the built file
  attached.

## 8. Acceptance criteria

1. With only `entity` set, the card finds its sensors on a purifier-humidifier and on a
   simple purifier and looks like the two reference screenshots.
2. The ring colour is the worst level of PM2.5, IAI and gas with the thresholds of 2.2, and
   changing `pm25_scale` or `ring_source` changes it as specified.
3. The primary reading follows the device's preferred index when it is changed on the
   device or through the select entity.
4. Maintenance icons are green, orange and blinking red at the thresholds, and a device
   without a sensor shows no icon for it.
5. Off, unavailable and a missing entity render as in 3.2, without errors in the console.
6. A heater, a humidifier-only device and a plain fan render as in 3.6.
7. The visual editor creates a working card without YAML.
8. Where the integration is missing or its icons do not load, the card still renders, with
   Material Design icons as fallback and a hint in the diagnostics.
9. The HACS validation action passes. The README documents every option.
10. A tap, and Enter on the keyboard, on the primary reading, a secondary row and a
    maintenance icon opens the details dialog of that sensor; on the ring, or between the
    sensors inside it, the dialog of the main entity.

## 9. Out of scope (version 1)

Controls on the card (power, mode, speed, target humidity), double tap, hold and
configurable actions, history graphs,
several devices in one card, other Philips integrations, and the device's timer.

## 10. Reference

Two screenshots from the owner's dashboard (2026-12-18): a purifier-humidifier with five
maintenance icons, PM2.5 as the primary reading, and IAI, temperature and humidity below;
and a simple purifier with one maintenance icon, PM2.5 and IAI. The YAML of the first is in
the conversation that started this project (entities `fan.schlafzimmer`,
`sensor.schlafzimmer_*`). Once the card works, swap the cards and remove the button-card
templates and the icon set used for the ring.
