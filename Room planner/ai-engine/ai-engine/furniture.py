"""Furniture dimensions and placement state."""

from __future__ import annotations

from dataclasses import dataclass, replace
from math import isfinite
from typing import Any, Mapping


def _positive_number(value: Any, label: str) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not isfinite(value) or value <= 0:
        raise ValueError(f"{label} must be a positive number.")
    return float(value)


@dataclass(frozen=True)
class Furniture:
    id: str
    name: str
    width: float
    depth: float
    x: float = 0.0
    y: float = 0.0
    rotated: bool = False

    @property
    def placed_width(self) -> float:
        return self.depth if self.rotated else self.width

    @property
    def placed_depth(self) -> float:
        return self.width if self.rotated else self.depth

    def placed(self, x: float, y: float, rotated: bool | None = None) -> "Furniture":
        return replace(self, x=float(x), y=float(y),
                       rotated=self.rotated if rotated is None else bool(rotated))

    @classmethod
    def from_dict(cls, value: Mapping[str, Any], index: int = 0) -> "Furniture":
        if not isinstance(value, Mapping):
            raise ValueError(f"Furniture item {index + 1} must be an object.")
        name = str(value.get("name") or f"Furniture {index + 1}").strip()
        if not name:
            raise ValueError(f"Furniture item {index + 1} name cannot be empty.")
        item_id = str(value.get("id") or f"furniture-{index + 1}").strip()
        if not item_id:
            raise ValueError(f"{name} id cannot be empty.")
        width = _positive_number(value.get("width"), f"{name} width")
        depth = _positive_number(value.get("depth"), f"{name} depth")
        x, y = value.get("x", 0), value.get("y", 0)
        for coordinate, label in ((x, "x"), (y, "y")):
            if isinstance(coordinate, bool) or not isinstance(coordinate, (int, float)) or not isfinite(coordinate):
                raise ValueError(f"{name} {label} must be a number.")
        rotated = value.get("rotated", False)
        if not isinstance(rotated, bool):
            raise ValueError(f"{name} rotated must be true or false.")
        return cls(item_id, name, width, depth, float(x), float(y), rotated)
