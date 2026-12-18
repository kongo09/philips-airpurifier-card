"""Stand-in for the aioairctrl library, for the test Home Assistant only.

The philips_airpurifier_coap integration talks to a device through
aioairctrl.CoAPClient. This module has the same name and offers the same
calls, but reads and writes a status file instead of talking CoAP:

    /pap-sim/<host>.json   the device's status, as the real device reports it

The host given in the integration's config flow is the file name without
".json", e.g. "ac2729". Two extra keys control the simulation and are never
passed to the integration:

    "_offline": true       create() fails, as with a device that is switched off
                           at the wall; the integration then marks its entities
                           unavailable when its entry is (re)loaded
    "_max_age": 60         the "max age" the device reports, in seconds

Writing the file (by the pap_sim integration, scripts/sim.mjs or an editor)
pushes the new status to the integration within half a second, as a real
device does with CoAP observe.
"""

from __future__ import annotations

import asyncio
import json
import os
from collections.abc import AsyncIterator
from pathlib import Path
from typing import Any

SIM_DIR = Path(os.environ.get("PAP_SIM_DIR", "/pap-sim"))
POLL_SECONDS = 0.5

__all__ = ["CoAPClient"]


def _path(host: str) -> Path:
    return SIM_DIR / f"{host}.json"


def _read(host: str) -> dict[str, Any]:
    return json.loads(_path(host).read_text(encoding="utf-8"))


def _write(host: str, data: dict[str, Any]) -> None:
    path = _path(host)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    tmp.replace(path)


def _mtime(host: str) -> float | None:
    try:
        return _path(host).stat().st_mtime
    except FileNotFoundError:
        return None


def _public(data: dict[str, Any]) -> dict[str, Any]:
    return {key: value for key, value in data.items() if not key.startswith("_")}


class CoAPClient:
    """Same calls as aioairctrl.CoAPClient, backed by a status file."""

    def __init__(self, host: str, port: int = 5683) -> None:
        self.host = host
        self.port = port

    @classmethod
    async def create(cls, *args: Any, **kwargs: Any) -> CoAPClient:
        client = cls(*args, **kwargs)
        await client._init()
        return client

    async def _init(self) -> None:
        try:
            data = await asyncio.to_thread(_read, self.host)
        except FileNotFoundError as err:
            raise ConnectionError(f"No simulated device {self.host!r}") from err
        if data.get("_offline"):
            raise ConnectionError(f"Simulated device {self.host!r} is offline")

    async def shutdown(self) -> None:
        return None

    async def get_status(self) -> tuple[dict[str, Any], int]:
        data = await asyncio.to_thread(_read, self.host)
        return _public(data), int(data.get("_max_age", 60))

    async def observe_status(self) -> AsyncIterator[dict[str, Any]]:
        last: float | None = None
        while True:
            now = await asyncio.to_thread(_mtime, self.host)
            if now is not None and now != last:
                last = now
                data = await asyncio.to_thread(_read, self.host)
                if not data.get("_offline"):
                    yield _public(data)
            await asyncio.sleep(POLL_SECONDS)

    async def set_control_value(self, key: str, value: Any, retry_count: int = 5, resync: bool = True) -> bool:
        return await self.set_control_values({key: value}, retry_count, resync)

    async def set_control_values(self, data: dict[str, Any], retry_count: int = 5, resync: bool = True) -> bool:
        def update() -> None:
            current = _read(self.host)
            current.update(data)
            _write(self.host, current)

        await asyncio.to_thread(update)
        return True
