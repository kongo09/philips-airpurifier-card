import { LitElement, css, html, nothing } from "lit";
import type { PropertyValues, TemplateResult } from "lit";
import { buildView, watchedEntities } from "./model";
import type { CardView } from "./model";
import type { GridOptions, HomeAssistant, PhilipsAirpurifierCardConfig } from "./types";

export const CARD_TYPE = "philips-airpurifier-card";

/**
 * Placeholder of phase 2: prints the view the model builds, so that it can be
 * checked in the test Home Assistant. Replaced by the ring in phase 3.
 */
export class PhilipsAirpurifierCard extends LitElement {
  static override properties = {
    hass: { attribute: false },
    _config: { state: true },
  };

  hass?: HomeAssistant;
  protected _config?: PhilipsAirpurifierCardConfig;
  private _watched: string[] = [];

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

  /** Renders again only when one of the card's own entities or the registries change. */
  protected override shouldUpdate(changed: PropertyValues): boolean {
    if (changed.has("_config")) return true;
    const old = changed.get("hass") as HomeAssistant | undefined;
    const hass = this.hass;
    if (!old || !hass) return true;
    if (old.entities !== hass.entities || old.devices !== hass.devices) return true;
    if (old.localize !== hass.localize || old.language !== hass.language) return true;
    return this._watched.some((id) => old.states[id] !== hass.states[id]);
  }

  protected override render(): TemplateResult | typeof nothing {
    if (!this._config || !this.hass) return nothing;
    const view = buildView(this.hass, this._config);
    this._watched = watchedEntities(view, this._config);
    return html`<ha-card><pre class="placeholder">${describe(view)}</pre></ha-card>`;
  }

  static override styles = css`
    .placeholder {
      padding: 16px;
      margin: 0;
      white-space: pre-wrap;
      font-size: 12px;
    }
  `;
}

function describe(view: CardView): string {
  return [
    `${view.name} | ${view.status} | ${view.kind} | ${view.tone}`,
    `primary: ${view.primary ? `${view.primary.key} ${view.primary.value}` : "-"}`,
    `rows: ${view.secondary.map((r) => `${r.key} ${r.value}`).join(", ")}`,
    `maintenance: ${view.maintenance.map((m) => `${m.role} ${m.state}`).join(", ")}`,
  ].join("\n");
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
