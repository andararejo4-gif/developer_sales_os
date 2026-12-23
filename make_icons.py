from PIL import Image
import base64
import os

SRC = r"C:\Users\user\Downloads\Gemini_Generated_Image_13b3b0e6d978a857.png"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "public")


def save_ico(src_img: Image.Image, path: str, sizes=(16, 32, 48)):
    frames = [src_img.resize((s, s), Image.LANCZOS) for s in sizes]
    frames[0].save(path, format="ICO", sizes=[(s, s) for s in sizes])
    print(f"Generated {path} {sizes}")


def save_png(src_img: Image.Image, size: int, path: str):
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    resized = src_img.resize((size, size), Image.LANCZOS)
    canvas.paste(resized, (0, 0), resized)
    canvas.save(path)
    print(f"Generated {path} {size}x{size}")


def main():
    img = Image.open(SRC)
    if img.mode != "RGBA":
        img = img.convert("RGBA")
    w, h = img.size
    print(f"Source: {w}x{h} {img.mode}")

    # --- Full logo for SVG favicon (landscape, max 512px wide) ---
    svg_width = 512
    svg_height = int(round(h * svg_width / w))
    full_small = img.resize((svg_width, svg_height), Image.LANCZOS)

    png_bytes = io.BytesIO() if False else None  # placeholder removed below
    import io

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

    # --- D-only square crop (left mark only, centered vertically) ---
    d_size = 525
    y_offset = (h - d_size) // 2
    d_img = img.crop((0, y_offset, d_size, y_offset + d_size))

    save_png(d_img, 180, os.path.join(OUT, "apple-touch-icon.png"))
    save_png(d_img, 192, os.path.join(OUT, "pwa-192.png"))
    save_png(d_img, 512, os.path.join(OUT, "pwa-512.png"))

    # Maskable: D centered at 80% safe zone
    mask = Image.new("RGBA", (512, 512), (0, 0, 0, 0))
    safe = int(round(512 * 0.8))
    d_safe = d_img.resize((safe, safe), Image.LANCZOS)
    offset = (512 - safe) // 2
    mask.paste(d_safe, (offset, offset), d_safe)
    mask.save(os.path.join(OUT, "pwa-maskable-512.png"))
    print("Generated pwa-maskable-512.png (80% safe zone)")

    # Favicon ICO (D only, multi-resolution)
    save_ico(d_img, os.path.join(OUT, "favicon.ico"))


if __name__ == "__main__":
    main()
