"""Flask application serving the planner and its JSON API."""

from __future__ import annotations

from pathlib import Path
import os
import sys

from flask import Flask, jsonify, request, send_from_directory

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from ai_engine.main import recommend_layout  # noqa: E402

from backend.makeover import makeover
from backend.studio_rules import validate_studio

app = Flask(__name__)
app.register_blueprint(makeover)
from backend.accounts import attach as register_accounts

register_accounts(app, Path(os.environ.get("ROOMLY_ACCOUNT_DB", Path.home() / ".roomly" / "accounts.sqlite3")))
from roomlab.service import register as register_roomlab
register_roomlab(app)


@app.get("/")
def home():
    return send_from_directory(PROJECT_ROOT / "frontend", "index.html")


@app.get("/health")
def health():
    return jsonify({"status": "ok"})


@app.post("/api/optimize")
def optimize():
    if not request.is_json:
        return jsonify({"success": False, "message": "Send room data as JSON."}), 400
    try:
        payload = request.get_json(silent=True)
        # Match the planner's dimension limit before building CSP domains.
        if isinstance(payload, dict) and isinstance(payload.get("room"), dict):
            validate_studio(payload["room"], payload.get("furniture"))
            for axis in ("length", "width"):
                value = payload["room"].get(axis)
                if isinstance(value, (float, int)) and value > 30:
                    raise ValueError("Room dimensions cannot exceed 30 metres.")
        result = recommend_layout(payload)
    except (ValueError, OverflowError) as error:
        return jsonify({"success": False, "message": str(error)}), 400
    return jsonify(result), (200 if result["success"] else 422)


@app.get("/visualization/<path:asset_path>")
def visualization_files(asset_path: str):
    """Serve the separate Three.js modules from the visualization folder."""
    return send_from_directory(PROJECT_ROOT / "visualization", asset_path)


@app.get("/<path:asset_path>")
def static_files(asset_path: str):
    """Serve the separate CSS and JavaScript files from the frontend folder."""
    return send_from_directory(PROJECT_ROOT / "frontend", asset_path)


if __name__ == "__main__":
    app.run()
