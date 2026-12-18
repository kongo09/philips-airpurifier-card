import { describe, expect, it, vi } from "vitest";
import { CARD_TYPE, PhilipsAirpurifierCard } from "../src/philips-airpurifier-card";
import type { HomeAssistant } from "../src/types";
import { DEVICES, makeHass } from "./fixtures";

async function mount(hass: HomeAssistant, entity: string = DEVICES.ac2729) {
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

  it("renders nothing without config or hass", async () => {
    const card = new PhilipsAirpurifierCard();
    document.body.append(card);
    await card.updateComplete;
    expect(card.shadowRoot?.querySelector("ha-card")).toBeNull();
  });

  it("prints the view", async () => {
    expect(text(await mount(makeHass()))).toContain("Bedroom | on | purifier | fair");
    expect(text(await mount(makeHass(), "fan.gone"))).toContain("fan.gone | missing");
  });

  it("renders again only when one of its entities or the registries change", async () => {
    const card = await mount(makeHass());
    const render = vi.spyOn(card as unknown as { render: () => unknown }, "render");
    // As Home Assistant does: a new hass with new objects only for what changed.
    const change = (id: string, state: string): HomeAssistant => {
      const current = card.hass;
      const old = current?.states[id];
      if (!current || !old) throw new Error("fixture");
      return { ...current, states: { ...current.states, [id]: { ...old, state } } };
    };
    card.hass = change("fan.study", "off");
    await card.updateComplete;
    expect(render).not.toHaveBeenCalled();
    card.hass = change("sensor.bedroom_pm2_5", "80");
    await card.updateComplete;
    expect(render).toHaveBeenCalledTimes(1);
    expect(text(card)).toContain("primary: pm25 80");
    card.hass = { ...card.hass, entities: { ...card.hass.entities } };
    await card.updateComplete;
    expect(render).toHaveBeenCalledTimes(2);
    card.hass = { ...card.hass, language: "de" };
    await card.updateComplete;
    expect(render).toHaveBeenCalledTimes(3);
  });

  it("has a size for masonry and sections views", () => {
    const card = new PhilipsAirpurifierCard();
    expect(card.getCardSize()).toBe(6);
    expect(card.getGridOptions()).toMatchObject({ columns: 6, rows: 6 });
  });
});
