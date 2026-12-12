"""Public entry point used by the planner API."""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from .furniture import Furniture
from .hill_climbing import hill_climb
from .room import Room
from .grouping import grouped_layout
from .rules import SearchStatus, find_valid_layout
from .scoring import score_layout
from .vastu import vastu_recommendations


def _opening_dict(opening):
    if opening is None:
        return None
    return {"wall": opening.wall, "position": opening.position, "width": opening.width}


def recommend_layout(payload: Mapping[str, Any]) -> dict[str, Any]:
    """Validate input, find a CSP-valid layout, then improve and score it."""
    if not isinstance(payload, Mapping):
        raise ValueError("Request body must be a JSON object.")
    room = Room.from_dict(payload.get("room"))
    raw_furniture = payload.get("furniture")
    if not isinstance(raw_furniture, list):
        raise ValueError("furniture must be a list.")
    if not raw_furniture:
        raise ValueError("furniture must contain at least one item.")
    furniture = [Furniture.from_dict(item, index) for index, item in enumerate(raw_furniture)]
    if len({item.id for item in furniture}) != len(furniture):
        raise ValueError("Furniture IDs must be unique.")
    preferences = payload.get("preferences", {})
    if not isinstance(preferences, Mapping):
        raise ValueError("preferences must be an object.")

    result_room = {"length": room.length, "width": room.width}
    if room.door:
        result_room["door"] = _opening_dict(room.door)
    if room.window:
        result_room["window"] = _opening_dict(room.window)

    search = find_valid_layout(room, furniture)
    if search.status is not SearchStatus.SOLUTION_FOUND:
        if search.status is SearchStatus.SEARCH_LIMIT_REACHED:
            message = "Search limit reached before a valid furniture arrangement was found."
        else:
            message = "No valid furniture arrangement exists for this room and its clearances."
        return {"success": False,
                "message": message,
                "room": result_room, "furniture": [], "score": 0, "vastu": [],
                "search_status": search.status.value}
    layout = hill_climb(room, search.layout, preferences)
    if preferences.get("group_furniture"):
        layout = grouped_layout(room, furniture, layout, preferences)
    output_items = [{"id": item.id, "name": item.name,
                     "width": item.placed_width, "depth": item.placed_depth,
                     "x": item.x, "y": item.y, "rotated": item.rotated}
                    for item in layout]
    return {"success": True,
            "message": "A valid room arrangement is ready.",
            "room": result_room, "furniture": output_items,
            "score": score_layout(room, layout, preferences),
            "vastu": vastu_recommendations(room, layout),
            "search_status": search.status.value}
