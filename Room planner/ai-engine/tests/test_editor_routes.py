import unittest
from backend.app import app


class EditorRoutes(unittest.TestCase):
    def test_dashboard_links_both_modes(self):
        with app.test_client().get("/") as page:
            self.assertIn(b'editor.html', page.data)
            self.assertIn(b'createProjectBtn', page.data)

    def test_editor_and_planner_have_separate_scripts(self):
        client = app.test_client()
        with client.get("/editor.html") as page:
            self.assertIn(b'js/editor.js', page.data)
            self.assertIn(b'js/projects.js', page.data)
            self.assertNotIn(b'js/main.js', page.data)
        with client.get("/planner.html") as page:
            self.assertIn(b'js/main.js', page.data)
            self.assertNotIn(b'js/editor.js', page.data)
        for path in ("/js/editor.js", "/js/projects.js", "/css/editor.css"):
            with client.get(path) as asset:
                self.assertEqual(asset.status_code, 200)
