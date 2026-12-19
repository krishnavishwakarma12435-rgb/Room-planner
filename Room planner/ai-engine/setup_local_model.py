"""Fetch official weights once. Never upload the user's images."""
import hashlib
import os
from pathlib import Path
import time
import requests

ROOT = Path(os.environ.get('LOCALAPPDATA', Path.home()/'.cache'))/'Roomly'/'sd-turbo'
REV = 'b261bac6fd2cf515557d5d0707481eafa0485ec2'
REPO = 'stabilityai/sd-turbo'


def download(entry):
    name = entry['rfilename']
    dest = ROOT/name
    dest.parent.mkdir(parents=True, exist_ok=True)
    expected = entry['size']
    sha = entry.get('lfs', {}).get('sha256')
    partial = dest.with_suffix(dest.suffix+'.part')
    if dest.exists() and dest.stat().st_size == expected:
        return
    url = f'https://huggingface.co/{REPO}/resolve/{REV}/{name}'
    for attempt in range(5):
        offset = partial.stat().st_size if partial.exists() else 0
        try:
            with requests.get(url, headers={'Range':f'bytes={offset}-'} if offset else {},
                              stream=True, timeout=(20,90)) as response:
                response.raise_for_status()
                with partial.open('ab' if response.status_code==206 else 'wb') as out:
                    for block in response.iter_content(1024*1024):
                        out.write(block)
            if partial.stat().st_size != expected:
                raise IOError('Incomplete response')
            if sha:
                digest = hashlib.sha256()
                with partial.open('rb') as inp:
                    for chunk in iter(lambda: inp.read(1024*1024), b''):
                        digest.update(chunk)
                if digest.hexdigest()!=sha:
                    partial.unlink()
                    raise IOError('Weight checksum mismatch')
            partial.replace(dest)
            print('Verified', name, expected, flush=True)
            return
        except OSError as error:
            print(name, type(error).__name__, getattr(getattr(error,'response',None),'status_code',None), flush=True)
            if attempt==4:
                raise RuntimeError(f'Failed to download {name}. Run setup again to resume.') from None
            time.sleep(2**attempt)


if __name__=='__main__':
    info = requests.get(f'https://huggingface.co/api/models/{REPO}/revision/{REV}?blobs=true',timeout=30)
    info.raise_for_status()
    files = [f for f in info.json()['siblings'] if f['rfilename'].endswith(('.json','.txt','.fp16.safetensors'))]
    assert len(files)==12 and sum('safetensors' in f['rfilename'] for f in files)==3
    for entry in sorted(files,key=lambda f:-f['size']):
        download(entry)
    (ROOT/'ready').write_text(REV)
    print('Model ready',ROOT)

