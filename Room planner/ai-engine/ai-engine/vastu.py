"""Basic, advisory Vastu suggestions derived from furniture type and position."""

from __future__ import annotations

from typing import Iterable

try:
    from .furniture import Furniture
    from .room import Room
except ImportError:  # Support unittest discovery directly from this directory.
    from furniture import Furniture
    from room import Room


def vastu_recommendations(room: Room, furniture: Iterable[Furniture]) -> list[dict[str, object]]:
    """Return non-binding direction suggestions; no religious claims or hard constraints."""
    recommendations: list[dict[str, object]] = []
    for item in furniture:
        name = item.name.lower()
        center_x = item.x + item.placed_width / 2
        center_y = item.y + item.placed_depth / 2
        region = "northeast" if center_x >= room.length / 2 and center_y < room.width / 2 else (
            "southwest" if center_x < room.length / 2 and center_y >= room.width / 2 else "other")
        advice: list[str] = []
        if "bed" in name:
            advice.append("Vastu suggestion: place the bed in the south or west zone; avoid the northeast zone.")
        elif any(word in name for word in ("desk", "study", "work")):
            advice.append("Vastu suggestion: use the north or east zone for a desk and face east or north when possible.")
        elif any(word in name for word in ("sofa", "couch", "seat")):
            advice.append("Vastu suggestion: place heavier seating toward the south or west side.")
        if not advice:
            continue
        if "bed" in name and region == "northeast":
            advice.append("This bed is currently in the northeast zone; consider moving it south or west.")
        if any(word in name for word in ("desk", "study", "work")) and center_x < room.length * .25:
            advice.append("Consider moving this desk toward the north or east zone.")
        recommendations.append({"id": item.id, "name": item.name, "recommendations": advice})
    return recommendations
