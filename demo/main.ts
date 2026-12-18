// The preview page: every state, level, device kind and size of the card,
// built from the test fixtures (the nine simulated devices). `npm run demo`.
import { html, render } from "lit";
import { CARD_TYPE, PhilipsAirpurifierCard } from "../src/philips-airpurifier-card";
import type { HomeAssistant, PhilipsAirpurifierCardConfig } from "../src/types";
import { DEVICES, makeHass } from "../test/fixtures";
import { defineStubs } from "./ha-stubs";

defineStubs();

type Changes = Parameters<typeof makeHass>[0];

interface Sample {
  label: string;
  config?: Partial<PhilipsAirpurifierCardConfig>;
  changes?: Changes;
  remove?: string[];
  /** Card width in px, if not the section's. */
  width?: number;
}

interface Section {
  title: string;
  note?: string;
  /** Card width in px; default 300. */
  width?: number;
  samples: Sample[];
}

const bedroom = (pm25: string, iai = "1"): Changes => ({
  "sensor.bedroom_pm2_5": pm25,
  "sensor.bedroom_indoor_allergen_index": iai,
});

const filters = (hours: string): Changes => ({
  "sensor.bedroom_pre_filter": hours,
  "sensor.bedroom_hepa_filter": hours,
  "sensor.bedroom_active_carbon_filter": hours,
  "sensor.bedroom_wick": hours,
});

const SECTIONS: Section[] = [
  {
    title: "Overview",
    note: "The README's images of the states are taken from this section, in both themes.",
    width: 260,
    samples: [
      {
        label: "Clean air",
        config: { show_name: true },
        changes: { ...bedroom("4"), ...filters("400"), "sensor.bedroom_water_level": "80" },
      },
      {
        label: "Poor air, filter and water due",
        config: { show_name: true },
        changes: {
          ...bedroom("48", "8"),
          ...filters("400"),
          "sensor.bedroom_pre_filter": "50",
          "sensor.bedroom_water_level": "0",
        },
      },
      {
        label: "Simple purifier",
        config: { entity: DEVICES.ac0850, show_name: true },
        changes: { "sensor.study_pm2_5": "14", "sensor.study_indoor_allergen_index": "3" },
      },
      { label: "Heater", config: { entity: DEVICES.cx5120, show_name: true } },
      { label: "Humidifier", config: { entity: DEVICES.hu1509, show_name: true } },
      {
        label: "Off, still measuring",
        config: { show_name: true },
        changes: {
          [DEVICES.ac2729]: "off",
          ...filters("400"),
          "sensor.bedroom_water_level": "80",
        },
      },
    ],
  },
  {
    title: "Reference",
    note: "The two devices of the reference screenshots, with their readings at the time.",
    width: 616,
    samples: [
      {
        label: "AC2729",
        changes: { ...bedroom("4"), "sensor.bedroom_humidity": "45" },
      },
      {
        label: "AC0850",
        config: { entity: DEVICES.ac0850 },
        changes: {
          "sensor.study_pm2_5": "1",
          "sensor.study_indoor_allergen_index": "1",
          "sensor.study_nanoprotect_filter": "100",
        },
      },
    ],
  },
  {
    title: "Air quality",
    note: "The ring shows the worst level of PM2.5, IAI and gas (spec 3.3).",
    samples: [
      { label: "Good: PM2.5 5", changes: bedroom("5") },
      { label: "Fair: PM2.5 20", changes: bedroom("20") },
      { label: "Poor: PM2.5 45", changes: bedroom("45") },
      { label: "Very poor: PM2.5 80", changes: bedroom("80") },
      { label: "Very poor: IAI 11", changes: bedroom("5", "11") },
      { label: "Gas L4 (AC3858)", config: { entity: DEVICES.ac3858 } },
      {
        label: "PM2.5 40, China scale: fair",
        config: { pm25_scale: "china" },
        changes: bedroom("40"),
      },
      { label: "ring_source: iai", config: { ring_source: "iai" }, changes: bedroom("80") },
    ],
  },
  {
    title: "Maintenance",
    note: "Hours: warning at 72, alert at 24. Percent: 10 and 5. Water: 30 and 10.",
    samples: [
      {
        label: "All fine",
        changes: { ...filters("400"), "sensor.bedroom_water_level": "100" },
      },
      {
        label: "Due soon",
        changes: { ...filters("50"), "sensor.bedroom_water_level": "20" },
      },
      { label: "Due now", changes: { ...filters("10"), "sensor.bedroom_water_level": "0" } },
      {
        label: "Percent (AC3858)",
        config: { entity: DEVICES.ac3858 },
        changes: { "sensor.kitchen_pre_filter": "8", "sensor.kitchen_hepa_filter": "3" },
      },
      { label: "Hidden", config: { show_maintenance: false } },
    ],
  },
  {
    title: "Devices",
    note: "Every simulated device with only its entity set.",
    samples: Object.entries(DEVICES).map(([model, entity]) => ({
      label: model.toUpperCase(),
      config: { entity },
    })),
  },
  {
    title: "States",
    samples: [
      { label: "On", config: { show_name: true } },
      { label: "Off", changes: { [DEVICES.ac2729]: "off" } },
      { label: "Unavailable", changes: { [DEVICES.ac2729]: "unavailable" } },
      {
        label: "Heater off",
        config: { entity: DEVICES.cx5120 },
        changes: { [DEVICES.cx5120]: "off" },
      },
      { label: "Missing entity", config: { entity: "fan.does_not_exist" } },
      { label: "No entity chosen", config: { entity: "" } },
      {
        label: "Sensor missing",
        remove: ["sensor.bedroom_temperature"],
        config: { readings: [{ entity: "sensor.gone", icon: "mdi:molecule-co2" }] },
      },
      {
        label: "Extra rows",
        config: {
          primary: "iai",
          hide: ["humidity"],
          readings: [{ entity: "sensor.bedroom_rssi", icon: "mdi:wifi" }],
        },
      },
    ],
  },
  {
    title: "Sizes",
    samples: [120, 180, 240, 360, 480].map((width) => ({
      label: `${String(width)} px`,
      config: { entity: DEVICES.amf870, show_name: true },
      width,
    })),
  },
];

