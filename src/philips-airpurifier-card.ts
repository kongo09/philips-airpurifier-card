import { LitElement, html, nothing, svg } from "lit";
import type { PropertyValues, TemplateResult } from "lit";
import { debugText } from "./debug";
import { entitySuggestion, stubConfig } from "./editor";
import { EDITOR_TAG, loadForm } from "./editor-element";
import { localize, pageLanguage } from "./localize";
import type { StringKey } from "./localize";
import { buildView, watchedEntities } from "./model";
import type { CardView, MaintenanceView, ReadingView } from "./model";
import { cardStyles } from "./styles";
import { TapGuard } from "./tap";
import type { GridOptions, HomeAssistant, PhilipsAirpurifierCardConfig } from "./types";

export const CARD_TYPE = "philips-airpurifier-card";
const DOCUMENTATION = "https://github.com/kongo09/philips-airpurifier-card";

/** Waits this long for the integration's icon set before showing fallbacks again. */
const ICON_RETRY_MS = 2000;

/** True when the integration's `pap:` icon set is registered in the frontend. */
export const hasPapIcons = (): boolean => Boolean(window.customIcons?.pap);

export class PhilipsAirpurifierCard extends LitElement {
  static override properties = {
    hass: { attribute: false },
    layout: { reflect: true },
    _config: { state: true },
    _copied: { state: true },
  };

  static override styles = cardStyles;

  hass?: HomeAssistant;
  /** Set by Home Assistant: "grid" in sections views, "panel" in panel views. */
  layout?: string;
  protected _config?: PhilipsAirpurifierCardConfig;
  private _watched: string[] = [];
  private readonly _tap = new TapGuard();
  private _iconRetry?: ReturnType<typeof setTimeout>;
  private _copied = false;

  /** The visual editor. */
  static async getConfigElement(): Promise<HTMLElement> {
    await loadForm();
    return document.createElement(EDITOR_TAG);
  }

  /** The config a new card starts with in the card picker. */
  static getStubConfig(
    hass: HomeAssistant,
    entities?: string[],
    entitiesFallback?: string[],
  ): Omit<PhilipsAirpurifierCardConfig, "type"> {
    return stubConfig(hass, entities, entitiesFallback);
  }

  setConfig(config: PhilipsAirpurifierCardConfig): void {
    if (typeof config.entity !== "string") {
      throw new Error(localize("error.entity", pageLanguage(), { option: "entity" }));
    }
    this._config = config;
  }

  getCardSize(): number {
    return 8;
  }

