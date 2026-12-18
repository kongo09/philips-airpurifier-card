import { afterEach, describe, expect, it, vi } from "vitest";
import { CARD_TYPE, PhilipsAirpurifierCard } from "../src/philips-airpurifier-card";
import type { HomeAssistant, PhilipsAirpurifierCardConfig } from "../src/types";
import { DEVICES, makeHass } from "./fixtures";

type Options = Partial<PhilipsAirpurifierCardConfig>;

async function mount(hass: HomeAssistant, options: Options = {}) {
  const card = new PhilipsAirpurifierCard();
  card.setConfig({ type: `custom:${CARD_TYPE}`, entity: DEVICES.ac2729, ...options });
  card.hass = hass;
  document.body.append(card);
  await card.updateComplete;
  return card;
}

const root = (card: PhilipsAirpurifierCard): ShadowRoot => {
  if (!card.shadowRoot) throw new Error("no shadow root");
  return card.shadowRoot;
};
const one = (card: PhilipsAirpurifierCard, selector: string): HTMLElement => {
  const found = root(card).querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`missing ${selector}`);
  return found;
};
const all = (card: PhilipsAirpurifierCard, selector: string) =>
  Array.from(root(card).querySelectorAll<HTMLElement>(selector));
const icons = (card: PhilipsAirpurifierCard, selector: string) =>
  Array.from(root(card).querySelectorAll(`${selector} ha-icon`)).map(
    (el) => (el as HTMLElement & { icon?: string }).icon,
  );

/** The entity IDs of the more-info dialogs the card asked for. */
function moreInfo(card: PhilipsAirpurifierCard): string[] {
  const opened: string[] = [];
  card.addEventListener("hass-more-info", (event) => {
    opened.push((event as CustomEvent<{ entityId: string }>).detail.entityId);
  });
  return opened;
}

/** A click as a mouse gives it (detail 1) or as the keyboard does (detail 0). */
const click = (el: Element, detail = 1) => {
  el.dispatchEvent(new MouseEvent("click", { detail, bubbles: true, composed: true }));
};
const pointer = (el: Element, type: string, clientX: number, clientY = 0) => {
  el.dispatchEvent(new PointerEvent(type, { clientX, clientY, bubbles: true, composed: true }));
};

afterEach(() => {
  document.body.replaceChildren();
  delete window.customIcons;
  vi.useRealTimers();
});

describe("registration and config", () => {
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
    }).toThrow("entity");
  });

  it("renders nothing without config or hass", async () => {
    const card = new PhilipsAirpurifierCard();
    document.body.append(card);
    await card.updateComplete;
    expect(card.shadowRoot?.querySelector("ha-card")).toBeNull();
  });

  it("has a size for masonry and sections views", () => {
    const card = new PhilipsAirpurifierCard();
    expect(card.getCardSize()).toBe(8);
    expect(card.getGridOptions()).toEqual({ columns: 12, rows: 6, min_columns: 3, min_rows: 3 });
  });
});

