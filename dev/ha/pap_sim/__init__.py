"""pap_sim: changes the simulated Philips devices of the test Home Assistant.

Action pap_sim.set
    device:  file name of the device in /pap-sim, e.g. "ac2729"
    values:  status keys to set, e.g. {"pm25": 40, "iaql": 7}
    offline: true or false; reloads the device's config entry so the
             integration sees the change (unavailable when offline)

Action pap_sim.reset
    device:  as above; restores the status from dev/status in the repository

Test instance only.
"""

from __future__ import annotations

import json
import shutil
from pathlib import Path
from typing import Any

import voluptuous as vol
from homeassistant.core import HomeAssistant, ServiceCall
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.typing import ConfigType

DOMAIN = "pap_sim"
SIM_DIR = Path("/pap-sim")
SOURCE_DIR = Path("/pap-status")
INTEGRATION = "philips_airpurifier_coap"

CONFIG_SCHEMA = cv.empty_config_schema(DOMAIN)

SET_SCHEMA = vol.Schema(
    {
        vol.Required("device"): cv.string,
        vol.Optional("values", default={}): dict,
        vol.Optional("offline"): cv.boolean,
    }
)
RESET_SCHEMA = vol.Schema({vol.Required("device"): cv.string})


def _update(device: str, values: dict[str, Any], offline: bool | None) -> None:
    path = SIM_DIR / f"{device}.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    data.update(values)
    if offline is not None:
        data["_offline"] = offline
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    tmp.replace(path)


def _reset(device: str) -> None:
    shutil.copyfile(SOURCE_DIR / f"{device}.json", SIM_DIR / f"{device}.json")


async def _reload(hass: HomeAssistant, device: str) -> None:
    for entry in hass.config_entries.async_entries(INTEGRATION):
        if entry.options.get("host", entry.data.get("host")) == device:
            await hass.config_entries.async_reload(entry.entry_id)


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    async def handle_set(call: ServiceCall) -> None:
        device = call.data["device"]
        offline = call.data.get("offline")
        await hass.async_add_executor_job(_update, device, call.data["values"], offline)
        if offline is not None:
            await _reload(hass, device)

    async def handle_reset(call: ServiceCall) -> None:
        device = call.data["device"]
        await hass.async_add_executor_job(_reset, device)
        await _reload(hass, device)

    hass.services.async_register(DOMAIN, "set", handle_set, schema=SET_SCHEMA)
    hass.services.async_register(DOMAIN, "reset", handle_reset, schema=RESET_SCHEMA)
    return True
