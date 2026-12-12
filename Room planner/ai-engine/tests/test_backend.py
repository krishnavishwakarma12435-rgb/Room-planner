import unittest

from backend.app import app


class BackendTests(unittest.TestCase):
    def setUp(self):
        self.client = app.test_client()

    def test_homepage_and_health(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        response.close()
        self.assertEqual(self.client.get("/health").json["status"], "ok")

    def test_api_returns_recommendation(self):
        response = self.client.post("/api/optimize", json={"room": {"length": 4, "width": 4},
            "furniture": [{"name": "Table", "width": 1, "depth": 1}]})
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json["success"])

    def test_api_reports_bad_input(self):
        response = self.client.post("/api/optimize", json={"room": {"length": 1, "width": 4}, "furniture": []})
        self.assertEqual(response.status_code, 400)
        self.assertFalse(response.json["success"])


if __name__ == "__main__":
    unittest.main()
