"""Logitech devices over HID++ 2.0, through a Lightspeed/Unifying receiver.

:mod:`~.logitech.hidpp`
    the protocol: report framing, feature lookup, the receiver's HID paths
:mod:`~.logitech.g502`
    the G502 LIGHTSPEED: battery, DPI, report rate, LEDs, onboard profiles

Requests are long reports ``11 <slot> <featIdx> <fn<<4|swId> <params...>``
(20 bytes), sent to the receiver's vendor collection (usage page 0xFF00);
feature indexes are looked up through ROOT. In host mode G HUB may overwrite
DPI and LED changes -- quit it, or switch to onboard mode, if they don't stick.

Adding a device
---------------

Subclass :class:`~.hidpp.HidppDevice` and :class:`~src.core.device.Device`,
set the identity attributes and ``MATCH`` (a substring of the name the
device reports), implement ``battery()``, and add the class to
:data:`MODELS`.
"""

from functools import partial

from src.core.device import FoundDevice

from .g502 import G502
from .hidpp import HidppDevice, HidppError, receiver_pids

VENDOR = "logitech"

#: Every model this package can drive, matched by the name it reports.
MODELS = (G502,)

#: Receiver slots worth asking. Unifying receivers pair up to six devices;
#: a Lightspeed receiver uses the first.
SLOTS = range(1, 7)
#: Device index of a device wired straight to the computer, not behind a receiver.
DIRECT = 0xFF


def model_for(reported_name):
    """The class for a device reporting *reported_name*, or ``None``."""
    for model in MODELS:
        if model.MATCH.lower() in reported_name.lower():
            return model
    return None


def scan(timeout=0.5):
    """Every supported device answering on a plugged-in receiver.

    Pings each slot of each receiver and reads the name of whatever answers.
    A device that is off or asleep does not answer, so it is not listed:
    unlike Bluetooth, the receiver keeps no pairing list this reads.

    :param timeout: how long to wait on each slot.
    """
    found = []
    for pid in receiver_pids():
        # A device plugged in by cable is its own HID++ interface, addressed as
        # 0xFF -- and it answers on every index, so asking slots 1-6 too would
        # list it six times. A receiver answers 0xFF with a HID++ 1.0 error.
        direct = _probe(DIRECT, pid, timeout)
        if direct:
            model, reported = direct
            found.append(FoundDevice(
                f"{model.KEY}-{pid:04x}-usb", model, reported,
                f"USB {pid:04X}", True, partial(model, DIRECT, pid)))
            continue
        for slot in SLOTS:
            probed = _probe(slot, pid, timeout)
            if not probed:
                continue
            model, reported = probed
            found.append(FoundDevice(
                f"{model.KEY}-{pid:04x}-{slot}", model, reported,
                f"receiver {pid:04X} slot {slot}", True, partial(model, slot, pid)))
    return found


def _probe(index, pid, timeout):
    """``(model, reported_name)`` for a supported device answering at *index*, else ``None``."""
    try:
        with HidppDevice(index, pid) as dev:
            if not dev.ping(timeout):
                return None
            reported = dev.name()
    except HidppError:
        return None
    model = model_for(reported)
    return (model, reported) if model else None


__all__ = ["VENDOR", "MODELS", "G502", "HidppDevice", "HidppError",
           "model_for", "scan"]
