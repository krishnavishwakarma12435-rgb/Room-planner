"""Local account and room settings API for Roomly."""
from contextlib import closing
from hashlib import sha256
from pathlib import Path
import json
import os
import re
import secrets
import sqlite3
import time

from flask import jsonify, request
from werkzeug.security import generate_password_hash, check_password_hash

def attach(app, database):
    database.parent.mkdir(exist_ok=True, parents=True)
    with closing(sqlite3.connect(database)) as db:
        db.executescript("""
        CREATE TABLE IF NOT EXISTS users(email TEXT PRIMARY KEY, password TEXT NOT NULL, room TEXT);
        CREATE TABLE IF NOT EXISTS tokens(id TEXT PRIMARY KEY, email TEXT, expires INTEGER);
        CREATE TABLE IF NOT EXISTS recovery(email TEXT PRIMARY KEY, hash TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS google_users(subject TEXT PRIMARY KEY, email TEXT UNIQUE);
        """)
    def digest(value):
        return sha256(value.encode()).hexdigest()

    @app.route('/account/<action>', methods=['GET','POST'])
    def account(action):
        data = {}
        if request.method == 'POST':
            if (not request.is_json or request.headers.get('X-Roomly') != '1'
                    or request.headers.get('Origin',request.host_url.rstrip('/')) != request.host_url.rstrip('/')
                    or (request.content_length or 0)>8192):
                return jsonify(error='Invalid request.'),403
            data = request.get_json(silent=True)
            if not isinstance(data,dict):
                return jsonify(error='Invalid data.'),400
        elif action != 'me':
            return jsonify(error='POST required.'),405
        old = digest(request.cookies.get('roomly_sid',''))
        now = int(time.time())
        with closing(sqlite3.connect(database)) as db, db:
            user = db.execute('SELECT email,room FROM users JOIN tokens USING(email) WHERE id=? AND expires>?',(old,now)).fetchone()
            if action=='recovery':
                if not user:
                    return jsonify(error='Log in first.'),401
                code = secrets.token_urlsafe(24)
                db.execute('INSERT OR REPLACE INTO recovery VALUES(?,?)',(user[0],digest(code)))
                return jsonify(code=code)
            if action=='reset':
                email = str(data.get('email','')).lower().strip()
                password = data.get('password')
                if not isinstance(password,str) or not 8<=len(password)<=128:
                    return jsonify(error='Choose an 8–128 character password.'),400
                if not db.execute('DELETE FROM recovery WHERE email=? AND hash=?',(email,digest(str(data.get('code','')).strip()))).rowcount:
                    return jsonify(error='Check your email and recovery code.'),400
                db.execute('UPDATE users SET password=? WHERE email=?',(generate_password_hash(password,method='pbkdf2:sha256:1000000'),email))
                db.execute('DELETE FROM tokens WHERE email=?',(email,))
                return jsonify(ok=True)
            if action=='google':
                client = os.environ.get('ROOMLY_GOOGLE_CLIENT_ID','').strip()
                if not client:
                    return jsonify(error='Google sign-in is not configured.'),503
                try:
                    from google.oauth2 import id_token
                    from google.auth.transport.requests import Request
                    claims = id_token.verify_oauth2_token(str(data.get('credential','')),Request(),client)
                    if not claims.get('email_verified') or not claims.get('sub'):
                        raise ValueError()
                    email = claims['email'].strip().lower()
                    subject = claims['sub']
                except ImportError:
                    return jsonify(error='Install google-auth and requests first.'),503
                except Exception:
                    return jsonify(error='Google verification failed. Try again.'),401
                linked = db.execute('SELECT email FROM google_users WHERE subject=?',(subject,)).fetchone()
                if linked:
                    email = linked[0]
                else:
                    if db.execute('SELECT 1 FROM users WHERE email=?',(email,)).fetchone():
                        return jsonify(error='This email already has an account. Use email login.'),409
                    db.execute("INSERT INTO users(email,password) VALUES(?,?)",(email,generate_password_hash(secrets.token_urlsafe(36))))
                    db.execute('INSERT INTO google_users VALUES(?,?)',(subject,email))
            elif action in ('signup','login'):
                email, password = data.get('email'), data.get('password')
                if not isinstance(email,str) or not isinstance(password,str):
                    return jsonify(error='Enter your email and password.'),400
                email = email.strip().lower()
                if not re.fullmatch(r'[^@\s]+@[^@\s]+\.[^@\s]+',email) or len(email)>254 or not 8<=len(password)<=128:
                    return jsonify(error='Use a valid email and an 8–128 character password.'),400
                if action=='signup':
                    try:
                        db.execute('INSERT INTO users(email,password) VALUES(?,?)',(email,generate_password_hash(password,method='pbkdf2:sha256:1000000')))
                    except sqlite3.IntegrityError:
                        return jsonify(error='Account exists. Try logging in.'),409
                else:
                    row = db.execute('SELECT password FROM users WHERE email=?',(email,)).fetchone()
                    if not row or not check_password_hash(row[0],password):
                        return jsonify(error='Incorrect email or password.'),401
            if action in ('signup','login','google'):
                remember = data.get('remember') is True
                lifetime = 30*86400 if remember else 12*3600
                token = secrets.token_urlsafe(32)
                db.execute('DELETE FROM tokens WHERE id=? OR expires<=?',(old,now))
                db.execute('INSERT INTO tokens VALUES(?,?,?)',(digest(token),email,now+lifetime))
                room = db.execute('SELECT room FROM users WHERE email=?',(email,)).fetchone()[0]
                res = jsonify(email=email,room=json.loads(room) if room else None)
                res.set_cookie('roomly_sid',token,httponly=True,secure=request.is_secure,samesite='Lax',max_age=lifetime if remember else None)
                return res
            if action=='logout':
                db.execute('DELETE FROM tokens WHERE id=?',(old,))
                res = jsonify(ok=True)
                res.delete_cookie('roomly_sid')
                return res
            if action=='me':
                return jsonify(email=user[0] if user else None, room=json.loads(user[1]) if user and user[1] else None, googleClientId=os.environ.get('ROOMLY_GOOGLE_CLIENT_ID','').strip())
            if not user:
                return jsonify(error='Please log in again.'),401
            if action!='room':
                return jsonify(error='Unknown action.'),404
            kind = data.get('type')
            if kind not in ['Bedroom','Living Room','Dining Room','Kitchen','Study Room','Bathroom','Kids Room','Home Office','Balcony']:
                return jsonify(error='Choose a room type.'),400
            room = dict(type=kind)
            for key,lo,hi in [('w',3,12),('d',3,12),('h',2.4,5)]:
                n = data.get(key)
                if type(n) not in (float,int) or not lo<=n<=hi:
                    return jsonify(error='Width and length must be 3–12 m and height 2.4–5 m.'),400
                room[key] = round(n,1)
            db.execute('UPDATE users SET room=? WHERE email=?',(json.dumps(room),user[0]))
            return jsonify(room=room)
