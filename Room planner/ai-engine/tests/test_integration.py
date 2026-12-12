import unittest

from backend.app import app


class ThreeViewIntegrationTests(unittest.TestCase):
    def setUp(self):
        self.client = app.test_client()

    def test_page_keeps_2d_and_exposes_optional_3d_controls(self):
        page = self.client.get("/planner.html")
        self.assertEqual(page.status_code, 200)
        content = page.get_data(as_text=True)
        self.assertIn('id="room-canvas"', content)
        self.assertIn('id="room-3d-canvas"', content)
        self.assertIn('data-view="3d"', content)
        page.close()

    def test_three_modules_are_served_by_flask(self):
        for module in ("scene.js", "room.js", "furniture3d.js", "controls.js"):
            response = self.client.get(f"/visualization/3d/{module}")
            self.assertEqual(response.status_code, 200, module)
            self.assertIn("export", response.get_data(as_text=True), module)
            response.close()


if __name__ == "__main__":
    unittest.main()
