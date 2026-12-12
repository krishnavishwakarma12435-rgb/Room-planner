"""Readable heuristic scoring for valid room arrangements (0–100)."""

from __future__ import annotations

from typing import Iterable, Mapping

try:
    from .furniture import Furniture
    from .room import Room
except ImportError:  # Support unittest discovery directly from this directory.
    from furniture import Furniture
    from room import Room


def score_layout(room: Room, furniture: Iterable[Furniture],
                 preferences: Mapping[str, object] | None = None) -> float:
    """Score wall use and an open central area; hard constraints are checked elsewhere."""
    items = list(furniture)
    if not items:
        return 0.0
    preferences = preferences or {}
    wall_affinities = []
    for item in items:
        wall_distance = min(item.x, item.y, room.length - item.x - item.placed_width,
                            room.width - item.y - item.placed_depth)
        max_distance = max(min(room.length, room.width) / 2, 1e-9)
        wall_affinities.append(max(0.0, 1.0 - wall_distance / max_distance))
    wall_affinity = sum(wall_affinities) / len(wall_affinities)

    center_left, center_right = room.length * .35, room.length * .65
    center_top, center_bottom = room.width * .35, room.width * .65
    center_area = max((center_right - center_left) * (center_bottom - center_top), 1e-9)
    occupied_center = 0.0
    for item in items:
        overlap_x = max(0.0, min(item.x + item.placed_width, center_right) - max(item.x, center_left))
        overlap_y = max(0.0, min(item.y + item.placed_depth, center_bottom) - max(item.y, center_top))
        occupied_center += overlap_x * overlap_y
    center_occupancy = min(1.0, occupied_center / center_area)

    wall_weight = 25.0 if preferences.get("prefer_walls", True) else 10.0
    center_weight = 20.0 if preferences.get("keep_center_open", True) else 5.0
    raw = 55.0 + wall_weight * wall_affinity - center_weight * center_occupancy
    return round(max(0.0, min(100.0, raw)), 2)
