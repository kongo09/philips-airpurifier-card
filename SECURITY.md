# Security

This card runs in your browser as part of your Home Assistant dashboard. It only shows
what Home Assistant knows about your air purifiers and opens Home Assistant's own details
dialogs; it does not switch the devices or change their settings. A fault that lets it do
so, or that exposes data beyond the dashboard, is a security problem and is treated as one.

## Supported versions

The latest release gets fixes.

## Reporting a problem

Please do not open a public issue. Report it privately on GitHub: open the
[Security tab](https://github.com/kongo09/philips-airpurifier-card/security) of this
repository and select **Report a vulnerability**. You get an answer within a week.

Please include the version of the card (shown in the browser's console and in the card's
diagnostics), your Home Assistant version, and the steps that show the problem.

## What the card does and does not do

- It talks only to your own Home Assistant, through the connection the dashboard already
  has. It sends nothing anywhere else.
- Its icons come from the philips-airpurifier-coap integration, which your Home Assistant
  serves. The card loads nothing from other servers.
- It stores nothing in the browser.
- The diagnostics text contains entity names, states and the device model, no passwords,
  tokens or addresses.
