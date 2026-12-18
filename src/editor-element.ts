// The visual editor's element. It shows the form of editor.ts with Home
// Assistant's own form element and builds it anew when the chosen device
// changes. A form handed over through getConfigForm is fixed when the editor
// opens and could not offer only what the chosen device has.
import { LitElement, html, nothing } from "lit";
import type { TemplateResult } from "lit";
import { assertConfig, configForm, configFromForm, formData, formDevice } from "./editor";
import type { ConfigForm, FormData, FormDevice, FormSchema } from "./editor";
import type { HomeAssistant, PhilipsAirpurifierCardConfig } from "./types";

export const EDITOR_TAG = "philips-airpurifier-card-editor";

type WithEditor = CustomElementConstructor & { getConfigElement?: () => unknown };

/**
 * Home Assistant loads its form element with its own editors, not with the
 * dashboard. The button card's editor is one of them, and the button card is
 * always there. Should this fail, the form appears as soon as anything else
 * has loaded the element.
 */
export async function loadForm(): Promise<void> {
  if (customElements.get("ha-form")) return;
  try {
    if (!customElements.get("hui-button-card")) {
      const helpers = await window.loadCardHelpers?.();
      helpers?.createCardElement({ type: "button" });
    }
    const button: WithEditor | undefined = customElements.get("hui-button-card");
    await button?.getConfigElement?.();
  } catch {
    // Nothing to do about it here.
  }
}

export class PhilipsAirpurifierCardEditor extends LitElement {
  static override properties = {
    hass: { attribute: false },
    _config: { state: true },
  };

  hass?: HomeAssistant;
  protected _config?: PhilipsAirpurifierCardConfig;
  private _form?: { key: string; device: FormDevice; form: ConfigForm };

  /** Throws for a config the form would damage: Home Assistant then shows YAML. */
  setConfig(config: PhilipsAirpurifierCardConfig): void {
    assertConfig(config as unknown as Record<string, unknown>);
    this._config = config;
  }

  /** The form for this device; the same object until something it shows changes. */
  private _formFor(
    hass: HomeAssistant,
    config: PhilipsAirpurifierCardConfig,
  ): { device: FormDevice; form: ConfigForm } {
    const device = formDevice(hass, config);
    // What the form's shape depends on besides the device: the custom scale
    // and the large reading's entity picker come and go with their choice.
    const chosen = { scale: config.pm25_scale, primary: formData(config, device).primary };
    const key = JSON.stringify([hass.language, device, chosen]);
    if (this._form?.key !== key) {
      this._form = { key, device, form: configForm(hass.language ?? "en", device, chosen) };
    }
    return this._form;
  }

  private readonly _changed = (event: CustomEvent<{ value: FormData }>): void => {
    event.stopPropagation();
    if (!this._config || !this._form) return;
    const config = configFromForm(event.detail.value, this._form.device, this._config);
    this.dispatchEvent(
      new CustomEvent("config-changed", {
        detail: { config },
        bubbles: true,
        composed: true,
      }),
    );
  };

  /** The card's word for a field, or Home Assistant's: entity and name. */
  private readonly _label = (schema: FormSchema): string | undefined =>
    this._form?.form.computeLabel(schema) ??
    this.hass?.localize?.(`ui.panel.lovelace.editor.card.generic.${schema.name}`);

  private readonly _helper = (schema: FormSchema): string | undefined =>
    this._form?.form.computeHelper(schema);

  protected override render(): TemplateResult | typeof nothing {
    if (!this.hass || !this._config) return nothing;
    const { device, form } = this._formFor(this.hass, this._config);
    return html`<ha-form
      .hass=${this.hass}
      .data=${formData(this._config, device)}
      .schema=${form.schema}
      .computeLabel=${this._label}
      .computeHelper=${this._helper}
      @value-changed=${this._changed}
    ></ha-form>`;
  }
}

if (!customElements.get(EDITOR_TAG)) {
  customElements.define(EDITOR_TAG, PhilipsAirpurifierCardEditor);
}

declare global {
  interface HTMLElementTagNameMap {
    "philips-airpurifier-card-editor": PhilipsAirpurifierCardEditor;
  }
}
