# Changelog

What changed in each release, newest first. The same text is on the
[releases page](https://github.com/kongo09/philips-airpurifier-card/releases), where Home
Assistant shows it when it offers an update.

## Unreleased

- Changed: the ring's colours for fair and poor air are closer to the light on the device.
  Fair is now a strong blue-violet (`#b000ff`) instead of a pale blue (`#6666ff`), and poor
  a red-purple (`#ff0080`) instead of magenta (`#ff00ff`). If you set
  `--pap-ring-fair` or `--pap-ring-poor` in your theme, nothing changes for you.

## 0.1.2

- Changed: a purifier that is switched off keeps the colour of the air quality on its
  ring, with the glow, because it keeps measuring. Until now the ring turned grey. A
  heater, humidifier or fan without an air quality sensor still turns grey when off.

## 0.1.1

- Changed: a filter or water icon that is due now no longer carries a small red dot while
  it blinks; the dot stayed visible when the icon faded. Where the system is set to reduce
  motion, the icon does not blink and carries the dot instead.

## 0.1.0

The first release.

- A ring in the colour of the air quality, by the rule of the light on the device: the
  worst of PM2.5, allergen index and gas, with the PM2.5 limits of the standard, Chinese or
  Indian models, or your own.
- Inside the ring: an icon for each filter and for the water, green, orange or blinking
  red; the index the device shows as a large number; the other readings below it.
- Every device of the philips-airpurifier-coap integration: purifiers, purifiers with a
  humidifier, humidifiers, heaters and fans. Heaters and humidifiers show the colour of
  what they do.
- A tap on a reading or an icon opens the details of that sensor; a tap on the ring opens
  the details of the device.
- A visual editor for every option, suggestions when you add a card for a device, English
  and German, and diagnostics to copy into a bug report.