describe("rendering", () => {
  it("shows the ring, the primary reading, the rows and the maintenance icons", async () => {
    window.customIcons = { pap: {} };
    const card = await mount(makeHass());
    expect(one(card, ".box").dataset.tone).toBe("fair");
    expect(one(card, ".ring-button").getAttribute("aria-label")).toBe(
      "Bedroom, on, air quality Fair",
    );
    expect(one(card, ".primary .value").textContent).toBe("18");
    expect(one(card, ".primary").getAttribute("aria-label")).toBe("Bedroom PM2.5: 18");
    expect(one(card, ".primary").classList.contains("wide")).toBe(false);
    expect(icons(card, ".primary")).toEqual(["pap:pm25b"]);
    expect(all(card, ".rows .value").map((el) => el.textContent)).toEqual(["4", "24 °C", "46 %"]);
    expect(all(card, ".maintenance button").map((el) => el.dataset.state)).toEqual([
      "alert",
      "alert",
      "alert",
      "alert",
      "alert",
    ]);
    expect(one(card, ".maintenance button").getAttribute("aria-label")).toBe(
      "Bedroom Pre-filter: 0 h, due now",
    );
  });

  it("centres a value that is not an index", async () => {
    const card = await mount(makeHass(), { entity: DEVICES.cx5120 });
    expect(one(card, ".box").dataset.tone).toBe("heating");
    expect(one(card, ".primary").classList.contains("wide")).toBe(true);
    expect(one(card, ".ring-button").getAttribute("aria-label")).toBe("Workshop, heat");
    const labels = all(card, ".rows button").map((el) => el.getAttribute("aria-label"));
    expect(labels).toContain("Target temperature: 37 °C");
  });

  it("names a reading taken from an attribute by what it means", async () => {
    const card = await mount(makeHass({}, ["sensor.guestroom_humidity"]), {
      entity: DEVICES.hu1509,
    });
    const labels = [one(card, ".primary"), ...all(card, ".rows button")].map((el) =>
      el.getAttribute("aria-label"),
    );
    expect(labels.some((label) => label?.startsWith("Humidity: "))).toBe(true);
  });

  it("keeps the air quality ring and the values when off", async () => {
    const card = await mount(makeHass({ [DEVICES.ac2729]: "off" }));
    expect(one(card, ".box").dataset.tone).toBe("fair");
    expect(one(card, ".ring-button").getAttribute("aria-label")).toBe(
      "Bedroom, off, air quality Fair",
    );
    expect(one(card, ".primary .value").textContent).toBe("18");
  });

  it("dims the ring of a heater that is off", async () => {
    const card = await mount(makeHass({ [DEVICES.cx5120]: "off" }), {
      entity: DEVICES.cx5120,
    });
    expect(one(card, ".box").dataset.tone).toBe("off");
    expect(one(card, ".ring-button").getAttribute("aria-label")).toBe("Workshop, off");
  });

  it("shows the word when the device is unavailable", async () => {
    const card = await mount(makeHass({ [DEVICES.ac2729]: "unavailable" }));
    expect(one(card, ".box").dataset.tone).toBe("unavailable");
    expect(one(card, ".word").textContent).toBe("unavailable");
  });

  it("warns about an entity that does not exist", async () => {
    const card = await mount(makeHass(), { entity: "fan.gone" });
    expect(one(card, "ha-alert").textContent).toBe("Entity not found: fan.gone");
    const hass = { ...makeHass(), localize: (key: string) => `[${key}]` };
    const theirs = await mount(hass, { entity: "fan.gone" });
    expect(one(theirs, "ha-alert").textContent).toBe(
      "[ui.panel.lovelace.warning.entity_not_found]",
    );
  });

  it("shows an empty ring while no entity is chosen", async () => {
    const card = await mount(makeHass(), { entity: "" });
    expect(root(card).querySelector(".ring")).not.toBeNull();
    expect(root(card).querySelector(".ring-button")).toBeNull();
  });

  it("shows extra rows with their own icon, the entity's icon, or disabled", async () => {
    const card = await mount(makeHass(), {
      readings: [
        { entity: "sensor.bedroom_rssi", icon: "mdi:wifi" },
        { entity: "switch.bedroom_child_lock" },
        { entity: "sensor.gone" },
      ],
    });
    const rows = all(card, ".rows button");
    expect(rows).toHaveLength(6);
    expect(icons(card, ".rows button:nth-child(4)")).toEqual(["mdi:wifi"]);
    expect(rows[4]?.querySelector("ha-state-icon")).not.toBeNull();
    expect(rows[5]?.hasAttribute("disabled")).toBe(true);
    expect(rows[5]?.classList.contains("exists")).toBe(false);
  });

  it("shows the name below the ring when asked", async () => {
    const card = await mount(makeHass(), { show_name: true });
    expect(one(card, ".name").textContent.trim()).toBe("Bedroom");
    const without = await mount(makeHass());
    expect(root(without).querySelector(".name")).toBeNull();
  });

  it("follows a light theme", async () => {
    const card = await mount({ ...makeHass(), themes: { darkMode: false } });
    expect(card.hasAttribute("light")).toBe(true);
    card.hass = { ...makeHass(), themes: { darkMode: true } };
    await card.updateComplete;
    expect(card.hasAttribute("light")).toBe(false);
  });
});

describe("icons", () => {
  it("falls back while the integration's icons are missing, and looks again once", async () => {
    vi.useFakeTimers();
    const card = await mount(makeHass());
    expect(icons(card, ".primary")).toEqual(["mdi:blur"]);
    window.customIcons = { pap: {} };
    vi.advanceTimersByTime(2000);
    await card.updateComplete;
    expect(icons(card, ".primary")).toEqual(["pap:pm25b"]);
  });

  it("stops looking when removed", async () => {
    vi.useFakeTimers();
    const card = await mount(makeHass());
    const update = vi.spyOn(card, "requestUpdate");
    card.remove();
    vi.advanceTimersByTime(2000);
    expect(update).not.toHaveBeenCalled();
  });
});

describe("more-info", () => {
  it("opens the tapped sensor, or the device for the ring and the name", async () => {
    const card = await mount(makeHass(), { show_name: true });
    const opened = moreInfo(card);
    click(one(card, ".ring-button"));
    click(one(card, ".primary"));
    click(one(card, ".rows button"));
    click(one(card, ".maintenance button"));
    click(one(card, ".name"));
    expect(opened).toEqual([
      DEVICES.ac2729,
      "sensor.bedroom_pm2_5",
      "sensor.bedroom_indoor_allergen_index",
      "sensor.bedroom_pre_filter",
      DEVICES.ac2729,
    ]);
  });

  it("does not open when the finger moved to scroll", async () => {
    const card = await mount(makeHass());
    const opened = moreInfo(card);
    const primary = one(card, ".primary");
    pointer(primary, "pointerdown", 100);
    pointer(primary, "pointermove", 130);
    click(primary);
    expect(opened).toEqual([]);
    pointer(primary, "pointerdown", 100);
    pointer(primary, "pointermove", 105);
    click(primary);
    expect(opened).toEqual(["sensor.bedroom_pm2_5"]);
  });

  it("opens from the keyboard", async () => {
    const card = await mount(makeHass());
    const opened = moreInfo(card);
    const primary = one(card, ".primary");
    pointer(primary, "pointerdown", 100);
    pointer(primary, "pointermove", 130);
    click(primary, 0);
    expect(opened).toEqual(["sensor.bedroom_pm2_5"]);
  });
});

