"""Account API tests use a temporary database."""
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from flask import Flask
from backend.accounts import attach


class AccountTests(unittest.TestCase):
    def setUp(self):
        self.directory = TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        app = Flask(__name__)
        app.config["TESTING"] = True
        attach(app, Path(self.directory.name) / "accounts.sqlite3")
        self.client = app.test_client()
        self.headers = {"X-Roomly": "1"}

    def post(self, action, **data):
        return self.client.post("/account/" + action, json=data, headers=self.headers)

    def test_signup_room_logout_and_login(self):
        credentials = {"email": "planner@example.com", "password": "test-password-123"}
        self.assertEqual(self.post("signup", **credentials).status_code, 200)
        room = {"type": "Bedroom", "w": 5, "d": 4, "h": 3}
        self.assertEqual(self.post("room", **room).get_json()["room"], room)
        self.assertEqual(self.post("logout").status_code, 200)
        self.assertIsNone(self.client.get("/account/me").get_json()["email"])
        result = self.post("login", **credentials)
        self.assertEqual(result.get_json()["room"], room)

    def test_requests_require_header_and_valid_dimensions(self):
        self.assertEqual(self.client.post("/account/signup", json={}).status_code, 403)
        self.post("signup", email="planner@example.com", password="test-password-123")
        self.assertEqual(self.post("room", type="Bedroom", w=100, d=4, h=3).status_code, 400)

    def test_recovery_revokes_session(self):
        email = "planner@example.com"
        self.post("signup", email=email, password="test-password-123")
        code = self.post("recovery").get_json()["code"]
        self.assertEqual(self.post("reset", email=email, password="new-password-123", code=code).status_code, 200)
        self.assertIsNone(self.client.get("/account/me").get_json()["email"])
        self.assertEqual(self.post("login", email=email, password="new-password-123").status_code, 200)


if __name__ == "__main__":
    unittest.main()
