"""Overlay pasca-Recraft. Teks poster digambar langsung oleh model gambar (AI);
skrip ini hanya menempel logo resmi dan, untuk slide denah, denah ASLI (bukan gambar AI)."""
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageStat

EMERALD = (11, 56, 42)
EMERALD_DEEP = (6, 34, 26)
GOLD = (222, 184, 108)
GOLD_LIGHT = (245, 224, 170)
IVORY = (255, 248, 232)

SERIF_BOLD = [
    "C:/Windows/Fonts/georgiab.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
    "/Library/Fonts/Georgia Bold.ttf",
]
SANS = [
    "C:/Windows/Fonts/segoeui.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/Library/Fonts/Arial.ttf",
]
SANS_BOLD = [
    "C:/Windows/Fonts/segoeuib.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/Library/Fonts/Arial Bold.ttf",
]


def font(paths, size):
    for p in paths:
        if os.path.exists(p):
            return ImageFont.truetype(p, int(size))
    return ImageFont.load_default()


def text_w(draw, txt, fnt):
    return draw.textlength(txt, font=fnt)


def wrap(draw, txt, fnt, max_w):
    lines, cur = [], ""
    for w in txt.split():
        test = f"{cur} {w}".strip()
        if text_w(draw, test, fnt) <= max_w or not cur:
            cur = test
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def vertical_gradient(w, h, color, a_top, a_bottom, power=1.0):
    grad = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(grad)
    for y in range(h):
        t = y / max(1, h - 1)
        a = a_top + (a_bottom - a_top) * (t ** power)
        d.line([(0, y), (w, y)], fill=(*color, int(a)))
    return grad


