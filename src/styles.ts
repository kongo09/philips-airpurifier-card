import { css } from "lit";

// Geometry measured from the two reference screenshots (spec 2.3, PLAN.md
// phase 3). All sizes inside the ring are in `cqw` of the square box, so the
// content scales with the ring. The ring's outer diameter is 88.8 % of the box.
//
// Colours come from variables a theme or card-mod can set, each with a
// fallback (spec 6):
//   --pap-ring-good, --pap-ring-fair, --pap-ring-poor, --pap-ring-very-poor
//   --pap-ring-neutral, --pap-ring-heating, --pap-ring-humidifying, --pap-ring-off
//   --pap-ring-glow        size of the glow
//   --pap-ok-color, --pap-warning-color, --pap-alert-color   maintenance icons
//
// The four air quality colours follow the device's light: the hues measured
// from photos of an AC2729 (good 213°, fair 250°, poor 276°, very poor 343°;
// an AC2889 lights good at 220°), at full saturation and light enough for a
// contrast of 3:1 on a dark card. Models differ; an AC2889 lights fair
// pinker. One palette for all models (spec 3.2).
export const cardStyles = css`
  :host {
    display: block;
    --_good: var(--pap-ring-good, #0055ff);
    --_fair: var(--pap-ring-fair, #8f4dff);
    --_poor: var(--pap-ring-poor, #cc33ff);
    --_very-poor: var(--pap-ring-very-poor, #ff0048);
    --_neutral: var(--pap-ring-neutral, var(--primary-color, #03a9f4));
    --_heating: var(--pap-ring-heating, #ff6f22);
    --_humidifying: var(--pap-ring-humidifying, #26c6da);
    --_off: var(--pap-ring-off, var(--disabled-text-color, #6f6f6f));
    --_glow: var(--pap-ring-glow, 2.4cqw);
    --_ok: var(--pap-ok-color, #006400);
    --_warning: var(--pap-warning-color, #ff8c00);
    --_alert: var(--pap-alert-color, #8b0000);
  }
  /* In a light theme the glow would blur the ring; keep it faint. */
  :host([light]) {
    --_glow: var(--pap-ring-glow, 0.8cqw);
  }
  :host([layout="grid"]),
  :host([layout="panel"]) {
    height: 100%;
  }

  ha-card {
    height: 100%;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    user-select: none;
    -webkit-user-select: none;
    -webkit-tap-highlight-color: transparent;
  }

  /* The square box is as large as the card allows. The area is square and as
     wide as the card. Where the view gives the card a height (sections,
     panel), the area shrinks or grows to it; where it does not (masonry, or
     a section card whose height is "auto"), it stays square. A flex basis of
     0 would collapse it to nothing there. */
  .area {
    width: 100%;
    aspect-ratio: 1;
    container-type: size;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  :host([layout="grid"]) .area,
  :host([layout="panel"]) .area {
    flex: 1 1 auto;
    min-height: 0;
  }
  .box {
    position: relative;
    /* Fallback for browsers without container queries. */
    width: 300px;
    height: 300px;
    width: 100cqmin;
    height: 100cqmin;
    container-type: inline-size;
    font-size: 4cqw;
    color: var(--primary-text-color);
  }

  .ring {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    fill: none;
    stroke: var(--_tone);
    stroke-width: 3.37;
    filter: drop-shadow(0 0 var(--_glow) var(--_tone));
    pointer-events: none;
  }
  .box[data-tone="good"] {
    --_tone: var(--_good);
  }
  .box[data-tone="fair"] {
    --_tone: var(--_fair);
  }
  .box[data-tone="poor"] {
    --_tone: var(--_poor);
  }
  .box[data-tone="very_poor"] {
    --_tone: var(--_very-poor);
  }
  .box[data-tone="neutral"] {
    --_tone: var(--_neutral);
  }
  .box[data-tone="heating"] {
    --_tone: var(--_heating);
  }
  .box[data-tone="humidifying"] {
    --_tone: var(--_humidifying);
  }
  .box[data-tone="off"],
  .box[data-tone="unavailable"] {
    --_tone: var(--_off);
  }
  .box[data-tone="off"] .ring,
  .box[data-tone="unavailable"] .ring {
    filter: none;
  }
  .box[data-tone="unavailable"] .ring {
    opacity: 0.35;
  }

  /* Buttons without a button's look. */
  button {
    all: unset;
    box-sizing: border-box;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  button:focus-visible {
    outline: 2px solid var(--primary-color, currentColor);
    outline-offset: 2px;
    border-radius: 6px;
  }

  /* The ring's button: the ring and everything inside it that is not a sensor. */
  .ring-button {
    position: absolute;
    inset: 5.6%;
    border-radius: 50%;
  }
  .ring-button:focus-visible {
    border-radius: 50%;
    outline-offset: -1cqw;
  }

  ha-icon,
  ha-state-icon {
    display: flex;
    align-items: center;
    justify-content: center;
  }

  /* Maintenance row: centred 20.5cqw above the middle, icons 6.7cqw, 13.7cqw apart. */
  .maintenance {
    position: absolute;
    left: 50%;
    top: 29.5cqw;
    transform: translate(-50%, -50%);
    display: flex;
  }
  .maintenance button {
    position: relative;
    width: min(13.7cqw, calc(70cqw / var(--cells, 1)));
    height: 9cqw;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--_ok);
    --mdc-icon-size: 6.7cqw;
  }
  .maintenance button[data-state="warning"] {
    color: var(--_warning);
  }
  .maintenance button[data-state="alert"] {
    color: var(--_alert);
  }
  .maintenance button[data-state="alert"] ha-icon {
    animation: blink 3s ease infinite;
  }
  .maintenance button[data-state="unknown"] {
    color: var(--disabled-text-color, #6f6f6f);
  }
  @keyframes blink {
    0%,
    100% {
      opacity: 1;
    }
    50% {
      opacity: 0.15;
    }
  }
  /* Not by colour alone: an alert blinks, or, where motion is reduced and it
     does not, it carries a mark instead. */
  @media (prefers-reduced-motion: reduce) {
    .maintenance button[data-state="alert"] ha-icon {
      animation: none;
    }
    .maintenance button[data-state="alert"]::after {
      content: "";
      position: absolute;
      top: 0.6cqw;
      right: calc(50% - 4.4cqw);
      width: 1.6cqw;
      height: 1.6cqw;
      border-radius: 50%;
      background: var(--_alert);
    }
  }

  /* Primary reading: icon and value 15.1cqw apart, centred together on the
     ring (spec 2.3), 2.2cqw above the middle. With a two-digit value this is
     where the old cards had it; fewer or more digits stay centred. */
  .primary {
    position: absolute;
    left: 50%;
    top: 47.8cqw;
    transform: translate(-50%, -50%);
    display: flex;
    align-items: center;
    gap: 15.1cqw;
    --mdc-icon-size: 10.7cqw;
  }
  .primary .value {
    font-size: min(15.5cqw, calc(55cqw / var(--chars, 1)));
    line-height: 1;
    font-weight: 400;
    white-space: nowrap;
  }
  .primary.wide {
    gap: 3cqw;
  }

  /* Reading rows: from 12.1cqw below the middle, 8.25cqw apart, fewer apart
     when there are many. Icon and value centred 6.95cqw either side of the
     middle: left + 6.2cqw / 2 and left + 6.2cqw + 21.6cqw / 2. */
  .rows {
    position: absolute;
    left: 39.95cqw;
    --_row: min(8.25cqw, calc(26cqw / var(--rows, 1)));
    top: calc(62.1cqw - var(--_row) / 2);
    display: flex;
    flex-direction: column;
  }
  .rows button {
    height: var(--_row);
    display: grid;
    grid-template-columns: 6.2cqw 21.6cqw;
    align-items: center;
    --mdc-icon-size: min(6.2cqw, calc(var(--_row) * 0.75));
  }
  .rows .value {
    text-align: center;
    white-space: nowrap;
    /* Readable in a small card too, but never taller than a row: in the
       smallest cells many rows would overlap. */
    font-size: min(max(9px, 3.9cqw), calc(var(--_row) * 1.15));
  }
  .rows button:not(.exists) {
    cursor: default;
  }
  /* A very small ring (a 3 × 3 cell) has room for two readable rows only; the
     others are a tap away in the main entity's dialog. */
  @container (max-width: 150px) {
    .rows {
      --_row: min(8.25cqw, calc(26cqw / min(var(--rows, 1), 2)));
    }
    .rows button:nth-child(n + 3) {
      display: none;
    }
  }

  /* At most half of a card with a fixed height, so the ring stays visible. */
  .debug {
    flex: 0 1 auto;
    max-height: 50%;
    overflow: auto;
    padding: 8px 16px 16px;
    font-size: 12px;
    color: var(--secondary-text-color);
  }
  .debug button {
    font: inherit;
    padding: 4px 12px;
    border-radius: 4px;
    border: 1px solid var(--divider-color, currentColor);
    color: var(--primary-text-color);
  }
  .debug pre {
    white-space: pre-wrap;
    word-break: break-all;
    user-select: text;
    margin: 8px 0 0;
  }

  .word {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 6cqw;
    color: var(--secondary-text-color);
    pointer-events: none;
  }

  .name {
    display: block;
    /* Only the ring gives way when the card is short. */
    flex: none;
    padding: 0 16px 12px;
    text-align: center;
    font-size: 16px;
    color: var(--primary-text-color);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  ha-alert {
    display: block;
    padding: 8px;
  }
`;
