"""Split the university logo sprite into one small file per logo.

Pages used to download the whole 1.5 MB sprite to show a handful of logos. Each logo is now
public/logos/<position>.webp (the position is `l` in details.json, from logo-sprite.json),
flattened onto white (logos always sit on a white tile) so files stay around 1–2 KB.

Usage: python3 scripts/split_logos.py   (source: data-sources/univ_logos.webp)
"""
from pathlib import Path
import json

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "data-sources" / "univ_logos.webp"
SPRITE = json.loads((ROOT / "data-sources" / "logo-sprite.json").read_text())
OUT = ROOT / "public" / "logos"


def main() -> None:
    cols, cell = SPRITE.get("cols", 20), SPRITE.get("cell", 72)
    count = len(SPRITE.get("order", []))
    sheet = Image.open(SOURCE).convert("RGBA")
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("*.webp"):
        old.unlink()
    total = 0
    for pos in range(count):
        col, row = pos % cols, pos // cols
        tile = sheet.crop((col * cell, row * cell, col * cell + cell, row * cell + cell))
        flat = Image.new("RGB", tile.size, (255, 255, 255))
        flat.paste(tile, mask=tile.split()[3])
        path = OUT / f"{pos}.webp"
        flat.save(path, "WEBP", quality=86, method=6)
        total += path.stat().st_size
    print(f"split_logos: {count} logos → {OUT.relative_to(ROOT)} ({total / 1024:.0f} KB total, {total / max(count, 1) / 1024:.1f} KB each)")


if __name__ == "__main__":
    main()
