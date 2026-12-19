"""Hard geometry checks for candidate furniture layouts."""

from __future__ import annotations

from typing import Iterable

try:
    from .furniture import Furniture
    from .room import Opening, Room
except ImportError:  # Support unittest discovery directly from this directory.
    from furniture import Furniture
    from room import Opening, Room

EPSILON = 1e-9


def validate_layout(room: Room, furniture: Iterable[Furniture],
                    door_clearance: float = 0.75, window_clearance: float = 0.45) -> list[str]:
    """Return human-readable hard-constraint violations (empty means valid)."""
    if door_clearance < 0 or window_clearance < 0:
        raise ValueError("Opening clearances cannot be negative.")
    items = list(furniture)
    violations: list[str] = []
    for item in items:
        width, depth = item.placed_width, item.placed_depth
        if item.x < -EPSILON or item.y < -EPSILON or item.x + width > room.length + EPSILON or item.y + depth > room.width + EPSILON:
            violations.append(f"{item.name} is outside the room boundaries.")
        for opening, clearance, label in ((room.door, door_clearance, "door"),
                                           (room.window, window_clearance, "window")):
            if opening and _intersects_opening(item, room, opening, clearance):
                violations.append(f"{item.name} blocks the {label} clearance.")
    for index, first in enumerate(items):
        for second in items[index + 1:]:
            if (first.x < second.x + second.placed_width - EPSILON
                    and first.x + first.placed_width > second.x + EPSILON
                    and first.y < second.y + second.placed_depth - EPSILON
                    and first.y + first.placed_depth > second.y + EPSILON):
                violations.append(f"{first.name} overlaps {second.name}.")
    return violations


def _intersects_opening(item: Furniture, room: Room, opening: Opening, clearance: float) -> bool:
    width, depth = item.placed_width, item.placed_depth
    if opening.wall in {"north", "south"}:
        along_start, along_end = item.x, item.x + width
        band_start = 0.0 if opening.wall == "north" else room.width - clearance
        band_end = clearance if opening.wall == "north" else room.width
        opening_start, opening_end = opening.position - clearance, opening.position + opening.width + clearance
        depth_intersects = item.y < band_end - EPSILON and item.y + depth > band_start + EPSILON
    else:
        along_start, along_end = item.y, item.y + depth
        band_start = 0.0 if opening.wall == "west" else room.length - clearance
        band_end = clearance if opening.wall == "west" else room.length
        opening_start, opening_end = opening.position - clearance, opening.position + opening.width + clearance
        depth_intersects = item.x < band_end - EPSILON and item.x + width > band_start + EPSILON
    return depth_intersects and along_start < opening_end - EPSILON and along_end > opening_start + EPSILON


def is_valid_layout(room: Room, furniture: Iterable[Furniture],
                    door_clearance: float = 0.75, window_clearance: float = 0.45) -> bool:
    return not validate_layout(room, furniture, door_clearance, window_clearance)
