"""Start the local Roomly server from any working directory on Windows."""
import os
from pathlib import Path
import subprocess
import sys

HERE = Path(__file__).resolve().parent
ENV = Path(os.environ.get('LOCALAPPDATA', Path.home()/'.cache'))/'Roomly'/'env'
PYTHON = ENV/('Scripts/python.exe' if os.name=='nt' else 'bin/python')


def run(*args):
    subprocess.run([str(PYTHON), *args], cwd=HERE, check=True)


if __name__=='__main__':
    if '--setup' in sys.argv:
        if not PYTHON.exists():
            subprocess.run([sys.executable,'-m','venv',str(ENV)],check=True)
        run('-m','pip','install','-r','requirements-local.txt')
        run('setup_local_model.py')
    if not PYTHON.exists():
        sys.exit('Run python run_roomly.py --setup first.')
    try:
        run('-m','flask','--app','backend.app','run','--host','127.0.0.1','--port','5082','--no-reload')
    except KeyboardInterrupt:
        pass
