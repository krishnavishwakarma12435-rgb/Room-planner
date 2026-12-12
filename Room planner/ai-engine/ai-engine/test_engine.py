"""Focused unit tests for the standalone engine modules."""

import unittest
from unittest.mock import patch

from room import Room
from furniture import Furniture
from constraints import is_valid_layout, validate_layout
from rules import SearchStatus, find_valid_layout, forward_check, select_mrv
from scoring import score_layout
from hill_climbing import hill_climb
from vastu import vastu_recommendations
from ai_engine.main import recommend_layout
from ai_engine.rules import SearchResult as ApiSearchResult, SearchStatus as ApiSearchStatus


class RoomModelTests(unittest.TestCase):
    def test_parses_room_and_openings(self):
        room = Room.from_dict({"length": 5, "width": 4,
                               "door": {"wall": "south", "position": 1, "width": .9},
                               "window": {"wall": "north", "position": 0, "width": 1.2}})
        self.assertEqual((room.length, room.width), (5.0, 4.0))
        self.assertEqual(room.door.wall, "south")
        self.assertEqual(room.window.width, 1.2)

    def test_rejects_bad_dimensions_and_openings(self):
        for payload in ({"length": 0, "width": 4},
                        {"length": 4, "width": 4, "door": {"wall": "up", "position": 0, "width": 1}},
                        {"length": 4, "width": 4, "window": {"wall": "north", "position": 3.5, "width": 1}}):
            with self.subTest(payload=payload), self.assertRaises(ValueError):
                Room.from_dict(payload)


class FurnitureModelTests(unittest.TestCase):
    def test_dimensions_rotation_and_placement(self):
        item = Furniture.from_dict({"name": "Desk", "width": 1.2, "depth": .6})
        self.assertEqual(item.id, "furniture-1")
        rotated = item.placed(2, 1, True)
        self.assertEqual((rotated.x, rotated.y, rotated.placed_width, rotated.placed_depth),
                         (2, 1, .6, 1.2))
        self.assertFalse(item.rotated)

    def test_rejects_invalid_dimensions(self):
        for payload in ({"width": 0, "depth": 1}, {"width": 1, "depth": -1},
                        {"width": 1, "depth": 1, "rotated": "yes"}):
            with self.subTest(payload=payload), self.assertRaises(ValueError):
                Furniture.from_dict(payload)


class ConstraintTests(unittest.TestCase):
    def test_detects_bounds_overlap_and_opening_clearance(self):
        room = Room.from_dict({"length": 5, "width": 4,
                               "door": {"wall": "north", "position": 0, "width": 1},
                               "window": {"wall": "east", "position": 1, "width": 1}})
        outside = Furniture("outside", "Outside", 1, 1).placed(4.5, 0)
        blocked_door = Furniture("door", "Door side", 1, .5).placed(.2, .2)
        blocked_window = Furniture("window", "Window side", .5, .5).placed(4.2, 1.2)
        self.assertTrue(any("boundaries" in issue for issue in validate_layout(room, [outside])))
        self.assertTrue(any("door clearance" in issue for issue in validate_layout(room, [blocked_door])))
        self.assertTrue(any("window clearance" in issue for issue in validate_layout(room, [blocked_window])))

    def test_touching_edges_do_not_count_as_overlap(self):
        room = Room.from_dict({"length": 5, "width": 4})
        first = Furniture("a", "A", 1, 1).placed(0, 0)
        second = Furniture("b", "B", 1, 1).placed(1, 0)
        self.assertTrue(is_valid_layout(room, [first, second]))
        self.assertFalse(is_valid_layout(room, [first, second.placed(.9, 0)]))