describe("updates", () => {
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
    expect(one(card, ".primary .value").textContent).toBe("80");
    expect(one(card, ".box").dataset.tone).toBe("very_poor");
    card.hass = { ...card.hass, entities: { ...card.hass.entities } };
    await card.updateComplete;
    expect(render).toHaveBeenCalledTimes(2);
    card.hass = { ...card.hass, language: "de" };
    await card.updateComplete;
    expect(render).toHaveBeenCalledTimes(3);
    card.hass = { ...card.hass, themes: { darkMode: false } };
    await card.updateComplete;
    expect(render).toHaveBeenCalledTimes(4);
    card.layout = "panel";
    await card.updateComplete;
    expect(render).toHaveBeenCalledTimes(5);
    expect(card.getAttribute("layout")).toBe("panel");
  });

  it("renders again when Home Assistant's formatters are replaced", async () => {
    // Before its translations have loaded, Home Assistant formats some states
    // as empty text, and later replaces the format functions without a state
    // change (found on the live demo page).
    const early: HomeAssistant = { ...makeHass(), formatEntityState: () => "" };
    const card = await mount(early);
    expect(all(card, ".rows .value").map((el) => el.textContent)).toEqual(["4", "", ""]);
    const later = makeHass();
    card.hass = {
      ...early,
      formatEntityState: (stateObj, state) => later.formatEntityState(stateObj, state),
    };
    await card.updateComplete;
    expect(all(card, ".rows .value").map((el) => el.textContent)).toEqual(["4", "24 °C", "46 %"]);
    const attribute = vi.fn(() => "37 °C");
    const workshop = await mount(makeHass(), { entity: DEVICES.cx5120 });
    workshop.hass = { ...workshop.hass, formatEntityAttributeValue: attribute } as HomeAssistant;
    await workshop.updateComplete;
    expect(attribute).toHaveBeenCalled();
  });
});

describe("editor and card picker", () => {
  it("opens its own editor once Home Assistant's form is there", async () => {
    customElements.define("ha-form", class extends HTMLElement {});
    const editor = await PhilipsAirpurifierCard.getConfigElement();
    expect(editor.tagName.toLowerCase()).toBe("philips-airpurifier-card-editor");
  });

  it("starts the picker with a purifier of the integration", () => {
    const stub = PhilipsAirpurifierCard.getStubConfig(makeHass(), [DEVICES.ac0850]);
    expect(stub).toEqual({ entity: DEVICES.ac0850 });
  });

  it("is in the picker with a preview, its documentation and suggestions", () => {
    const entry = window.customCards?.find((card) => card.type === CARD_TYPE);
    expect(entry).toMatchObject({
      name: "Philips Air Purifier Card",
      preview: true,
      documentationURL: "https://github.com/kongo09/philips-airpurifier-card",
    });
    expect(entry?.description).toContain("philips_airpurifier_coap");
    expect(entry?.getEntitySuggestion?.(makeHass(), DEVICES.ac2729)).toEqual({
      config: { type: `custom:${CARD_TYPE}`, entity: DEVICES.ac2729 },
    });
  });
});

describe("diagnostics", () => {
  const clipboard = (writeText: (text: string) => Promise<void>) => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  };

  it("shows what the card found and copies it", async () => {
    vi.useFakeTimers();
    const writeText = vi.fn(() => Promise.resolve());
    clipboard(writeText);
    const card = await mount(makeHass(), { debug: true });
    expect(one(card, ".debug pre").textContent).toContain("entity: fan.bedroom = on");
    const button = one(card, ".debug button");
    expect(button.textContent.trim()).toBe("Copy");
    button.click();
    await vi.waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(expect.stringContaining("philips-airpurifier-card"));
    });
    await card.updateComplete;
    expect(one(card, ".debug button").textContent.trim()).toBe("Copied");
    vi.advanceTimersByTime(2000);
    await card.updateComplete;
    expect(one(card, ".debug button").textContent.trim()).toBe("Copy");
  });

  it("keeps the text to select by hand when there is no clipboard", async () => {
    const writeText = vi.fn(() => Promise.reject(new Error("not allowed")));
    clipboard(writeText);
    const card = await mount(makeHass(), { debug: true });
    one(card, ".debug button").click();
    await vi.waitFor(() => {
      expect(writeText).toHaveBeenCalled();
    });
    await card.updateComplete;
    expect(one(card, ".debug button").textContent.trim()).toBe("Copy");
  });

  it("is not there without the option", async () => {
    const card = await mount(makeHass());
    expect(root(card).querySelector(".debug")).toBeNull();
  });
});
