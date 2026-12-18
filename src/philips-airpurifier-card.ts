import { LitElement, css, html, nothing } from "lit";
import type { PropertyValues, TemplateResult } from "lit";
import type { GridOptions, HomeAssistant, PhilipsAirpurifierCardConfig } from "./types";

export const CARD_TYPE = "philips-airpurifier-card";

/**
 * Placeholder of phase 1: shows the main entity's name and state, so that the
 * build can be loaded in the test Home Assistant. Replaced in phase 3.
 */
export class PhilipsAirpurifierCard extends LitElement {
  static override properties = {
    hass: { attribute: false },
    _config: { state: true },
  };

  hass?: HomeAssistant;
  protected _config?: PhilipsAirpurifierCardConfig;

  setConfig(config: PhilipsAirpurifierCardConfig): void {
    if (typeof config.entity !== "string") {
      throw new Error("entity is required");
    }
    this._config = config;
  }

  getCardSize(): number {
    return 6;
  }

  getGridOptions(): GridOptions {
    return { columns: 6, rows: 6, min_columns: 3, min_rows: 3 };
  }

  protected override shouldUpdate(changed: PropertyValues): boolean {
    if (changed.has("_config")) return true;
    const old = changed.get("hass") as HomeAssistant | undefined;
    const entity = this._config?.entity;
    if (!old || !entity) return true;
    return old.states[entity] !== this.hass?.states[entity];
  }

  protected override render(): TemplateResult | typeof nothing {
    if (!this._config) return nothing;
    const stateObj = this.hass?.states[this._config.entity];
    return html`<ha-card>
      <div class="placeholder">
        <div>${this._config.name ?? stateObj?.attributes.friendly_name ?? this._config.entity}</div>
        <div>${stateObj ? stateObj.state : "–"}</div>
      </div>
    </ha-card>`;
  }

  static override styles = css`
    .placeholder {
      padding: 16px;
    }
  `;
}

if (!customElements.get(CARD_TYPE)) {
  customElements.define(CARD_TYPE, PhilipsAirpurifierCard);
  window.customCards ??= [];
  window.customCards.push({
    type: CARD_TYPE,
    name: "Philips Air Purifier Card",
    description: "Unofficial card for Philips air purifiers.",
  });
  console.info(`%c PHILIPS-AIRPURIFIER-CARD %c ${__VERSION__} `, "font-weight:bold", "");
}