class CspSearchTests(unittest.TestCase):
    def test_finds_valid_layout_and_preserves_item_order(self):
        room = Room.from_dict({"length": 4, "width": 3})
        furniture = [Furniture("bed", "Bed", 2, 1.5), Furniture("desk", "Desk", 1, .6)]
        result = find_valid_layout(room, furniture)
        self.assertEqual(result.status, SearchStatus.SOLUTION_FOUND)
        self.assertEqual([item.id for item in result.layout], ["bed", "desk"])
        self.assertTrue(is_valid_layout(room, result.layout))

    def test_returns_none_for_impossible_layout(self):
        room = Room.from_dict({"length": 2, "width": 2})
        furniture = [Furniture("a", "A", 1.5, 1.5), Furniture("b", "B", 1.5, 1.5)]
        result = find_valid_layout(room, furniture)
        self.assertEqual(result.status, SearchStatus.PROVEN_NO_SOLUTION)
        self.assertIsNone(result.layout)

    def test_finds_rotation_only_solution_and_validates_rotated_footprint(self):
        room = Room.from_dict({"length": 2, "width": 4})
        wardrobe = Furniture("wardrobe", "Wardrobe", 3, 1.5)
        result = find_valid_layout(room, [wardrobe])
        self.assertEqual(result.status, SearchStatus.SOLUTION_FOUND)
        placed = result.layout[0]
        self.assertTrue(placed.rotated)
        self.assertEqual((placed.placed_width, placed.placed_depth), (1.5, 3.0))
        self.assertTrue(is_valid_layout(room, result.layout))

    def test_rotated_item_does_not_overlap_other_furniture(self):
        room = Room.from_dict({"length": 2, "width": 4})
        furniture = [Furniture("wardrobe", "Wardrobe", 3, 1.5),
                     Furniture("lamp", "Lamp", .5, .5)]
        result = find_valid_layout(room, furniture)
        self.assertEqual(result.status, SearchStatus.SOLUTION_FOUND)
        self.assertTrue(result.layout[0].rotated)
        self.assertTrue(is_valid_layout(room, result.layout))

    def test_rotated_candidate_respects_opening_clearance(self):
        room = Room.from_dict({"length": 2, "width": 4,
                               "door": {"wall": "north", "position": 0, "width": 2}})
        result = find_valid_layout(room, [Furniture("wardrobe", "Wardrobe", 4, 1.5)])
        self.assertEqual(result.status, SearchStatus.PROVEN_NO_SOLUTION)

    def test_forward_check_removes_conflicts_and_detects_empty_domain(self):
        room = Room.from_dict({"length": 4, "width": 2})
        placed = Furniture("a", "A", 2, 2).placed(0, 0)
        blocked = Furniture("b", "B", 2, 2).placed(0, 0)
        clear = Furniture("b", "B", 2, 2).placed(2, 0)
        checked = forward_check(room, {1: [blocked, clear]}, [placed])
        self.assertEqual(checked, {1: [clear]})
        self.assertIsNone(forward_check(room, {1: [blocked]}, [placed]))

    def test_mrv_selects_again_after_forward_check_shrinks_domains(self):
        room = Room.from_dict({"length": 6, "width": 2})
        assigned = Furniture("a", "A", 1, 1).placed(0, 0)
        b = Furniture("b", "B", 1, 1)
        c = Furniture("c", "C", 1, 1)
        domains = {
            0: [Furniture("a", "A", 1, 1).placed(0, 0), Furniture("a", "A", 1, 1).placed(1, 0)],
            1: [b.placed(0, 0), b.placed(2, 0), b.placed(4, 0)],
            2: [c.placed(x, 1) for x in (0, 1, 2, 3)],
        }
        self.assertEqual(select_mrv(domains), 0)
        checked = forward_check(room, {1: domains[1], 2: domains[2]}, [assigned])
        self.assertEqual(select_mrv(checked), 1)

    def test_reports_search_limit_separately_from_proven_failure(self):
        room = Room.from_dict({"length": 4, "width": 4})
        furniture = [Furniture("a", "A", 1, 1), Furniture("b", "B", 1, 1)]
        result = find_valid_layout(room, furniture, max_nodes=1)
        self.assertEqual(result.status, SearchStatus.SEARCH_LIMIT_REACHED)
        self.assertIsNone(result.layout)

    def test_public_api_reports_proven_no_solution(self):
        result = recommend_layout({"room": {"length": 2, "width": 2}, "furniture": [
            {"id": "a", "width": 1.5, "depth": 1.5},
            {"id": "b", "width": 1.5, "depth": 1.5}]})
        self.assertFalse(result["success"])
        self.assertEqual(result["search_status"], "proven_no_solution")


