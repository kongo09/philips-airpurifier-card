# Philips Air Purifier Card

A dashboard card for [Home Assistant](https://www.home-assistant.io/) that shows a Philips air
purifier as a glowing ring, the way the device's own display does. The ring takes the colour
of the air quality. Inside it are the index the device shows, the other readings, and an
icon for each filter and for the water.

It works with every device of the
[Philips AirPurifier integration](https://github.com/kongo09/philips-airpurifier-coap):
air purifiers, purifiers with a humidifier, humidifiers, heaters and fans.

![Six cards: clean air, poor air with a filter and the water due, a simple purifier, a heater, a humidifier, and a purifier that is switched off but still measuring](https://raw.githubusercontent.com/kongo09/philips-airpurifier-card/main/docs/images/states-light.png)

**[Try the live demo](https://kongo09.github.io/philips-airpurifier-card/)** in your
browser. No device is needed.

This is an unofficial project. It is not affiliated with or endorsed by Philips or Versuni.

## What the card shows

### The ring

| Ring                     | Meaning                                                                 |
| ------------------------ | ----------------------------------------------------------------------- |
| Blue                     | Good air                                                                |
| Blue-violet              | Fair                                                                    |
| Violet                   | Poor                                                                    |
| Red                      | Very poor                                                               |
| Orange                   | A heater that is heating                                                |
| Blue-green               | A humidifier that is humidifying                                        |
| Your theme's main colour | A device without an air quality sensor, or a heater that is not heating |
| Grey, without glow       | A device without an air quality sensor is off.                          |
| Pale, "Unavailable"      | Home Assistant cannot reach the device.                                 |

A purifier that is switched off keeps measuring, so its ring keeps the colour of the air
quality and its readings stay.

The colour follows the rule of the light on the device: it is the **worst** of the indexes
the device measures (PM2.5, allergens and gas), not only the one it shows as a number. With
PM2.5 at 11 and the allergen index at 4, the ring is blue-violet, as on the device.

| Index                   | Blue     | Blue-violet | Violet     | Red       |
| ----------------------- | -------- | ----------- | ---------- | --------- |
| Indoor allergen index   | 1 to 3   | 4 to 6      | 7 to 9     | 10 to 12  |
| Gas                     | L1       | L2          | L3         | L4        |
| PM2.5, standard (µg/m³) | up to 12 | 13 to 35    | 36 to 55   | above 55  |
| PM2.5, China (µg/m³)    | up to 35 | 36 to 75    | 76 to 115  | above 115 |
| PM2.5, India (µg/m³)    | up to 60 | 61 to 120   | 121 to 250 | above 250 |

Philips uses different PM2.5 limits in different markets. The card uses the standard ones
unless you choose another scale (see [Air quality](#air-quality)). If the ring and the light
on your device disagree at a PM2.5 between 13 and 35, try the China scale.

### Inside the ring

From top to bottom:

1. **Filters and water**: one icon for each filter the device has, and one for the water.
2. **The large reading**: the index the device shows on its own display. A heater shows the
   temperature, a humidifier the humidity, a fan its speed.
3. **The rows below it**: the other indexes, temperature and humidity. A heater adds its
   target temperature, a humidifier its target humidity.

A device with fewer sensors shows fewer rows. The name of the device can be shown below the
ring.

The icons for filters and water change colour when something is due:

| Icon          | Filter that counts hours | Filter that counts percent | Water level    |
| ------------- | ------------------------ | -------------------------- | -------------- |
| Green         | more than 72 h           | more than 10 %             | more than 30 % |
| Orange        | 72 h or less             | 10 % or less               | 30 % or less   |
| Red, blinking | 24 h or less             | 5 % or less                | 10 % or less   |
| Grey          | no value                 | no value                   | no value       |

The blinking tells a red icon apart without relying on colour. If your system is set to
reduce motion, the icon does not blink and carries a small dot instead. Devices with a
water tank sensor but no water level show the tank: green with water, red without. Every
limit can be changed (see [Filters and water](#filters-and-water)).

The card follows your Home Assistant theme, light or dark, and your language. English and
German are included. Numbers and units come from Home Assistant, in your format.

![The same six cards in a dark theme](https://raw.githubusercontent.com/kongo09/philips-airpurifier-card/main/docs/images/states-dark.png)

## What you can do on the card

| Tap on                               | Opens                                                                         |
| ------------------------------------ | ----------------------------------------------------------------------------- |
| A reading, large or in a row         | The details of that sensor, with its history                                  |
| A filter or water icon               | The details of that sensor                                                    |
| The ring, or anywhere else inside it | The details of the device, where you can switch it on or off and set its mode |
| The name below the ring              | The details of the device                                                     |

The card itself never switches the device or changes a setting. Scrolling over the card
opens nothing.

The card also works from the keyboard: move between the ring, the readings and the icons
with Tab and press Enter or Space. Screen readers announce each part with its name, value
and state.

## What you need

- Home Assistant 2025.2 or later. The card is developed on version 2026.12 and tested on
  2025.2 as well, the oldest version the integration runs on. A few things need a newer
  Home Assistant: the card is suggested under "By entity" from 2026.6 on, and on older
  versions the field **More rows** in the card's settings is a small YAML box.
- The custom integration
  [philips-airpurifier-coap](https://github.com/kongo09/philips-airpurifier-coap), with
  your device set up in it. The card finds the device's sensors through this integration
  and uses its icons.

<!-- ha-marketplace:exclude-start -->

## Installation

### With the Marketplace

The Marketplace is part of Home Assistant from version 2026.11 on.

[![Open your Home Assistant instance and open a repository in the Marketplace.](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=kongo09&repository=philips-airpurifier-card&category=plugin)

1. Select the button above. It opens this card in the Marketplace of your own Home
   Assistant. If the Marketplace does not know the card yet, it offers to add it first:
   confirm that.
2. Install the card.
3. Reload the browser page, or close and reopen the Home Assistant app.

On an older Home Assistant with HACS, add `https://github.com/kongo09/philips-airpurifier-card`
as a custom repository of the type "Dashboard", and install it from there.

### By hand

1. Download `philips-airpurifier-card.js` from the
   [latest release](https://github.com/kongo09/philips-airpurifier-card/releases/latest).
2. Copy the file into the folder `www` inside your Home Assistant configuration folder.
   Create the folder if it does not exist, then restart Home Assistant once.
3. In Home Assistant, go to **Settings** > **Dashboards**, open the menu with the three dots
   and select **Resources**.
4. Select **Add resource**, enter `/local/philips-airpurifier-card.js`, choose **JavaScript
   module** and save.
5. Reload the browser page.

<!-- ha-marketplace:exclude-end -->

## Add the card to a dashboard

1. Open the dashboard, select the pencil to edit it, and select **Add card**.
2. Search for "Philips Air Purifier". If you pick your device under "By entity" first, the
   card is among the suggestions.
3. Choose your device under **Entity**. That is all the card needs: it finds the device's
   sensors, filters and water by itself.
4. Save.

In a sections view the card takes a full section width at first. You can make it smaller in
the **Layout** tab, down to a quarter of a section; a very small card shows two rows of
readings.

![The card's settings in Home Assistant with the Readings section open, and a preview of the card](https://raw.githubusercontent.com/kongo09/philips-airpurifier-card/main/docs/images/editor.png)

Every option below can be set in this form. You never have to write YAML, but you can: the
names in the tables are the YAML names. The form shows only the sections and choices that
fit the chosen device.

## Options

### Basics

| Option      | In the form                  | What it does                                                 | If you leave it empty |
| ----------- | ---------------------------- | ------------------------------------------------------------ | --------------------- |
| `entity`    | Entity                       | The device: its fan, humidifier or climate entity. Required. | –                     |
| `name`      | Name                         | The name below the ring.                                     | The device's name     |
| `show_name` | Show the name below the ring | Shows the name below the ring.                               | Off                   |

For a purifier with a humidifier, the fan and the humidifier entity give the same card.

### Air quality

This section is shown for devices that measure the air quality.

| Option            | In the form                        | What it does                                                         | If you leave it empty |
| ----------------- | ---------------------------------- | -------------------------------------------------------------------- | --------------------- |
| `ring_source`     | Ring colour                        | Which index colours the ring, from the list below.                   | `auto`                |
| `pm25_scale`      | PM2.5 scale                        | `standard`, `china`, `india` or `custom`. See [the ring](#the-ring). | `standard`            |
| `pm25_thresholds` | Good up to, Fair up to, Poor up to | With `custom`: the three upper limits, in µg/m³.                     | –                     |

| `ring_source` | In the form                            | What colours the ring               |
| ------------- | -------------------------------------- | ----------------------------------- |
| `auto`        | Worst of all indexes, as on the device | The worst level of all indexes      |
| `preferred`   | The index the device shows             | Only the index in the large reading |
| `iai`         | Indoor allergen index (IAI)            | Only the allergen index             |
| `pm25`        | PM2.5                                  | Only PM2.5                          |
| `gas`         | Gas                                    | Only the gas level                  |

### Readings

| Option     | In the form   | What it does                                                                                                 | If you leave it empty              |
| ---------- | ------------- | ------------------------------------------------------------------------------------------------------------ | ---------------------------------- |
| `primary`  | Large reading | `auto`, `iai`, `pm25`, `gas`, or any entity ID. In the form, "Another entity" opens a picker for the entity. | `auto`: the index the device shows |
| `hide`     | Rows below it | Untick a row to hide it. In YAML, a list of the rows and icons to hide.                                      | All rows shown                     |
| `readings` | More rows     | Rows for other entities, each with an icon of your choice.                                                   | None                               |

The rows that `hide` takes are `iai`, `pm25`, `gas`, `temperature`, `target_temperature`,
`humidity` and `target_humidity`. A row that is the large reading is not repeated below it.

The large reading follows the device: when you change the index on the device or in Home
Assistant, the card changes with it.

### Filters and water

This section is shown for devices that have filters or water.

| Option                   | In the form                            | What it does                                           | If you leave it empty |
| ------------------------ | -------------------------------------- | ------------------------------------------------------ | --------------------- |
| `show_maintenance`       | Show filters and water                 | Shows the row of icons.                                | On                    |
| `hide`                   | Icons                                  | Untick an icon to hide it.                             | All icons shown       |
| `filter_hours_warning`   | Orange at (filters that count hours)   | Hours left at which a filter turns orange.             | 72                    |
| `filter_hours_alert`     | Red at                                 | Hours left at which a filter turns red.                | 24                    |
| `filter_percent_warning` | Orange at (filters that count percent) | Percent left at which a filter turns orange.           | 10                    |
| `filter_percent_alert`   | Red at                                 | Percent left at which a filter turns red.              | 5                     |
| `water_warning`          | Orange at (water level)                | Water level in percent at which the icon turns orange. | 30                    |
| `water_alert`            | Red at                                 | Water level in percent at which the icon turns red.    | 10                    |

The icons that `hide` takes are `pre_filter`, `hepa_filter`, `active_carbon_filter`,
`nanoprotect_filter`, `water` and `wick`. Each device reports its filters either in hours or
in percent; the form shows the limits for the kind your device has.

### Sensors

The card finds these by itself. Under **Sensors** the form says for each one what it found.
Set one only if the card finds nothing, or to use an entity of your own, for example a
better thermometer in the same room.

| Option under `entities` | In the form                 |
| ----------------------- | --------------------------- |
| `iai`                   | Indoor allergen index (IAI) |
| `pm25`                  | PM2.5                       |
| `gas`                   | Gas                         |
| `temperature`           | Temperature                 |
| `humidity`              | Humidity                    |
| `pre_filter`            | Pre-filter                  |
| `hepa_filter`           | HEPA filter                 |
| `active_carbon_filter`  | Active carbon filter        |
| `nanoprotect_filter`    | NanoProtect filter          |
| `wick`                  | Wick                        |
| `water_level`           | Water level                 |
| `water_tank`            | Water tank                  |
| `preferred_index`       | Preferred index             |

In YAML, `fan`, `humidifier` and `climate` can be set the same way.

### Diagnostics

| Option  | In the form | What it does                                                                                                                                                                                                                       |
| ------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `debug` | Diagnostics | Shows a block of text on the card: versions, the entities the card found and their states, and how it worked out the colour. Copy it into a bug report. It contains no passwords or tokens, but it does contain your entity names. |

### Colours

The card takes its colours from these variables, which a theme can set:

| Variable                 | What it colours                                      | If it is not set                 |
| ------------------------ | ---------------------------------------------------- | -------------------------------- |
| `--pap-ring-good`        | The ring at good air                                 | `#0055ff`                        |
| `--pap-ring-fair`        | The ring at fair air                                 | `#8f4dff`                        |
| `--pap-ring-poor`        | The ring at poor air                                 | `#cc33ff`                        |
| `--pap-ring-very-poor`   | The ring at very poor air                            | `#ff0048`                        |
| `--pap-ring-heating`     | The ring of a heater that is heating                 | `#ff6f22`                        |
| `--pap-ring-humidifying` | The ring of a humidifier that is humidifying         | `#26c6da`                        |
| `--pap-ring-neutral`     | The ring without air quality                         | The theme's primary colour       |
| `--pap-ring-off`         | The ring of a device without air quality that is off | The theme's disabled colour      |
| `--pap-ring-glow`        | The size of the glow, for example `0px` for none     | A size that scales with the card |
| `--pap-ok-color`         | Filter and water icons that are fine                 | `#006400`                        |
| `--pap-warning-color`    | Icons that are due soon                              | `#ff8c00`                        |
| `--pap-alert-color`      | Icons that are due now                               | `#8b0000`                        |

## Examples

A purifier. Nothing else is needed:

```yaml
type: custom:philips-airpurifier-card
entity: fan.bedroom
```

With its name, the ring coloured by the allergen index only, and without the wick:

```yaml
type: custom:philips-airpurifier-card
entity: fan.bedroom
show_name: true
ring_source: iai
hide:
  - wick
```

A purifier in a market with other PM2.5 limits, warned earlier about its filters:

```yaml
type: custom:philips-airpurifier-card
entity: fan.living_room
pm25_scale: china
filter_hours_warning: 168
filter_hours_alert: 48
```

The carbon dioxide of another sensor in the room as an extra row:

```yaml
type: custom:philips-airpurifier-card
entity: fan.office
readings:
  - entity: sensor.office_co2
    icon: mdi:molecule-co2
```

Your own limits for PM2.5:

```yaml
type: custom:philips-airpurifier-card
entity: fan.bedroom
pm25_scale: custom
pm25_thresholds: [10, 25, 50]
```

## Known limits

- The card shows what the integration reports. If the device is slow to report, the card is
  slow too, and an unstable device shows "Unavailable" now and then.
- The card has no buttons of its own: switching the device and setting its mode happen in
  the details that open on a tap on the ring.
- One card shows one device.
- The filter and water icons only appear for sensors that are enabled in Home Assistant. The
  integration marks them as diagnostic entities; if you disabled one, its icon is missing.
- The card finds sensors only for devices of the philips-airpurifier-coap integration. With
  another integration, name each sensor under **Sensors** (in YAML: `entities`).
- The Copy button of the diagnostics needs Home Assistant to be opened over HTTPS, as with
  Home Assistant Cloud or the app. Over plain HTTP, select the text and copy it by hand.

## Troubleshooting

**"Custom element doesn't exist: philips-airpurifier-card"**
The card's file is not loaded. Reload the browser page; in the Home Assistant app, close and
reopen the app. If it stays, check under **Settings** > **Dashboards** > **Resources** that
the card is listed.

**The card says "Entity not available"**
The entity in the card's settings no longer exists, for example after it was renamed. Edit
the card and choose the device again.

**The icons look different from the device's**
The card uses the icons of the integration. If the integration is missing, or its icons did
not load, the card shows plain icons instead. Check that the integration is installed and
up to date, and reload the page.

**A reading or an icon is missing**
The device does not report it, or its entity is disabled in Home Assistant. Enable it under
**Settings** > **Devices & services**, or name another entity under **Sensors**.

**The ring has a different colour than the light on the device**
Your device may use other PM2.5 limits: try another **PM2.5 scale** under **Air quality**.
The diagnostics show the level and the index it comes from.

**Still stuck?**
Switch on **Diagnostics**, select **Copy**, and paste the text into a
[new issue](https://github.com/kongo09/philips-airpurifier-card/issues) together with what
you expected to see.

## Removal

1. Remove the card from your dashboards: edit the dashboard, open the card's menu and
   select **Delete**. If you skip this, the dashboard shows an error where the card was.
2. Installed with the Marketplace or HACS: open the card there and uninstall it. That
   removes the file and the resource.
3. Installed by hand: delete the entry under **Settings** > **Dashboards** > **Resources**,
   then delete `philips-airpurifier-card.js` from the `www` folder.

The card stores nothing else in Home Assistant.

## Quality

Home Assistant grades its built-in integrations on a
[quality scale](https://www.home-assistant.io/docs/quality_scale/). A dashboard card cannot
be graded on it, so this project applies the rules of the "Gold" level in the way that fits
a card:

| Quality scale theme      | What this card does                                                                                                                                                             |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Setup in the interface   | Every option is in the visual editor. YAML is never required.                                                                                                                   |
| Discovery                | The card finds the device's sensors by itself, and is suggested for the integration's devices when you add a card.                                                              |
| Translations             | All texts are in language files, English and German. Sensor names, numbers and units come from Home Assistant. More languages can be added.                                     |
| Unavailable devices      | Off, unavailable, unknown and missing entities are shown cleanly, without errors in the browser's log.                                                                          |
| Repairs                  | A removed or renamed entity gives a clear "Entity not available" on the card. Missing icons fall back to plain ones.                                                            |
| Diagnostics              | A switch shows a block of text on the card to copy into a bug report, without secrets.                                                                                          |
| Test coverage            | More than 95 % of the code is covered by automated tests, checked on every change. The card is also tested in a real Home Assistant with the integration and simulated devices. |
| Documentation            | This page: supported devices, every option, examples, limits, troubleshooting, installation and removal.                                                                        |
| Not applicable to a card | Config entries, polling, reauthentication, firmware updates, creating devices and entities.                                                                                     |

## Development

The source is TypeScript with [Lit](https://lit.dev/). Development runs in a dev container
that brings a Home Assistant with the integration and nine simulated devices, so no real
purifier is needed. [PLAN.md](PLAN.md) describes the setup and the decisions taken.

```sh
docker compose -f .devcontainer/docker-compose.yml up -d --build
# then, inside the dev container:
npm install
npm run check        # types, lint, tests with coverage, build
npm run ha:onboard   # once: prepares the test Home Assistant
```

Translations live in `src/translations`. To add a language, copy `en.json` to a file named
after the language code and translate the texts; `npm run lint` checks that nothing is
missing.

If you work on a change with an AI coding agent, [AGENTS.md](AGENTS.md) tells it how the
project is set up and which rules a change has to follow. It is a useful summary for
people, too.

## Licence

[MIT](LICENSE). Philips is a trademark of Koninklijke Philips N.V.; this project only uses
the name to say what the card is for. The icons shown on the card belong to the
philips-airpurifier-coap integration and are not part of this repository.
