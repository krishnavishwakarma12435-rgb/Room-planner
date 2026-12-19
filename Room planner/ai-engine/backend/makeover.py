"""Local-only room image edits. No hosted fallback or persisted photos."""
from threading import Lock
from flask import Blueprint, current_app, jsonify, request
from backend.local_render import STYLES, ready, render

makeover = Blueprint('makeover', __name__)
slot = Lock()


@makeover.route('/api/room-makeover', methods=['GET', 'POST'])
def room_edit():
    local = (request.remote_addr in ('127.0.0.1', '::1') and
             request.host.split(':')[0] in ('127.0.0.1', 'localhost'))
    enabled = local and ready()
    if request.method != 'POST':
        return jsonify(enabled=enabled, engine='local')
    if not enabled:
        return jsonify(error='Start Roomly with the local image model installed.'), 503
    if (request.headers.get('X-Roomly-Edit') != 'local' or
            request.headers.get('Origin', request.host_url.rstrip('/')) != request.host_url.rstrip('/')):
        return jsonify(error='Use the local Roomly app.'), 403
    if not request.content_length or request.content_length > 5_000_000:
        return jsonify(error='Image too large.'), 413
    photo = request.files.get('image')
    style = request.form.get('style')
    mode = request.form.get('mode','subtle')
    if not photo or photo.mimetype != 'image/jpeg' or style not in STYLES or mode not in ('subtle','creative'):
        return jsonify(error='Choose a room photo, palette and edit strength.'), 400
    if not slot.acquire(blocking=False):
        return jsonify(error='Another room is rendering. Try again in a moment.'), 429
    try:
        result = render(photo.read(), style, request.form.get('room'), mode)
        return jsonify(image=result), 200, {'Cache-Control':'no-store'}
    except ValueError as exc:
        return jsonify(error=str(exc)), 400
    except Exception:
        current_app.logger.exception('Local room generation failed')
        return jsonify(error='Local generation failed. Check the Flask terminal.'), 500
    finally:
        slot.release()
