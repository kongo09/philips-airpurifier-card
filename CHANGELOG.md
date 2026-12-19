# Changelog

What changed in each release, newest first. The same text is on the
[releases page](https://github.com/kongo09/philips-airpurifier-card/releases), where Home
Assistant shows it when it offers an update.

## Unreleased

- Fixed: in a sections view, a card whose height is set to "auto" in the layout editor
  disappeared. It now takes the height of a square ring, as in a masonry view.

## 0.1.6

- Changed: the ring's blue for good air is a fully saturated azure (`#0055ff`, before
  `#1a5cff`). The 0.1.5 blue had a little white mixed in and looked pale next to the
  device.

## 0.1.5

- Fixed: the large reading is centred on the ring. A one-digit value used to sit to the
  left of the middle, a three-digit one to the right. The rows below it are centred as
  well; they sat slightly to the left.
- Changed: the ring's blue for good air is now the lighter azure that both an AC2729 and
  an AC2889 show in clean air (`#1a5cff` instead of `#0000ff`). With it, all four colours
  come from photos of the devices.

## 0.1.4

- Changed: the ring's colours for fair, poor and very poor air now follow photos of the
  light on an AC2729 at each of these levels: a blue-violet (`#8f4dff`), a violet
  (`#cc33ff`) and a slightly pink red (`#ff0048`). The colours of 0.1.3 came from a single
  photo of another model and were too pink. Models light their ring a little differently;
  the variables `--pap-ring-fair`, `--pap-ring-poor` and `--pap-ring-very-poor` adjust
  the colours to yours.

## 0.1.3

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
