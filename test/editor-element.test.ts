import { afterEach, describe, expect, it, vi } from "vitest";
import { OTHER_ENTITY } from "../src/editor";
import type { FormSchema } from "../src/editor";
import { EDITOR_TAG, PhilipsAirpurifierCardEditor, loadForm } from "../src/editor-element";
import type { HomeAssistant, PhilipsAirpurifierCardConfig } from "../src/types";
import { DEVICES, makeHass } from "./fixtures";

const TYPE = "custom:philips-airpurifier-card";

type Form = HTMLElement & {
  data: Record<string, unknown>;
  schema: readonly FormSchema[];
  computeLabel: (s: FormSchema) => string | undefined;
  computeHelper: (s: FormSchema) => string | undefined;
};

async function mount(
  options: Partial<PhilipsAirpurifierCardConfig> = {},
  hass: HomeAssistant = makeHass(),
) {
  const editor = new PhilipsAirpurifierCardEditor();
  editor.setConfig({ type: TYPE, entity: DEVICES.ac2729, ...options });
  editor.hass = hass;
  document.body.append(editor);
  await editor.updateComplete;
  return editor;
}

const formOf = (editor: PhilipsAirpurifierCardEditor): Form => {
  const form = editor.shadowRoot?.querySelector<Form>("ha-form");
  if (!form) throw new Error("no form");
  return form;
};

/** The configs the editor reported, as Home Assistant receives them. */
function changes(editor: PhilipsAirpurifierCardEditor): PhilipsAirpurifierCardConfig[] {
  const seen: PhilipsAirpurifierCardConfig[] = [];
  editor.addEventListener("config-changed", (event) => {
    seen.push((event as CustomEvent<{ config: PhilipsAirpurifierCardConfig }>).detail.config);
  });
  return seen;
}

const valueChanged = (form: Form, value: Record<string, unknown>) => {
  form.dispatchEvent(new CustomEvent("value-changed", { detail: { value }, bubbles: true }));
};

afterEach(() => {
  document.body.replaceChildren();
});

describe("editor element", () => {
  it("is registered once", () => {
    expect(customElements.get(EDITOR_TAG)).toBe(PhilipsAirpurifierCardEditor);
  });

  it("renders nothing without hass or config", async () => {
    const editor = new PhilipsAirpurifierCardEditor();
    document.body.append(editor);
    await editor.updateComplete;
    expect(editor.shadowRoot?.querySelector("ha-form")).toBeNull();
  });

  it("refuses a config the form would damage", () => {
    const editor = new PhilipsAirpurifierCardEditor();
    expect(() => {
      editor.setConfig({ type: TYPE, entity: "fan.x", hide: "wick" } as never);
    }).toThrow("hide");
  });

  it("shows the form for the chosen device with the config's values", async () => {
    const form = formOf(await mount({ hide: ["pm25"] }));
    expect(form.data).toMatchObject({
      entity: DEVICES.ac2729,
      rows: ["iai", "temperature", "humidity"],
    });
    expect(form.schema.map((s) => s.name)).toContain("air_quality");
  });

  it("reports the config of a change, without defaults", async () => {
    const editor = await mount();
    const seen = changes(editor);
    const form = formOf(editor);
    valueChanged(form, { ...form.data, show_name: true, rows: ["iai"] });
    expect(seen).toEqual([
      {
        type: TYPE,
        entity: DEVICES.ac2729,
        show_name: true,
        hide: ["pm25", "temperature", "humidity"],
      },
    ]);
  });

  it("keeps the form while its shape stays, and builds it anew when it changes", async () => {
    const editor = await mount();
    const first = formOf(editor).schema;
    editor.setConfig({ type: TYPE, entity: DEVICES.ac2729, show_name: true });
    await editor.updateComplete;
    expect(formOf(editor).schema).toBe(first);
    editor.setConfig({ type: TYPE, entity: DEVICES.ac2729, primary: OTHER_ENTITY });
    await editor.updateComplete;
    expect(formOf(editor).schema).not.toBe(first);
    editor.setConfig({ type: TYPE, entity: DEVICES.cx5120 });
    await editor.updateComplete;
    expect(formOf(editor).schema.map((s) => s.name)).not.toContain("air_quality");
  });

  it("takes Home Assistant's words for entity and name", async () => {
    const hass = { ...makeHass(), localize: (key: string) => `[${key}]` };
    const form = formOf(await mount({}, hass));
    expect(form.computeLabel({ name: "entity" })).toBe(
      "[ui.panel.lovelace.editor.card.generic.entity]",
    );
    expect(form.computeLabel({ name: "debug" })).toBe("Diagnostics");
    expect(form.computeHelper({ name: "debug" })).toContain("bug report");
  });

  it("ignores a change before it has a config", () => {
    const editor = new PhilipsAirpurifierCardEditor();
    const seen = changes(editor);
    const event = new CustomEvent("value-changed", { detail: { value: {} } });
    (editor as unknown as { _changed: (e: CustomEvent) => void })._changed(event);
    expect(seen).toEqual([]);
  });
});

describe("loading Home Assistant's form", () => {
  afterEach(() => {
    delete window.loadCardHelpers;
  });

  it("loads the button card's editor, which brings the form", async () => {
    const getConfigElement = vi.fn(() => {
      customElements.define("ha-form", class extends HTMLElement {});
    });
    window.loadCardHelpers = () =>
      Promise.resolve({
        createCardElement: () => {
          customElements.define(
            "hui-button-card",
            class extends HTMLElement {
              static getConfigElement = getConfigElement;
            },
          );
        },
      });
    await loadForm();
    expect(getConfigElement).toHaveBeenCalledOnce();
    expect(customElements.get("ha-form")).toBeDefined();
    await loadForm();
    expect(getConfigElement).toHaveBeenCalledOnce();
  });
});
