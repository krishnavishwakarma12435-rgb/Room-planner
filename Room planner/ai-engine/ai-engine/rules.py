"""CSP domains, forward checking, dynamic MRV, and bounded backtracking."""

from __future__ import annotations

from dataclasses import dataclass
from enum import Enum
from math import isfinite
from typing import Iterable, Mapping

try:
    from .constraints import is_valid_layout
    from .furniture import Furniture
    from .room import Room
except ImportError:  # Support unittest discovery directly from this directory.
    from constraints import is_valid_layout
    from furniture import Furniture
    from room import Room


class SearchStatus(str, Enum):
    SOLUTION_FOUND = "solution_found"
    PROVEN_NO_SOLUTION = "proven_no_solution"
    SEARCH_LIMIT_REACHED = "search_limit_reached"


@dataclass(frozen=True)
class SearchResult:
    status: SearchStatus
    layout: list[Furniture] | None
    nodes: int


def _axis_positions(limit: float, size: float, step: float) -> list[float]:
    if size > limit + 1e-9:
        return []
    count = int((limit - size) / step)
    values = {round(index * step, 6) for index in range(count + 1)}
    values.add(round(limit - size, 6))
    return sorted(values)


def _domain(room: Room, item: Furniture, step: float, allow_rotation: bool = True) -> list[Furniture]:
    candidates: list[Furniture] = []
    orientations = [(False, item.width, item.depth)]
    if allow_rotation and abs(item.width - item.depth) > 1e-9:
        orientations.append((True, item.depth, item.width))
    for rotated, width, depth in orientations:
        for x in _axis_positions(room.length, width, step):
            for y in _axis_positions(room.width, depth, step):
                placed = item.placed(x, y, rotated)
                if is_valid_layout(room, [placed]):
                    candidates.append(placed)
    candidates.sort(key=lambda candidate: (min(candidate.x, candidate.y, room.length - candidate.x - candidate.placed_width, room.width - candidate.y - candidate.placed_depth), candidate.rotated, candidate.y, candidate.x))
    return candidates


def forward_check(room: Room, domains: Mapping[int, list[Furniture]],
                  assigned: Iterable[Furniture]) -> dict[int, list[Furniture]] | None:
    """Filter every unassigned domain against all assigned placements.

    ``None`` means at least one unassigned variable has no remaining candidate.
    """
    placed = list(assigned)
    filtered: dict[int, list[Furniture]] = {}
    for index, candidates in domains.items():
        remaining = [candidate for candidate in candidates
                     if is_valid_layout(room, placed + [candidate])]
        if not remaining:
            return None
        filtered[index] = remaining
    return filtered


def select_mrv(domains: Mapping[int, list[Furniture]]) -> int:
    """Select the current smallest domain; break ties by larger item area."""
    if not domains:
        raise ValueError("Cannot select an item from empty domains.")
    return min(domains, key=lambda index: (
        len(domains[index]),
        -(domains[index][0].width * domains[index][0].depth) if domains[index] else 0,
        index))


def _search_domains(room: Room, items: list[Furniture], domains: dict[int, list[Furniture]],
                    max_nodes: int, require_rotation: bool = False) -> SearchResult:
    if any(not domain for domain in domains.values()):
        return SearchResult(SearchStatus.PROVEN_NO_SOLUTION, None, 0)
    assignments: dict[int, Furniture] = {}
    nodes = 0
    limit_reached = False

    def search(remaining_domains: dict[int, list[Furniture]]) -> bool:
        nonlocal nodes, limit_reached
        if not remaining_domains:
            return not require_rotation or any(item.rotated for item in assignments.values())
        index = select_mrv(remaining_domains)
        for candidate in remaining_domains[index]:
            if nodes >= max_nodes:
                limit_reached = True
                return False
            nodes += 1
            assignments[index] = candidate
            next_domains = {key: values for key, values in remaining_domains.items() if key != index}
            checked = forward_check(room, next_domains, assignments.values())
            if checked is not None and search(checked):
                return True
            del assignments[index]
            if limit_reached:
                return False
        return False

    if search(domains):
        layout = [assignments[index] for index in range(len(items))]
        return SearchResult(SearchStatus.SOLUTION_FOUND, layout, nodes)
    status = SearchStatus.SEARCH_LIMIT_REACHED if limit_reached else SearchStatus.PROVEN_NO_SOLUTION
    return SearchResult(status, None, nodes)


def find_valid_layout(room: Room, furniture: Iterable[Furniture], grid_step: float = 0.25,
                      max_nodes: int = 50000) -> SearchResult:
    """Prefer an all-unrotated solution, then search rotated candidates if needed."""
    items = list(furniture)
    if (not isfinite(grid_step) or grid_step <= 0 or isinstance(max_nodes, bool)
            or not isinstance(max_nodes, int) or max_nodes <= 0):
        raise ValueError("grid_step and max_nodes must be positive.")

    unrotated_domains = {
        index: _domain(room, item, grid_step, allow_rotation=False)
        for index, item in enumerate(items)
    }
    first = _search_domains(room, items, unrotated_domains, max_nodes)
    if first.status is not SearchStatus.PROVEN_NO_SOLUTION:
        return first

    remaining_nodes = max_nodes - first.nodes
    if remaining_nodes <= 0:
        return SearchResult(SearchStatus.SEARCH_LIMIT_REACHED, None, first.nodes)
    all_domains = {
        index: _domain(room, item, grid_step, allow_rotation=True)
        for index, item in enumerate(items)
    }
    rotated_search = _search_domains(room, items, all_domains, remaining_nodes,
                                     require_rotation=True)
    used = first.nodes + rotated_search.nodes
    # A negative result on a coarse lattice does not prove geometric impossibility.
    if (rotated_search.status is SearchStatus.PROVEN_NO_SOLUTION and grid_step > .1
            and sum(p.width*p.depth for p in items) <= room.length*room.width+1e-8
            and all(min(p.width,p.depth) <= min(room.length,room.width)+1e-8
                    and max(p.width,p.depth) <= max(room.length,room.width)+1e-8
                    for p in items)):
        estimate = len(items)*2*(room.length/.1+2)*(room.width/.1+2)
        if used >= max_nodes or estimate > 150000:
            return SearchResult(SearchStatus.SEARCH_LIMIT_REACHED, None, used)
        finer = find_valid_layout(room, items, grid_step=.1, max_nodes=max_nodes-used)
        return SearchResult(finer.status, finer.layout, used+finer.nodes)
    return SearchResult(rotated_search.status, rotated_search.layout, used)