def pill(base, box, fill, outline, radius):
    layer = Image.new("RGBA", base.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=max(2, base.size[0] // 450))
    base.alpha_composite(layer)


def clean_logo(path):
    """Logo resmi dengan noise alpha rendah dibuang (file asli punya kabut alpha 1-40 di sekeliling huruf)."""
    logo = Image.open(path).convert("RGBA")
    alpha = logo.getchannel("A").point(lambda v: 0 if v <= 40 else min(255, int((v - 40) * 255 / 160)))
    logo.putalpha(alpha)
    return logo.crop(alpha.getbbox())


def tint_logo_emerald(logo):
    """Ubah huruf putih pada logo resmi menjadi Deep Emerald (#084735), sambil menjaga emblem emas 100% utuh."""
    out = logo.copy()
    px = out.load()
    w, h = out.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            sat = max(r, g, b) - min(r, g, b)
            lum = (r + g + b) / 3.0
            if sat < 42 and lum > 110:
                f = min(1.0, lum / 245.0)
                px[x, y] = (int(8 * f), int(71 * f), int(53 * f), a)
    return out


def headroom(base, x0_frac=0.18, x1_frac=0.82):
    """Tinggi area atas yang bebas teks (px) pada rentang horizontal tertentu."""
    W, H = base.size
    w = 448
    h = int(H * w / W)
    g = base.convert("L").resize((w, h), Image.Resampling.BOX)
    px = g.load()
    x0, x1 = max(1, int(w * x0_frac)), min(w - 2, int(w * x1_frac))
    run = 0
    for y in range(int(h * 0.45)):
        sharp = sum(1 for x in range(x0, x1) if abs(px[x + 1, y] - px[x, y]) > 34)
        run = run + 1 if sharp >= 6 else 0
        if run >= 3:
            return int((y - 2) * H / h)
    return int(H * 0.45)


def add_sky(base, need):
    """Tambah `need` px langit di atas (strip langit kosong diregang), lalu kembalikan ke ukuran semula."""
    W, H = base.size
    strip_h = max(16, int(headroom(base) * 0.6))
    strip = base.crop((0, 0, W, strip_h)).resize((W, strip_h + need), Image.Resampling.BICUBIC)
    tall = Image.new("RGBA", (W, H + need))
    tall.paste(strip, (0, 0))
    tall.paste(base.crop((0, strip_h, W, H)), (0, strip_h + need))
    return tall.resize((W, H), Image.Resampling.LANCZOS)


def zone_stats(base, x0, y0, x1, y1):
    zone = base.crop((max(0, int(x0)), max(0, int(y0)), min(base.width, int(x1)), min(base.height, max(16, int(y1))))).convert("L")
    stat = ImageStat.Stat(zone)
    return stat.mean[0], stat.stddev[0]


def _pick_auto_position(base):
    """Pilih zona atas terbersih (top-center, top-left, top-right) berdasarkan headroom dan ketenangan latar."""
    W, H = base.size
    band_h = int(H * 0.13)
    candidates = [
        ("top-center", 0.30, 0.70),
        ("top-left", 0.05, 0.45),
        ("top-right", 0.55, 0.95),
    ]
    scored = []
    for pos, fx0, fx1 in candidates:
        hr = headroom(base, fx0, fx1)
        _, std = zone_stats(base, W * fx0, 0, W * fx1, band_h)
        scored.append((hr - std * 1.5, pos))
    scored.sort(reverse=True)
    return scored[0][1]


def place_logo(base, logo_path, logo_position="auto", logo_style="auto", allow_sky_stretch=True):
    """Adaptive logo: posisi (top-left/top-center/top-right) dan gaya (cardless_emerald/cardless_white/floating_emerald/floating_ivory/plaque)."""
    if not os.path.exists(logo_path):
        raise FileNotFoundError(f"Logo wajib tidak ditemukan: {logo_path}")
    W, H = base.size
    k = 3
    raw_logo = clean_logo(logo_path)

    pos = logo_position if logo_position in ("top-left", "top-center", "top-right") else _pick_auto_position(base)
    is_corner = pos in ("top-left", "top-right")

    pad_x = int(W * (0.024 if is_corner else 0.028))
    pad_y = int(H * (0.011 if is_corner else 0.010))
    lw = int(W * (0.185 if is_corner else 0.220))
    lh = int(lw * raw_logo.height / raw_logo.width)
    pw, ph = lw + pad_x * 2, lh + pad_y * 2

    margin_x = int(W * 0.055)
    margin_top = int(H * (0.022 if is_corner else 0.016))
    if pos == "top-left":
        x0, bx0, bx1 = margin_x, 0.03, 0.45
    elif pos == "top-right":
        x0, bx0, bx1 = W - margin_x - pw, 0.55, 0.97
    else:
        x0, bx0, bx1 = (W - pw) // 2, 0.20, 0.80

    room = headroom(base, bx0, bx1) - margin_top
    if allow_sky_stretch and room < ph:
        need = int((ph - room) * 1.08) + 4
        max_add = H * (0.075 if is_corner else 0.085)
        if need <= max_add and headroom(base, bx0, bx1) >= H * 0.012:
            base.paste(add_sky(base, need))
            room = max(ph, headroom(base, bx0, bx1) - margin_top)

    mean_lum, std_lum = zone_stats(base, x0, margin_top, x0 + pw, margin_top + ph)
    style = logo_style
    if style == "auto":
        if mean_lum >= 145 and std_lum <= 28:
            style = "cardless_emerald"
        elif mean_lum < 125 and std_lum <= 28:
            style = "cardless_white"
        elif mean_lum >= 145:
            style = "floating_ivory" if is_corner else "floating_emerald"
        else:
            style = "floating_emerald" if is_corner else "plaque"
    if style == "plaque" and is_corner:
        style = "floating_emerald"

    if style in ("cardless_emerald", "cardless_white"):
        use_logo = tint_logo_emerald(raw_logo) if style == "cardless_emerald" else raw_logo
        clw = int(W * (0.265 if is_corner else 0.295))
        clh = int(clw * use_logo.height / use_logo.width)
        ly = int(H * (0.024 if is_corner else 0.018))
        min_h = int(H * 0.088)
        max_h = max(min_h, int(H * 0.115)) if not allow_sky_stretch else max(min_h, headroom(base, bx0, bx1) - ly - int(H * 0.010))
        if clh > max_h:
            clh = max_h
            clw = max(1, int(clh * use_logo.width / use_logo.height))
        resized = use_logo.resize((clw, clh), Image.Resampling.LANCZOS)
        if pos == "top-left":
            lx = margin_x
        elif pos == "top-right":
            lx = W - margin_x - clw
        else:
            lx = (W - clw) // 2
        shadow = Image.new("RGBA", base.size, (0, 0, 0, 0))
        sh_col = (255, 252, 245, 135) if style == "cardless_emerald" else (6, 20, 16, 165)
        shadow.paste(sh_col, (lx, ly + max(2, H // 420)), resized.getchannel("A"))
        base.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(W * 0.010)))
        base.alpha_composite(resized, (lx, ly))
        return

    if style in ("floating_emerald", "floating_ivory"):
        r = int(ph * 0.34)
        y0 = margin_top
        box = (x0, y0, x0 + pw, y0 + ph)

        # Shadow
        sh_mask = Image.new("L", (pw * k, ph * k), 0)
        ImageDraw.Draw(sh_mask).rounded_rectangle((0, 0, pw * k - 1, ph * k - 1), radius=r * k, fill=255)
        sh_mask_s = sh_mask.resize((pw, ph), Image.Resampling.LANCZOS)
        shadow = Image.new("RGBA", base.size, (0, 0, 0, 0))
        shadow.paste((6, 26, 20, 115 if style == "floating_emerald" else 75), (x0, y0 + max(3, H // 240)), sh_mask_s)
        base.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(W * 0.012)))

        if style == "floating_ivory":
            # Frosted warm ivory glass: blur underlying patch + soft warm ivory tint
            patch = base.crop(box).filter(ImageFilter.GaussianBlur(10))
            tint = Image.new("RGBA", (pw, ph), (252, 248, 240, 212))
            frosted = Image.alpha_composite(patch, tint)
            frosted.putalpha(sh_mask_s)
            base.alpha_composite(frosted, (x0, y0))
            outline_layer = Image.new("RGBA", base.size, (0, 0, 0, 0))
            od = ImageDraw.Draw(outline_layer)
            od.rounded_rectangle(box, radius=r, outline=(*GOLD, 240), width=max(2, W // 380))
            inset_box = (x0 + 4, y0 + 4, x0 + pw - 4, y0 + ph - 4)
            od.rounded_rectangle(inset_box, radius=max(2, r - 4), outline=(*GOLD_LIGHT, 180), width=1)
            base.alpha_composite(outline_layer)
            use_logo = tint_logo_emerald(raw_logo).resize((lw, lh), Image.Resampling.LANCZOS)
            base.alpha_composite(use_logo, (x0 + (pw - lw) // 2, y0 + (ph - lh) // 2))
            return

        # floating_emerald: rich deep emerald gradient + double champagne-gold rim
        grad = Image.new("RGBA", (1, ph))
        stops = [(11, 78, 59), (8, 58, 44), (5, 38, 29)]
        for yy in range(ph):
            t = yy / max(1, ph - 1) * (len(stops) - 1)
            idx = min(int(t), len(stops) - 2)
            frac = t - idx
            grad.putpixel((0, yy), tuple(int(stops[idx][n] + (stops[idx + 1][n] - stops[idx][n]) * frac) for n in range(3)) + (246,))
        panel = grad.resize((pw, ph))
        panel.putalpha(sh_mask_s)
        base.alpha_composite(panel, (x0, y0))
        outline_layer = Image.new("RGBA", base.size, (0, 0, 0, 0))
        od = ImageDraw.Draw(outline_layer)
        od.rounded_rectangle(box, radius=r, outline=(*GOLD, 255), width=max(2, W // 320))
        inset_box = (x0 + 5, y0 + 5, x0 + pw - 5, y0 + ph - 5)
        od.rounded_rectangle(inset_box, radius=max(2, r - 5), outline=(*GOLD_LIGHT, 200), width=1)
        base.alpha_composite(outline_layer)
        use_logo = raw_logo.resize((lw, lh), Image.Resampling.LANCZOS)
        base.alpha_composite(use_logo, (x0 + (pw - lw) // 2, y0 + (ph - lh) // 2))
        return

    # Classic HANGING_EMERALD_PLAQUE (top-center flagship)
    grow = min(1.22, max(1.0, room / max(1, ph)))
    pw, ph = int(pw * grow), int(ph * grow)
    scale = min((pw - pad_x * 2) / raw_logo.width, (ph - pad_y * 2) / raw_logo.height)
    lw, lh = int(raw_logo.width * scale), int(raw_logo.height * scale)
    x0, r = (W - pw) // 2, int(W * 0.035)

    def plaque_mask(inset):
        m = Image.new("L", (pw * k, (ph + r) * k), 0)
        ImageDraw.Draw(m).rounded_rectangle(
            (inset * k, -r * k, (pw - inset) * k - 1, (ph - inset) * k - 1), radius=max(1, r - inset) * k, fill=255
        )
        return m.resize((pw, ph + r), Image.Resampling.LANCZOS)

    def ramp(stops):
        strip = Image.new("RGBA", (1, ph + r))
        for y in range(ph + r):
            t = y / (ph + r - 1) * (len(stops) - 1)
            i = min(int(t), len(stops) - 2)
            f = t - i
            strip.putpixel((0, y), tuple(int(stops[i][n] + (stops[i + 1][n] - stops[i][n]) * f) for n in range(3)) + (255,))
        return strip.resize((pw, ph + r))

    shadow = Image.new("RGBA", base.size, (0, 0, 0, 0))
    shadow.paste((3, 20, 15, 150), (x0, int(H * 0.006)), plaque_mask(0))
    base.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(W * 0.012)))

    edge = max(3, W // 220)
    hair = max(1, W // 600)
    gold = ramp([(150, 108, 48), GOLD_LIGHT, (190, 142, 70), (255, 240, 200), (164, 118, 54)])
    green = ramp([(9, 78, 59), (7, 58, 44), (4, 38, 29)])
    for layer, inset in ((gold, 0), (green, edge), (gold, edge + hair * 4), (green, edge + hair * 5)):
        piece = layer.copy()
        piece.putalpha(plaque_mask(inset))
        base.alpha_composite(piece, (x0, 0))
    base.alpha_composite(raw_logo.resize((lw, lh), Image.Resampling.LANCZOS), (x0 + (pw - lw) // 2, (ph - lh) // 2 - pad_y // 4))


def trim_denah(path):
    im = Image.open(path).convert("RGB")
    mid = im.convert("L").point(lambda v: 255 if 30 < v < 240 else 0)
    bbox = mid.getbbox()
    if bbox:
        pad = 8
        im = im.crop((max(0, bbox[0] - pad), max(0, bbox[1] - pad), min(im.width, bbox[2] + pad), min(im.height, bbox[3] + pad)))
    keep = 0.66 if im.height / im.width > 1.3 else 0.84
    return im.crop((0, 0, im.width, int(im.height * keep)))


def draw_denah_panel(base, cfg, s):
    W, H = base.size
    y_start = int(H * 0.40)
    base.alpha_composite(vertical_gradient(W, int(H * 0.10), EMERALD_DEEP, 0, 232, power=0.9), (0, y_start - int(H * 0.06)))
    base.alpha_composite(Image.new("RGBA", (W, H - y_start + int(H * 0.04)), (*EMERALD_DEEP, 232)), (0, y_start + int(H * 0.04)))
    paths = [cfg.get("denah_lt1"), cfg.get("denah_lt2")]
    labels = ["LANTAI 1", "LANTAI 2"]
    notes = [cfg.get("denah_lt1_text") or "", cfg.get("denah_lt2_text") or ""]
    top = y_start + int(H * 0.050)
    avail_h = H - top - 140 * s
    card_w = (W * 0.90 - 18 * s) / 2
    d = ImageDraw.Draw(base)
    lf, nf = font(SANS_BOLD, 24 * s), font(SANS, 21 * s)
    cards = []
    for p in paths:
        if p and os.path.exists(p):
            im = trim_denah(p)
            sc = min((card_w - 24 * s) / im.width, (avail_h - 130 * s) / im.height)
            cards.append(im.resize((max(1, int(im.width * sc)), max(1, int(im.height * sc))), Image.Resampling.LANCZOS))
        else:
            cards.append(None)
    note_lines = [wrap(d, n, nf, card_w - 28 * s)[:4] for n in notes]
    img_h = max((c.height for c in cards if c), default=0)
    card_h = int(img_h + 62 * s + max(len(n) for n in note_lines) * (nf.size + 4 * s) + 28 * s)
    for i in range(2):
        x0 = int(W * 0.05 + i * (card_w + 18 * s))
        pill(base, (x0, top, int(x0 + card_w), top + card_h), (*EMERALD, 238), (*GOLD, 255), int(28 * s))
        d = ImageDraw.Draw(base)
        d.text((x0 + (card_w - text_w(d, labels[i], lf)) / 2, top + 14 * s), labels[i], font=lf, fill=GOLD_LIGHT)
        if cards[i]:
            base.paste(cards[i], (int(x0 + (card_w - cards[i].width) / 2), int(top + 54 * s)))
        ny = top + 54 * s + img_h + 14 * s
        for ln in note_lines[i]:
            d.text((x0 + 14 * s, ny), ln, font=nf, fill=IVORY)
            ny += nf.size + 4 * s
    title = cfg.get("denah_title") or ""
    if title:
        tf = font(SERIF_BOLD, 34 * s)
        d.text(((W - text_w(d, title, tf)) / 2, top + card_h + 20 * s), title, font=tf, fill=GOLD_LIGHT)


def normalize_to_ig_4x5(img, target_w=1080, target_h=1350):
    """Paksa ukuran kanvas tepat 4:5 (1080x1350 px) agar 100% pas di IG Carousel & Poster tanpa auto-crop."""
    w, h = img.size
    if w == target_w and h == target_h:
        return img
    target_ratio = target_w / target_h
    cur_ratio = w / max(1, h)
    if abs(cur_ratio - target_ratio) <= 0.015:
        return img.resize((target_w, target_h), Image.Resampling.LANCZOS)
    if cur_ratio < target_ratio:
        # Gambar terlalu tinggi (mis. 3:4): crop vertikal halus dengan bias menjaga footer bawah & logo atas
        new_h = int(round(w / target_ratio))
        excess = max(0, h - new_h)
        top = int(excess * 0.42)
        cropped = img.crop((0, top, w, min(h, top + new_h)))
    else:
        # Gambar terlalu lebar (mis. 1:1): crop kiri-kanan simetris
        new_w = int(round(h * target_ratio))
        left = max(0, (w - new_w) // 2)
        cropped = img.crop((left, 0, min(w, left + new_w), h))
    return cropped.resize((target_w, target_h), Image.Resampling.LANCZOS)


def compose(cfg):
    raw = Image.open(cfg["image_path"]).convert("RGBA")
    base = normalize_to_ig_4x5(raw, 1080, 1350)
    s = base.size[0] / 1080.0
    if cfg.get("layout") == "denah":
        draw_denah_panel(base, cfg, s)
    place_logo(
        base,
        cfg["logo_path"],
        logo_position=cfg.get("logo_position", "auto"),
        logo_style=cfg.get("logo_style", "auto"),
        allow_sky_stretch=bool(cfg.get("allow_sky_stretch", True)),
    )
    base.convert("RGB").save(cfg["image_path"], format="PNG", optimize=True)


if __name__ == "__main__":
    compose(json.loads(sys.argv[1]))
