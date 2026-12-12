"""Validated room geometry and wall openings."""

from __future__ import annotations

from dataclasses import dataclass
from math import isfinite
from typing import Any, Mapping


def _positive_number(value: Any, label: str) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not isfinite(value) or value <= 0:
        raise ValueError(f"{label} must be a positive number.")
    return float(value)


@dataclass(frozen=True)
class Opening:
    wall: str
    position: float
    width: float

    @classmethod
    def from_dict(cls, value: Mapping[str, Any] | None, room: "Room", label: str) -> "Opening | None":
        if value is None:
            return None
        if not isinstance(value, Mapping):
            raise ValueError(f"{label} must be an object.")
        wall = str(value.get("wall", "")).lower()
        if wall not in {"north", "south", "east", "west"}:
            raise ValueError(f"{label} wall must be north, south, east, or west.")
        position = value.get("position")
        width = _positive_number(value.get("width"), f"{label} width")
        wall_length = room.length if wall in {"north", "south"} else room.width
        if isinstance(position, bool) or not isinstance(position, (int, float)) or not isfinite(position) or position < 0:
            raise ValueError(f"{label} position must be a non-negative number.")
        position = float(position)
        if position + width > wall_length:
            raise ValueError(f"{label} must fit within its wall.")
        return cls(wall, position, width)


@dataclass(frozen=True)
class Room:
    """Rectangular room in metres; x spans length and y spans width."""

    length: float
    width: float
    door: Opening | None = None
    window: Opening | None = None

    @classmethod
    def from_dict(cls, value: Mapping[str, Any]) -> "Room":
        if not isinstance(value, Mapping):
            raise ValueError("room must be an object.")
        length = _positive_number(value.get("length"), "Room length")
        width = _positive_number(value.get("width"), "Room width")
        if length < 2 or width < 2:
            raise ValueError("Room length and width must each be a positive number of at least 2 meters.")
        room = cls(length=length, width=width)
        return cls(length, width,
                   Opening.from_dict(value.get("door"), room, "Door"),
                   Opening.from_dict(value.get("window"), room, "Window"))
