"""Bounded hill-climbing optimization over valid nearby layouts."""

from __future__ import annotations

from typing import Iterable, Mapping

try:
    from .constraints import is_valid_layout
    from .furniture import Furniture
    from .room import Room
    from .scoring import score_layout
except ImportError:  # Support unittest discovery directly from this directory.
    from constraints import is_valid_layout
    from furniture import Furniture
    from room import Room
    from scoring import score_layout


def _neighbors(room: Room, layout: list[Furniture], index: int, step: float) -> Iterable[list[Furniture]]:
    item = layout[index]
    if item.width != item.depth:
        rotated = list(layout)
        rotated[index] = item.placed(item.x, item.y, not item.rotated)
        if is_valid_layout(room, rotated):
            yield rotated
    for j in range(index+1, len(layout)):
        other = layout[j]
        swapped = list(layout)
        swapped[index] = item.placed(other.x, other.y, item.rotated)
        swapped[j] = other.placed(item.x, item.y, other.rotated)
        if is_valid_layout(room, swapped):
            yield swapped
    for x, y in ((item.x + step, item.y), (item.x - step, item.y),
                 (item.x, item.y + step), (item.x, item.y - step)):
        candidate = list(layout)
        candidate[index] = item.placed(x, y, item.rotated)
        if is_valid_layout(room, candidate):
            yield candidate
def hill_climb(room: Room, initial_layout: Iterable[Furniture],
               preferences: Mapping[str, object] | None = None,
               step: float = 0.25, max_iterations: int = 100) -> list[Furniture]:
    """Improve a valid layout by repeatedly accepting the best local score increase."""
    if step <= 0 or max_iterations < 0:
        raise ValueError("step must be positive and max_iterations cannot be negative.")
    current = list(initial_layout)
    if not is_valid_layout(room, current):
        raise ValueError("Hill climbing requires a valid initial layout.")
    current_score = score_layout(room, current, preferences)
    for _ in range(max_iterations):
        best_layout, best_score = current, current_score
        for index in range(len(current)):
            for candidate in _neighbors(room, current, index, step):
                candidate_score = score_layout(room, candidate, preferences)
                if candidate_score > best_score + 1e-9:
                    best_layout, best_score = candidate, candidate_score
        if best_layout is current:
            break
        current, current_score = best_layout, best_score
    return current
