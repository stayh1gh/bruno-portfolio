"""Turn the NASA source maps into the globe's web textures (public/textures/earth/).

Sources (public domain, credit "NASA Earth Observatory"), downloaded into one folder:
  world.topo.200412.3x5400x2700.jpg   Blue Marble Next Generation, December, topography (day)
  BlackMarble_2016_3km_gray.jpg       Black Marble 2016, city lights (night)
  cloud_combined_2048.jpg             Blue Marble cloud layer

Usage: python3 -I scripts/prepare-earth-textures.py <source folder> public/textures/earth
Needs Pillow and cwebp.
"""

import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageFilter

Image.MAX_IMAGE_PIXELS = None

src, out = Path(sys.argv[1]), Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
W, H = 4096, 2048


def webp(img: Image.Image, name: str, q: int) -> None:
    tmp = out / f"{name}.png"
    img.save(tmp)
    subprocess.run(["cwebp", "-quiet", "-q", str(q), "-m", "6", str(tmp), "-o", str(out / f"{name}.webp")], check=True)
    tmp.unlink()


# Day: the map as is, at 4096 wide.
day = Image.open(src / "world.topo.200412.3x5400x2700.jpg").convert("RGB").resize((W, H), Image.LANCZOS)
webp(day, "day", 86)

# Ocean mask from the day map: the oceans in this version are a flat dark blue, so "blue and
# dark" finds them (lakes too). Softened a little so the glint fades at the coast.
r, g, b = day.split()
mask = Image.eval(
    Image.merge("RGB", (r, g, b)).convert("HSV").split()[0], lambda h: 255 if 140 <= h <= 175 else 0
)
dark = day.convert("L").point(lambda v: 255 if v < 90 else 0)
ocean = Image.composite(mask, Image.new("L", mask.size, 0), dark)
ocean = ocean.resize((2048, 1024), Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.2))
webp(ocean, "ocean", 80)

# Night: city lights, grayscale.
night = Image.open(src / "BlackMarble_2016_3km_gray.jpg").convert("L").resize((W, H), Image.LANCZOS)
webp(night, "night", 82)

# Clouds: grayscale, used as their own alpha.
clouds = Image.open(src / "cloud_combined_2048.jpg").convert("L").resize((2048, 1024), Image.LANCZOS)
webp(clouds, "clouds", 82)

for f in sorted(out.glob("*.webp")):
    print(f"{f.name:12} {f.stat().st_size / 1024:7.0f} KB")