class ScoringAndOptimizationTests(unittest.TestCase):
    def test_empty_layout_never_gets_a_perfect_score(self):
        room = Room.from_dict({"length": 4, "width": 4})
        self.assertEqual(score_layout(room, []), 0.0)

    def test_score_is_bounded_and_center_opening_can_improve_it(self):
        room = Room.from_dict({"length": 5, "width": 5})
        centered = [Furniture("table", "Table", 1, 1).placed(2, 2)]
        self.assertGreaterEqual(score_layout(room, centered), 0)
        self.assertLessEqual(score_layout(room, centered), 100)
        improved = hill_climb(room, centered)
        self.assertTrue(is_valid_layout(room, improved))
        self.assertGreaterEqual(score_layout(room, improved), score_layout(room, centered))

    def test_rejects_invalid_start_and_returns_empty_layout(self):
        room = Room.from_dict({"length": 3, "width": 3})
        self.assertEqual(hill_climb(room, []), [])
        invalid = [Furniture("a", "A", 1, 1).placed(3, 3)]
        with self.assertRaises(ValueError):
            hill_climb(room, invalid)


class VastuTests(unittest.TestCase):
    def test_generates_advisory_guidance_for_known_categories(self):
        room = Room.from_dict({"length": 5, "width": 4})
        bed = Furniture("bed", "Bed", 2, 1).placed(4, 0)
        desk = Furniture("desk", "Study Desk", 1, .5).placed(4, 2)
        advice = vastu_recommendations(room, [bed, desk])
        self.assertEqual([item["id"] for item in advice], ["bed", "desk"])
        self.assertTrue(any("northeast" in text for text in advice[0]["recommendations"]))
        self.assertTrue(any("face east or north" in text for text in advice[1]["recommendations"]))

    def test_ignores_uncategorized_items(self):
        room = Room.from_dict({"length": 4, "width": 4})
        lamp = Furniture("lamp", "Lamp", .2, .2).placed(1, 1)
        self.assertEqual(vastu_recommendations(room, [lamp]), [])


class PublicApiTests(unittest.TestCase):
    def test_recommendation_includes_layout_score_and_vastu_advice(self):
        result = recommend_layout({"room": {"length": 5, "width": 4},
                                   "furniture": [{"id": "bed", "name": "Bed", "width": 2, "depth": 1}]})
        self.assertTrue(result["success"])
        self.assertIn("vastu", result)
        self.assertGreaterEqual(result["score"], 0)
        self.assertEqual(result["search_status"], "solution_found")

    def test_rotation_only_fit_is_returned_with_effective_dimensions(self):
        result = recommend_layout({"room": {"length": 2, "width": 4},
                                   "furniture": [{"id": "wardrobe", "width": 3, "depth": 1.5}]})
        self.assertTrue(result["success"])
        self.assertEqual(result["search_status"], "solution_found")
        self.assertEqual((result["furniture"][0]["width"], result["furniture"][0]["depth"]), (1.5, 3.0))
        self.assertTrue(result["furniture"][0]["rotated"])

    def test_rejects_empty_furniture_list(self):
        with self.assertRaisesRegex(ValueError, "at least one item"):
            recommend_layout({"room": {"length": 4, "width": 4}, "furniture": []})

    def test_api_exposes_search_limit_outcome(self):
        payload = {"room": {"length": 4, "width": 4},
                   "furniture": [{"id": "a", "width": 1, "depth": 1}]}
        result = ApiSearchResult(ApiSearchStatus.SEARCH_LIMIT_REACHED, None, 1)
        with patch("ai_engine.main.find_valid_layout", return_value=result):
            response = recommend_layout(payload)
        self.assertFalse(response["success"])
        self.assertEqual(response["search_status"], "search_limit_reached")
        self.assertIn("limit", response["message"])

    def test_rejects_duplicate_furniture_ids(self):
        payload = {"room": {"length": 5, "width": 4}, "furniture": [
            {"id": "same", "width": 1, "depth": 1},
            {"id": "same", "width": 1, "depth": 1}]}
        with self.assertRaisesRegex(ValueError, "unique"):
            recommend_layout(payload)


if __name__ == "__main__":
    unittest.main()