let dark = true;

function hassFor(sample: Sample): HomeAssistant {
  return {
    ...makeHass(sample.changes, sample.remove),
    themes: { darkMode: dark },
    language: "en",
  };
}

function card(sample: Sample, width: number) {
  const config: PhilipsAirpurifierCardConfig = {
    type: `custom:${CARD_TYPE}`,
    entity: DEVICES.ac2729,
    ...sample.config,
  };
  const el = new PhilipsAirpurifierCard();
  el.setConfig(config);
  el.hass = hassFor(sample);
  el.style.width = `${String(sample.width ?? width)}px`;
  return html`<figure>
    ${el}
    <figcaption>${sample.label}</figcaption>
  </figure>`;
}

function draw(): void {
  document.body.classList.toggle("light", !dark);
  const page = html`<header>
      <h1>Philips Air Purifier Card: preview</h1>
      <button
        @click=${() => {
          dark = !dark;
          draw();
        }}
      >
        ${dark ? "Light theme" : "Dark theme"}
      </button>
      <span class="hint"
        >${
          window.customIcons?.pap
            ? "pap: icons from the test Home Assistant"
            : "pap: icons missing (test Home Assistant not running): fallbacks shown"
        }</span
      >
    </header>
    ${SECTIONS.map(
      (section) =>
        html`<section>
          <h2>${section.title}</h2>
          ${section.note ? html`<p>${section.note}</p>` : ""}
          <div class="grid">${section.samples.map((s) => card(s, section.width ?? 300))}</div>
        </section>`,
    )}`;
  // New card elements on every draw, with the theme in their hass.
  render(page, document.body);
}

// The icon loader of the integration comes from the test Home Assistant
// through the preview server's proxy; give it a moment, then draw either way.
const waitForIcons = async () => {
  for (let i = 0; i < 20 && !window.customIcons?.pap; i++) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
};
void waitForIcons().then(draw);
