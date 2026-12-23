"""WSGI entry point reserved for the HTTPS-only Render service."""
from pathlib import PurePosixPath

from flask import abort, request
from werkzeug.middleware.proxy_fix import ProxyFix

from backend.app import app

app.config.update(DEBUG=False, SESSION_COOKIE_SECURE=True, SESSION_COOKIE_HTTPONLY=True)
app.wsgi_app = ProxyFix(app.wsgi_app, x_for=0, x_proto=1)


@app.before_request
def exclude_test_assets():
    if PurePosixPath(request.path).name in {"room-smoke.html", "room-smoke.jpg"}:
        abort(404)


@app.after_request
def public_headers(response):
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    if request.path == "/health":
        response.headers["X-Roomly-Demo"] = "1"
    if request.path.startswith("/account/"):
        response.headers["Cache-Control"] = "no-store"
    return response
