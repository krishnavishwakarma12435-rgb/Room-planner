import unittest

from ai_engine.main import recommend_layout


class LayoutEngineTests(unittest.TestCase):
    def setUp(self):
        self.payload = {"room": {"length": 5, "width": 4}, "furniture": [
            {"id": "bed", "name": "Bed", "width": 2, "depth": 1.5},
            {"id": "desk", "name": "Desk", "width": 1.2, "depth": 0.6}]}

    def test_recommendation_is_inside_room_and_non_overlapping(self):
        result = recommend_layout(self.payload)
        self.assertTrue(result["success"])
        bed, desk = result["furniture"]
        self.assertLessEqual(bed["x"] + bed["width"], 5)
        self.assertLessEqual(desk["y"] + desk["depth"], 4)
        overlaps = (bed["x"] < desk["x"] + desk["width"] and bed["x"] + bed["width"] > desk["x"]
                    and bed["y"] < desk["y"] + desk["depth"] and bed["y"] + bed["depth"] > desk["y"])
        self.assertFalse(overlaps)
        self.assertIn("score", result)
        self.assertGreaterEqual(result["score"], 0)
        self.assertLessEqual(result["score"], 100)

    def test_output_keeps_input_order_and_item_dimensions(self):
        self.payload["furniture"].reverse()
        result = recommend_layout(self.payload)
        self.assertTrue(result["success"])
        self.assertEqual([item["id"] for item in result["furniture"]], ["desk", "bed"])
        self.assertEqual([(item["width"], item["depth"]) for item in result["furniture"]],
                         [(1.2, 0.6), (2.0, 1.5)])

    def test_furniture_larger_than_room_has_no_solution(self):
        self.payload["furniture"] = [{"name": "Large bed", "width": 6, "depth": 2}]
        result = recommend_layout(self.payload)
        self.assertFalse(result["success"])
        self.assertEqual(result["furniture"], [])

    def test_invalid_room_dimensions_are_rejected(self):
        self.payload["room"]["length"] = -1
        with self.assertRaisesRegex(ValueError, "positive number"):
            recommend_layout(self.payload)

    def test_opening_clearance_is_respected(self):
        self.payload["room"]["door"] = {"wall": "north", "position": 0, "width": 1}
        result = recommend_layout(self.payload)
        self.assertTrue(result["success"])
        for item in result["furniture"]:
            self.assertFalse(item["x"] < 1.75 and item["x"] + item["width"] > 0
                             and item["y"] < .75 and item["y"] + item["depth"] > 0)


if __name__ == "__main__":
    unittest.main()
