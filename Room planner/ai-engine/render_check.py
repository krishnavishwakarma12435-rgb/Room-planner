"""Smoke-test the exact deployment entry point using a disposable database."""
import os
from pathlib import Path
from tempfile import TemporaryDirectory


def main():
    with TemporaryDirectory() as folder:
        os.environ["ROOMLY_ACCOUNT_DB"] = str(Path(folder) / "check.sqlite")
        from render_wsgi import app

        app.testing = True
        client = app.test_client()
        for path in ("/", "/health", "/account/me", "/js/workspace-fit.js",
                     "/css/workspace-fit.css", "/js/reference-preview.js",
                     "/js/local-layout.js", "/assets/gallery.png"):
            with client.get(path) as response:
                if response.status_code != 200:
                    raise RuntimeError(f"{path} returned {response.status_code}")
                if path == "/health" and response.get_json().get("status") != "ok":
                    raise RuntimeError("Unexpected health response")
        for path in ("/room-smoke.jpg", "/room-smoke.html"):
            if client.get(path).status_code != 404:
                raise RuntimeError("Public test fixture detected")
        with app.test_client() as browser:
            browser.get("/health", headers={"X-Forwarded-Proto": "https"})
            from flask import request
            if not request.is_secure:
                raise RuntimeError("HTTPS forwarding failed")
    print("Roomly Render smoke checks passed")


if __name__ == "__main__":
    main()
