"""
Crea una copia .webp (más ligera) de cada foto .jpg de site/images y site/images/thumbs.
La tienda usa la copia .webp y, si no existe, la .jpg; así que este paso es opcional.

Uso (desde la carpeta del proyecto; necesita Python y Pillow: pip install pillow):
    python scripts/crear-webp.py
Las fotos que ya tienen su .webp no se tocan. Si cambias una foto .jpg, borra su .webp y vuelve a ejecutarlo.
"""
import glob
import os

from PIL import Image

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "site", "images")
files = glob.glob(os.path.join(root, "*.jpg")) + glob.glob(os.path.join(root, "thumbs", "*.jpg"))
made = 0
for jpg in files:
    out = jpg[:-4] + ".webp"
    if not os.path.exists(out):
        Image.open(jpg).save(out, "WEBP", quality=75, method=6)
        made += 1
print(f"Copias .webp creadas: {made} (fotos .jpg: {len(files)})")
