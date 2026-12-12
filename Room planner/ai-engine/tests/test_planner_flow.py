import unittest

from backend.app import app
from ai_engine.main import recommend_layout


class PlannerFlowTests(unittest.TestCase):
    def setUp(self):
        self.client = app.test_client()
        self.payload = {
            "room": {"length": 6, "width": 4,
                     "door": {"wall": "south", "position": 1, "width": 0.9}},
            "furniture": [
                {"id": "item-1", "name": "Bed", "width": 2, "depth": 1.6},
                {"id": "item-2", "name": "Chair", "width": 0.5, "depth": 0.5}
            ],
            "preferences": {"prefer_walls": True, "keep_center_open": True},
        }

    def test_dashboard_and_planner_assets(self):
        for path, marker in [
            ("/", "createProjectBtn"), ("/js/dashboard.js", "planner.html"),
            ("/planner.html", "planner-form"), ("/js/api.js", "/api/optimize"),
            ("/js/main.js", "RoomApi.optimize"), ("/js/planner.js", "RoomPlanner")
        ]:
            with self.client.get(path) as response:
                self.assertEqual(response.status_code, 200, path)
                self.assertIn(marker, response.get_data(as_text=True))

    def test_response_matches_engine(self):
        response = self.client.post("/api/optimize", json=self.payload)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json, recommend_layout(self.payload))
        self.assertEqual({f["id"] for f in response.json["furniture"]}, {"item-1", "item-2"})

    def test_impossible_room(self):
        self.payload["furniture"][0]["width"] = 8
        response = self.client.post("/api/optimize", json=self.payload)
        self.assertEqual(response.status_code, 422)
        self.assertEqual(response.json["furniture"], [])
        self.assertFalse(response.json["success"])

    def test_invalid_data(self):
        for payload in [None, {}, {"room": {"length": 31, "width": 3}}, {"room": "small"}]:
            response = self.client.post("/api/optimize", json=payload)
            self.assertEqual(response.status_code, 400)
            self.assertFalse(response.json["success"])
