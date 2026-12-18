// Stand-ins for the Home Assistant elements the card uses, for the preview
// page only. They look roughly like Home Assistant's own; the card is tried in
// the real frontend in the test Home Assistant.
import * as mdi from "@mdi/js";
import { LitElement, css, html, nothing, svg } from "lit";
import type { PropertyValues } from "lit";
import type { HassEntity } from "../src/types";

interface IconData {
  path?: string;
  viewBox?: string;
}
interface IconSet {
  getIcon: (name: string) => Promise<IconData>;
}

const MDI = mdi as Record<string, string>;

/** "mdi:air-filter" → the path of mdiAirFilter. */
function mdiPath(name: string): string | undefined {
  const key = `mdi${name.replace(/(^|-)([a-z0-9])/g, (_m, _d, c: string) => c.toUpperCase())}`;
  return MDI[key];
}

class HaCard extends LitElement {
  static override styles = css`
    :host {
      display: block;
      background: var(--ha-card-background, var(--card-background-color));
      border: 1px solid var(--divider-color);
      border-radius: 12px;
      color: var(--primary-text-color);
    }
  `;
  override render() {
    return html`<slot></slot>`;
  }
}

class HaIcon extends LitElement {
  static override properties = { icon: {} };
  static override styles = css`
    :host {
      display: inline-flex;
      width: var(--mdc-icon-size, 24px);
      height: var(--mdc-icon-size, 24px);
    }
    svg {
      width: 100%;
      height: 100%;
      fill: currentColor;
    }
  `;
  icon?: string;
  private _data: IconData = {};

  protected override willUpdate(changed: PropertyValues): void {
    if (changed.has("icon")) void this._load(this.icon ?? "");
  }

  protected async _load(icon: string): Promise<void> {
    const [set = "", name = ""] = icon.split(":");
    const sets = window.customIcons as Record<string, IconSet | undefined> | undefined;
    const custom = sets?.[set];
    const data = set === "mdi" ? { path: mdiPath(name) } : custom ? await custom.getIcon(name) : {};
    if (icon === this.icon) {
      this._data = data;
      this.requestUpdate();
    }
  }

  override render() {
    if (!this._data.path) return nothing;
    return html`<svg viewBox=${this._data.viewBox ?? "0 0 24 24"}>
      ${svg`<path d=${this._data.path}></path>`}
    </svg>`;
  }
}

/** Home Assistant picks the icon from the entity; a generic one is enough here. */
class HaStateIcon extends HaIcon {
  static override properties = { ...HaIcon.properties, stateObj: { attribute: false } };
  stateObj?: HassEntity;
  protected override willUpdate(changed: PropertyValues): void {
    if (!changed.has("stateObj")) return;
    const icon = this.stateObj?.attributes.icon;
    this.icon = typeof icon === "string" ? icon : "mdi:eye";
    void this._load(this.icon);
  }
}

class HaAlert extends LitElement {
  static override styles = css`
    :host {
      display: block;
      margin: 8px;
      padding: 8px 12px;
      border-radius: 4px;
      background: rgba(255, 166, 0, 0.12);
      color: var(--primary-text-color);
    }
  `;
  override render() {
    return html`<slot></slot>`;
  }
}

export function defineStubs(): void {
  customElements.define("ha-card", HaCard);
  customElements.define("ha-icon", HaIcon);
  customElements.define("ha-state-icon", HaStateIcon);
  customElements.define("ha-alert", HaAlert);
}
