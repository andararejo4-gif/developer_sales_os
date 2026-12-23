from PIL import Image
import base64
import io
import os

SRC = r"C:\Users\user\Downloads\Gemini_Generated_Image_13b3b0e6d978a857.png"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "public")
BRAND = os.path.join(OUT, "brand")


def tight_d_mark(img: Image.Image, region_right: int = 560) -> Image.Image:
    """Crop the D mark (left of the wordmark) as a tight square with transparent padding."""
    w, h = img.size
    region = img.crop((0, 0, min(region_right, w), h))
    rp = region.load()
    xs, ys = [], []
    rw, rh = region.size
    for x in range(rw):
        for y in range(rh):
            r, g, b, a = rp[x, y]
            if a > 10 and g > 80 and g > r + 20 and g > b + 20:
                xs.append(x)
                ys.append(y)
    if not xs:
        bbox = region.getbbox()
        if bbox is None:
            bbox = (0, 0, rw, rh)
        minx, miny, maxx, maxy = bbox
    else:
        minx, miny, maxx, maxy = min(xs), min(ys), max(xs), max(ys)
    pad = 8
    minx = max(0, minx - pad)
    miny = max(0, miny - pad)
    maxx = min(rw, maxx + pad)
    maxy = min(rh, maxy + pad)
    d = img.crop((minx, miny, maxx, maxy))
    sw, sh = d.size
    side = max(sw, sh)
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(d, ((side - sw) // 2, (side - sh) // 2), d)
    return canvas


def save_icon(d_img: Image.Image, size: int, path: str, margin: float = 0.04):
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    inner = int(round(size * (1 - 2 * margin)))
    resized = d_img.resize((inner, inner), Image.LANCZOS)
    canvas.paste(resized, ((size - inner) // 2, (size - inner) // 2), resized)
    canvas.save(path)
    print(f"Generated {path} {size}x{size} (margin {margin})")


def save_ico(d_img: Image.Image, path: str, sizes=(16, 32, 48), margin: float = 0.04):
    # Pillow's ICO writer resizes the base image to each requested size,
    # so the base must be larger than the biggest target.
    base_size = 256
    canvas = Image.new("RGBA", (base_size, base_size), (0, 0, 0, 0))
    inner = int(round(base_size * (1 - 2 * margin)))
    resized = d_img.resize((inner, inner), Image.LANCZOS)
    canvas.paste(resized, ((base_size - inner) // 2, (base_size - inner) // 2), resized)
    canvas.save(path, format="ICO", sizes=[(s, s) for s in sizes])
    print(f"Generated {path} {sizes}")


def main():
    img = Image.open(SRC)
    if img.mode != "RGBA":
        img = img.convert("RGBA")
    w, h = img.size
    print(f"Source: {w}x{h} {img.mode}")

    # --- Full logo for SVG favicon (landscape) ---
    svg_width = 512
    svg_height = int(round(h * svg_width / w))
    full_small = img.resize((svg_width, svg_height), Image.LANCZOS)
    buf = io.BytesIO()
    full_small.save(buf, format="PNG")
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {svg_width} {svg_height}" '
        f'role="img" aria-label="Developer Sales OS">'
        f'<image width="{svg_width}" height="{svg_height}" href="data:image/png;base64,{b64}"/>'
        f'</svg>'
    )
    with open(os.path.join(OUT, "icon.svg"), "w", encoding="utf-8") as f:
        f.write(svg)
    print(f"Generated icon.svg ({svg_width}x{svg_height})")

    # --- Tight D mark ---
    d = tight_d_mark(img)
    print(f"D mark tight: {d.size}")

    # D mark SVG (square) for inline UI use
    os.makedirs(BRAND, exist_ok=True)
    d_svg_img = d.resize((256, 256), Image.LANCZOS)
    buf2 = io.BytesIO()
    d_svg_img.save(buf2, format="PNG")
    b64d = base64.b64encode(buf2.getvalue()).decode("ascii")
    d_svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" '
        'role="img" aria-label="Developer Sales OS mark">'
        f'<image width="256" height="256" href="data:image/png;base64,{b64d}"/></svg>'
    )
    with open(os.path.join(BRAND, "d-mark.svg"), "w", encoding="utf-8") as f:
        f.write(d_svg)
    print("Generated brand/d-mark.svg")

    # Square icons (D tight, small margin)
    save_icon(d, 180, os.path.join(OUT, "apple-touch-icon.png"))
    save_icon(d, 192, os.path.join(OUT, "pwa-192.png"))
    save_icon(d, 512, os.path.join(OUT, "pwa-512.png"))
    # Maskable: 80% safe zone
    save_icon(d, 512, os.path.join(OUT, "pwa-maskable-512.png"), margin=0.10)
    # Favicon ICO
    save_ico(d, os.path.join(OUT, "favicon.ico"), margin=0.0)


if __name__ == "__main__":
    main()
