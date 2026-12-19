from http.server import BaseHTTPRequestHandler, HTTPServer
from importlib.resources import files
from pathlib import Path
import os, json, sqlite3, uuid, webbrowser, threading
from .engine import plan

def database():
    path=Path(os.getenv('ROOMLAB_DB',Path.home()/'.roomplanner'/'projects.sqlite'))
    path.parent.mkdir(parents=True,exist_ok=True)
    db=sqlite3.connect(path)
    db.execute('CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, name TEXT, data TEXT)')
    return db

def projects(data):
    from contextlib import closing
    with closing(database()) as db, db:
        if 'save' in data:
            obj=data['save']
            if not isinstance(obj,dict) or not isinstance(obj.get('name'),str) or not obj['name'].strip():
                raise ValueError('Add a project name.')
            key=uuid.uuid4().hex
            db.execute('INSERT INTO projects VALUES (?,?,?)',(key,obj['name'][:60],json.dumps(obj)))
            return {'id':key}
        if 'load' in data:
            x=db.execute('SELECT data FROM projects WHERE id=?',(str(data['load']),)).fetchone()
            if not x: raise ValueError('Project not found.')
            return json.loads(x[0])
        return db.execute('SELECT id,name FROM projects ORDER BY rowid DESC').fetchall()

def labels(result):
    names={'couch':'Sofa','sofa':'Sofa','chair':'Chair','dining table':'Table','bed':'Bed','tv':'TV Unit',
           'refrigerator':'Fridge','potted plant':'Plant','sink':'Sink','oven':'Stove'}
    output=[]
    for box in result.boxes:
        label=result.names[int(box.cls.item())]
        if label in names:
            output.append(dict(name=names[label],confidence=round(float(box.conf.item())*100),
                               bounds=box.xyxyn[0].tolist()))
    return output[:10]

def detect(raw):
    from io import BytesIO
    path=Path(os.getenv('ROOMLAB_MODEL','yolo11n.pt'))
    if not path.is_file(): raise ValueError('No local model. Add your items manually or configure YOLO.')
    try:
        from ultralytics import YOLO
        from PIL import Image, ImageOps
    except ImportError:
        raise ValueError('Optional detection needs ultralytics and Pillow.') from None
    try:
        image=Image.open(BytesIO(raw))
        if image.width*image.height>16000000: raise ValueError('Photo too large.')
        image=ImageOps.exif_transpose(image).convert('RGB')
        model=YOLO(str(path.resolve()))
        return labels(model.predict(image,conf=.35,verbose=False,device='cpu')[0])
    except Exception as e:
        raise ValueError('Detection failed. Check image and local model.') from e

def dispatch(route,body):
    if route=='detect': return detect(body)
    if len(body)>100000: raise ValueError('Project too large.')
    data=json.loads(body)
    if not isinstance(data,dict): raise ValueError('Expected a JSON object.')
    if route=='projects': return projects(data)
    if route=='plan': return plan(data)
    raise ValueError('Unknown action.')

def register(app):
    """Optional Flask integration. Register on a local-only app before app.run()."""
    from flask import request, jsonify
    @app.get('/roomlab/')
    def roomlab_home(): return files('roomlab').joinpath('index.html').read_text(encoding='utf8')
    @app.post('/roomlab/<action>')
    def roomlab_api(action):
        if request.remote_addr not in ('127.0.0.1','::1') or request.headers.get('X-RoomLab')!='1': return '',403
        if (request.content_length or 0)>5000000: return '',413
        try: return jsonify(dispatch(action,request.get_data()))
        except (ValueError,OverflowError,RecursionError) as e: return jsonify(error=str(e)),400

class Handler(BaseHTTPRequestHandler):
    def reply(self,data,status=200,html=False):
        body=data if html else json.dumps(data,allow_nan=False).encode()
        self.send_response(status)
        self.send_header('Content-Type','text/html; charset=utf-8' if html else 'application/json')
        self.send_header('Content-Length',str(len(body)))
        self.send_header('Cache-Control','no-store')
        self.end_headers()
        self.wfile.write(body)
    def do_GET(self):
        if self.path not in ('/','/roomlab/'): return self.reply({},404)
        self.reply(files('roomlab').joinpath('index.html').read_bytes(),html=True)
    def do_POST(self):
        if self.headers.get('X-RoomLab')!='1' or self.headers.get('Host') not in (f'127.0.0.1:{self.server.server_port}',f'localhost:{self.server.server_port}'):
            return self.reply({},403)
        try:
            n=int(self.headers.get('Content-Length','0'))
            if not 0<n<=5000000: raise ValueError('Use a photo under 5 MB.')
            self.reply(dispatch(self.path.split('/')[-1],self.rfile.read(n)))
        except (ValueError,OverflowError,RecursionError) as e: self.reply({'error':str(e)},400)
        except Exception:
            import traceback
            traceback.print_exc()
            self.reply({'error':'Could not complete this request.'},500)

def run():
    http=HTTPServer(('127.0.0.1',int(os.getenv('ROOMLAB_PORT','5088'))),Handler)
    url=f'http://127.0.0.1:{http.server_port}/roomlab/'
    print('Room Planner',url,flush=True)
    if not os.getenv('ROOMLAB_HEADLESS'): threading.Timer(.5,webbrowser.open,args=(url,)).start()
    http.serve_forever()
