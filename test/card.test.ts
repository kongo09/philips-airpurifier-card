import { describe, expect, it, vi } from "vitest";
import { CARD_TYPE, PhilipsAirpurifierCard } from "../src/philips-airpurifier-card";
import type { HassEntity, HomeAssistant } from "../src/types";

function hassWith(states: HassEntity[]): HomeAssistant {
  return {
    states: Object.fromEntries(states.map((s) => [s.entity_id, s])),
    entities: {},
    devices: {},
    formatEntityState: (s) => s.state,
  };
}

const fan = (state: string): HassEntity => ({
  entity_id: "fan.bedroom",
  state,
  attributes: { friendly_name: "Bedroom" },
});

async function mount(hass: HomeAssistant, entity = "fan.bedroom") {
  const card = new PhilipsAirpurifierCard();
  card.setConfig({ type: `custom:${CARD_TYPE}`, entity });
  card.hass = hass;
  document.body.append(card);
  await card.updateComplete;
  return card;
}

const text = (card: PhilipsAirpurifierCard) => card.shadowRoot?.textContent.replace(/\s+/g, " ");

describe("placeholder card", () => {
  it("is registered", () => {
    expect(customElements.get(CARD_TYPE)).toBe(PhilipsAirpurifierCard);
    expect(window.customCards?.some((card) => card.type === CARD_TYPE)).toBe(true);
  });

  it("registers once when the file is loaded twice", async () => {
    const before = window.customCards?.length;
    vi.resetModules();
    await import("../src/philips-airpurifier-card");
    expect(window.customCards?.length).toBe(before);
  });

  it("requires an entity", () => {
    const card = new PhilipsAirpurifierCard();
    expect(() => {
      card.setConfig({ type: `custom:${CARD_TYPE}` } as never);
    }).toThrow();
  });

  it("renders nothing without a config", async () => {
    const card = new PhilipsAirpurifierCard();
    document.body.append(card);
    await card.updateComplete;
    expect(card.shadowRoot?.querySelector("ha-card")).toBeNull();
  });

  it("shows name and state, and a dash for a missing entity", async () => {
    expect(text(await mount(hassWith([fan("on")])))).toContain("Bedroom");
    expect(text(await mount(hassWith([]), "fan.gone"))).toContain("fan.gone –");
  });

  it("prefers the configured name", async () => {
    const card = await mount(hassWith([fan("on")]));
    card.setConfig({ type: `custom:${CARD_TYPE}`, entity: "fan.bedroom", name: "Sleep" });
    await card.updateComplete;
    expect(text(card)).toContain("Sleep");
  });

  it("renders again only when its own entity changes", async () => {
    const card = await mount(hassWith([fan("on")]));
    const other: HassEntity = { entity_id: "light.x", state: "on", attributes: {} };
    card.hass = hassWith([fan("on"), other]);
    await card.updateComplete;
    expect(text(card)).toContain("on");
    card.hass = hassWith([fan("off")]);
    await card.updateComplete;
    expect(text(card)).toContain("off");
  });

  it("has a size for masonry and sections views", () => {
    const card = new PhilipsAirpurifierCard();
    expect(card.getCardSize()).toBe(6);
    expect(card.getGridOptions()).toMatchObject({ columns: 6, rows: 6 });
  });
});