  getGridOptions(): GridOptions {
    return { columns: 12, rows: 6, min_columns: 3, min_rows: 3 };
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this._iconRetry);
    this._iconRetry = undefined;
  }

  /** Renders again only when one of the card's own entities or the registries change. */
  protected override shouldUpdate(changed: PropertyValues): boolean {
    if (changed.has("_config") || changed.has("layout") || changed.has("_copied")) return true;
    const old = changed.get("hass") as HomeAssistant | undefined;
    const hass = this.hass;
    if (!old || !hass) return true;
    if (old.entities !== hass.entities || old.devices !== hass.devices) return true;
    if (old.localize !== hass.localize || old.language !== hass.language) return true;
    // Replaced when translations, the locale or the entity registry change,
    // possibly without any state change (seen on the live demo).
    if (
      old.formatEntityState !== hass.formatEntityState ||
      old.formatEntityAttributeValue !== hass.formatEntityAttributeValue
    ) {
      return true;
    }
    if (old.themes?.darkMode !== hass.themes?.darkMode) return true;
    return this._watched.some((id) => old.states[id] !== hass.states[id]);
  }

  protected override updated(): void {
    this.toggleAttribute("light", this.hass?.themes?.darkMode === false);
  }

  private _t(key: StringKey, values?: Record<string, string>): string {
    return localize(key, this.hass?.language, values);
  }

  /** The icon to show: a `pap:` icon only when the integration's icon set is there. */
  private _icon(icon: string | undefined, fallback: string | undefined): string | undefined {
    if (!icon?.startsWith("pap:") || hasPapIcons()) return icon;
    // The integration registers its icons from its own script, which may load
    // after the card: look again once.
    this._iconRetry ??= setTimeout(() => {
      this.requestUpdate();
    }, ICON_RETRY_MS);
    return fallback;
  }

  private _open(entityId: string, event: MouseEvent): void {
    if (!this._tap.allows(event)) return;
    this.dispatchEvent(
      new CustomEvent("hass-more-info", {
        detail: { entityId },
        bubbles: true,
        composed: true,
      }),
    );
  }

  protected override render(): TemplateResult | typeof nothing {
    if (!this._config || !this.hass) return nothing;
    const view = buildView(this.hass, this._config);
    this._watched = watchedEntities(view, this._config);
    if (view.status === "missing") {
      const own = this._t("error.not_found", { entity: view.entity });
      const theirs = this.hass.localize?.("ui.panel.lovelace.warning.entity_not_found", {
        entity: view.entity,
      });
      return html`<ha-card><ha-alert alert-type="warning">${theirs || own}</ha-alert></ha-card>`;
    }
    return html`<ha-card>
      <div
        class="area"
        @pointerdown=${(e: PointerEvent) => {
          this._tap.down(e);
        }}
        @pointermove=${(e: PointerEvent) => {
          this._tap.move(e);
        }}
      >
        <div class="box" data-tone=${view.tone}>
          ${svg`<svg class="ring" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="42.71"></circle>
          </svg>`}
          ${this._renderRingButton(view)} ${this._renderMaintenance(view.maintenance)}
          ${view.primary ? this._renderPrimary(view.primary) : nothing}
          ${this._renderRows(view.secondary)}
          ${view.status === "unavailable" ? this._renderWord(view) : nothing}
        </div>
      </div>
      ${
        this._config.show_name
          ? html`<button
              class="name"
              title=${view.name}
              @click=${(e: MouseEvent) => {
                this._open(view.entity, e);
              }}
            >
              ${view.name}
            </button>`
          : nothing
      }
      ${this._config.debug ? this._renderDebug(view) : nothing}
    </ha-card>`;
  }

  private async _copyDebug(text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      this._copied = true;
      setTimeout(() => {
        this._copied = false;
      }, 2000);
    } catch {
      // No clipboard (plain http): the text can still be selected by hand.
    }
  }

  /** The `debug` option: what the card found, to copy into a bug report. */
  private _renderDebug(view: CardView): TemplateResult | typeof nothing {
    if (!this.hass || !this._config) return nothing;
    const text = debugText(__VERSION__, this.hass, this._config, view, hasPapIcons());
    return html`<div class="debug">
      <button
        type="button"
        @click=${() => {
          void this._copyDebug(text);
        }}
      >
        ${this._t(this._copied ? "debug.copied" : "debug.copy")}
      </button>
      <pre>${text}</pre>
    </div>`;
  }

  private _stateText(view: CardView): string {
    const main = this.hass?.states[view.entity];
    return main && this.hass ? this.hass.formatEntityState(main) : "";
  }

  private _renderRingButton(view: CardView): TemplateResult | typeof nothing {
    if (view.status === "empty") return nothing;
    const parts = [this._t("ring.label", { name: view.name, state: this._stateText(view) })];
    if (view.level && view.status === "on") {
      parts.push(
        this._t("ring.air_quality", { level: this._t(`level.${String(view.level)}` as StringKey) }),
      );
    }
    return html`<button
      class="ring-button"
      aria-label=${parts.join(", ")}
      @click=${(e: MouseEvent) => {
        this._open(view.entity, e);
      }}
    ></button>`;
  }

  private _renderWord(view: CardView): TemplateResult {
    return html`<div class="word">${this._stateText(view)}</div>`;
  }

  private _renderMaintenance(items: MaintenanceView[]): TemplateResult | typeof nothing {
    if (items.length === 0) return nothing;
    return html`<div class="maintenance" style="--cells: ${items.length}">
      ${items.map((item) => {
        const stateObj = this.hass?.states[item.entity];
        const label = this._t("maintenance.label", {
          name: stateObj?.attributes.friendly_name ?? item.entity,
          value: item.value,
          state: this._t(`maintenance.${item.state}`),
        });
        return html`<button
          data-state=${item.state}
          title=${label}
          aria-label=${label}
          @click=${(e: MouseEvent) => {
            this._open(item.entity, e);
          }}
        >
          <ha-icon .icon=${this._icon(item.icon, item.fallbackIcon)}></ha-icon>
        </button>`;
      })}
    </div>`;
  }

  /** The accessible name of a reading: the entity's name, or what an attribute means. */
  private _readingLabel(reading: ReadingView): string {
    const stateObj = this.hass?.states[reading.entity];
    const name =
      reading.key === "target_temperature" ||
      reading.key === "target_humidity" ||
      reading.key === "speed" ||
      ((reading.key === "temperature" || reading.key === "humidity") &&
        stateObj?.entity_id.split(".")[0] !== "sensor")
        ? this._t(`reading.${reading.key}`)
        : (stateObj?.attributes.friendly_name ?? reading.entity);
    return `${name}: ${reading.value}`;
  }

  private _renderIcon(reading: ReadingView): TemplateResult {
    const icon = this._icon(reading.icon, reading.fallbackIcon);
    if (icon) return html`<ha-icon .icon=${icon}></ha-icon>`;
    return html`<ha-state-icon
      .hass=${this.hass}
      .stateObj=${this.hass?.states[reading.entity]}
    ></ha-state-icon>`;
  }

  private _renderPrimary(reading: ReadingView): TemplateResult {
    // Index values are short and sit right of the icon, as on the device;
    // longer values (a temperature) are centred and get smaller.
    const chars = Array.from(reading.value).length;
    const isIndex = reading.key === "iai" || reading.key === "pm25" || reading.key === "gas";
    return html`<button
      class="primary ${isIndex ? "" : "wide"}"
      style="--chars: ${Math.max(chars, 3)}"
      aria-label=${this._readingLabel(reading)}
      ?disabled=${!reading.exists}
      @click=${(e: MouseEvent) => {
        this._open(reading.entity, e);
      }}
    >
      ${this._renderIcon(reading)}
      <span class="value">${reading.value}</span>
    </button>`;
  }

  private _renderRows(rows: ReadingView[]): TemplateResult | typeof nothing {
    if (rows.length === 0) return nothing;
    return html`<div class="rows" style="--rows: ${Math.max(rows.length, 3)}">
      ${rows.map(
        (reading) =>
          html`<button
            class=${reading.exists ? "exists" : ""}
            aria-label=${this._readingLabel(reading)}
            ?disabled=${!reading.exists}
            @click=${(e: MouseEvent) => {
              this._open(reading.entity, e);
            }}
          >
            ${this._renderIcon(reading)}
            <span class="value">${reading.value}</span>
          </button>`,
      )}
    </div>`;
  }
}

if (!customElements.get(CARD_TYPE)) {
  customElements.define(CARD_TYPE, PhilipsAirpurifierCard);
  window.customCards ??= [];
  window.customCards.push({
    type: CARD_TYPE,
    name: localize("card.name", pageLanguage()),
    // Read when the card picker opens, in the language of that moment.
    get description() {
      return localize("card.description", pageLanguage());
    },
    preview: true,
    documentationURL: DOCUMENTATION,
    getEntitySuggestion: (hass, entityId) =>
      entitySuggestion(hass, entityId, `custom:${CARD_TYPE}`),
  });
  console.info(`%c PHILIPS-AIRPURIFIER-CARD %c ${__VERSION__} `, "font-weight:bold", "");
}
