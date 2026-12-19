"""Local SD-Turbo image-to-image inference. All model files are read from disk."""
import base64
import io
import os
from functools import lru_cache
from importlib.util import find_spec
from math import sqrt
from secrets import randbits

from setup_local_model import ROOT, REV

ROOMS = {'Bedroom', 'Living Room', 'Kitchen', 'Dining Room', 'Study Room',
         'Bathroom', 'Kids Room', 'Home Office', 'Balcony'}
STYLES = {
    'Warm natural': 'warm ivory plaster walls, olive linen curtains, warm brass lamp, walnut detailing, soft golden light',
    'Soft daylight': 'airy Scandinavian decor, chalk white walls, pale oak, powder blue linen, daylight through sheer curtains',
    'Earth tones': 'earthy terracotta accents, warm sand walls, woven jute rug, rust cushions and indoor plants',
}


def ready():
    flag = ROOT/'ready'
    return (flag.is_file() and flag.read_text().strip() == REV and
            all(find_spec(p) for p in ('torch','diffusers','transformers','PIL')))


def dimensions(width, height):
    # Keep the source aspect ratio close to the model's training pixel count.
    scale = sqrt(512**2 / (width * height))
    return tuple(max(128, min(896, round(side * scale / 8)*8)) for side in (width,height))


@lru_cache(maxsize=1)
def pipeline():
    os.environ['HF_HUB_OFFLINE'] = '1'
    os.environ['HF_HUB_DISABLE_TELEMETRY'] = '1'
    import torch
    from diffusers import StableDiffusionImg2ImgPipeline
    torch.set_num_threads(min(6, max(1, (os.cpu_count() or 4)//2)))
    pipe = StableDiffusionImg2ImgPipeline.from_pretrained(
        str(ROOT), variant='fp16', torch_dtype=torch.float32,
        local_files_only=True, use_safetensors=True)
    pipe.set_progress_bar_config(disable=True)
    return pipe


def render(payload, style, room, mode):
    from PIL import Image, ImageOps, UnidentifiedImageError
    try:
        with Image.open(io.BytesIO(payload), formats=['JPEG']) as source:
            w,h = source.size
            if min(w,h)<96 or max(w,h)>2048 or max(w,h)/min(w,h)>3:
                raise ValueError('Use a regular landscape or portrait room photo.')
            photo = ImageOps.exif_transpose(source).convert('RGB')
    except (OSError, UnidentifiedImageError, Image.DecompressionBombError) as exc:
        raise ValueError('Invalid room photo.') from exc
    import torch
    size = dimensions(*photo.size)
    photo = photo.resize(size, Image.Resampling.LANCZOS)
    subject = room.lower() if room in ROOMS else 'home interior'
    prompt = (f'Photograph of a beautifully decorated {subject}, {STYLES[style]}, '
              'tidy practical furniture arrangement, realistic materials, interior photography, natural shadows, detailed textures')
    # Two or three denoising steps. Stronger edits can change furniture and openings.
    strength = {'subtle':.5, 'creative':.75}[mode]
    with torch.inference_mode():
        output = pipeline()(prompt=prompt, image=photo, num_inference_steps=4,
                            strength=strength, guidance_scale=0.0,
                            generator=torch.Generator().manual_seed(randbits(32))).images[0]
    buffer = io.BytesIO()
    output.save(buffer, format='PNG')
    return base64.b64encode(buffer.getvalue()).decode('ascii')
