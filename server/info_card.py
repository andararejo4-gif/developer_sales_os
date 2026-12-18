"""Card informasi bawah poster, digambar sistem (konsisten, tajam, 0 typo).
Data datang dari AI sebagai JSON terstruktur: items[{icon,title,sub}], highlight{label,value,note}.
Gaya: glass (kaca emerald), ivory (kartu krem berbingkai emas), chips (3 kartu kaca melayang)."""
import math
import os

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

EMERALD = (11, 56, 42)
EMERALD_DEEP = (6, 34, 26)
GOLD = (222, 184, 108)
GOLD_LIGHT = (247, 228, 176)
GOLD_DARK = (176, 132, 52)
IVORY = (255, 248, 232)
CREAM = (250, 240, 214)

SERIF_BOLD = ["C:/Windows/Fonts/georgiab.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf", "/Library/Fonts/Georgia Bold.ttf"]
VALUE_FONT = ["C:/Windows/Fonts/timesbd.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf", "/Library/Fonts/Times New Roman Bold.ttf"]
SANS = ["C:/Windows/Fonts/segoeui.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "/Library/Fonts/Arial.ttf"]
SANS_BOLD = ["C:/Windows/Fonts/segoeuib.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/Library/Fonts/Arial Bold.ttf"]


def font(paths, size):
    for p in paths:
        if os.path.exists(p):
            return ImageFont.truetype(p, max(8, int(size)))
    return ImageFont.load_default()


def tw(d, t, f):
    return d.textlength(t, font=f)


def wrap(d, txt, f, max_w, max_lines=2):
    lines, cur = [], ""
    for w in txt.split():
        test = f"{cur} {w}".strip()
        if tw(d, test, f) <= max_w or not cur:
            cur = test
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines[:max_lines]


def fit(d, txt, paths, max_w, start, min_size):
    size = start
    while size > min_size:
        f = font(paths, size)
        if tw(d, txt, f) <= max_w:
            return f
        size -= 1
    return font(paths, min_size)


# ------------------------------------------------------------------ primitives (supersampled)
SS = 3


def rr_mask(size, radius):
    w, h = size
    m = Image.new("L", (w * SS, h * SS), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, w * SS - 1, h * SS - 1), radius=radius * SS, fill=255)
    return m.resize((w, h), Image.Resampling.LANCZOS)


def gold_gradient(w, h, vertical=False):
    g = Image.new("RGB", (w, h))
    d = ImageDraw.Draw(g)
    n = h if vertical else w
    stops = [(0.0, GOLD_DARK), (0.35, GOLD_LIGHT), (0.62, GOLD), (1.0, GOLD_DARK)]
    for i in range(n):
        t = i / max(1, n - 1)
        for k in range(len(stops) - 1):
            if stops[k][0] <= t <= stops[k + 1][0]:
                a, b = stops[k], stops[k + 1]
                u = (t - a[0]) / max(1e-6, b[0] - a[0])
                col = tuple(int(a[1][c] + (b[1][c] - a[1][c]) * u) for c in range(3))
                break
        if vertical:
            d.line([(0, i), (w, i)], fill=col)
        else:
            d.line([(i, 0), (i, h)], fill=col)
    return g


def paste_masked(base, img, mask, xy):
    layer = Image.new("RGBA", base.size, (0, 0, 0, 0))
    rgba = img.convert("RGBA")
    rgba.putalpha(mask)
    layer.paste(rgba, xy)
    base.alpha_composite(layer)


def shadow(base, box, radius, blur=26, alpha=140, dy=14):
    x0, y0, x1, y1 = box
    pad = blur * 3
    w, h = x1 - x0, y1 - y0
    layer = Image.new("RGBA", (w + pad * 2, h + pad * 2), (0, 0, 0, 0))
    ImageDraw.Draw(layer).rounded_rectangle((pad, pad, pad + w, pad + h), radius=radius, fill=(0, 0, 0, alpha))
    layer = layer.filter(ImageFilter.GaussianBlur(blur))
    base.alpha_composite(layer, (x0 - pad, y0 - pad + dy))


def frosted(base, box, radius, tint, tint_alpha, blur=16):
    x0, y0, x1, y1 = [int(v) for v in box]
    w, h = x1 - x0, y1 - y0
    region = base.crop((x0, y0, x1, y1)).filter(ImageFilter.GaussianBlur(blur))
    region.alpha_composite(Image.new("RGBA", (w, h), (*tint, tint_alpha)))
    paste_masked(base, region, rr_mask((w, h), radius), (x0, y0))


def gold_ring(base, box, radius, width, vertical=False):
    x0, y0, x1, y1 = [int(v) for v in box]
    w, h = x1 - x0, y1 - y0
    outer = rr_mask((w, h), radius)
    inner = Image.new("L", (w, h), 0)
    inner.paste(rr_mask((w - width * 2, h - width * 2), max(2, radius - width)), (width, width))
    ring = ImageChops.subtract(outer, inner)
    paste_masked(base, gold_gradient(w, h, vertical), ring, (x0, y0))


def gold_fill(base, box, radius, vertical=True):
    x0, y0, x1, y1 = [int(v) for v in box]
    w, h = x1 - x0, y1 - y0
    paste_masked(base, gold_gradient(w, h, vertical), rr_mask((w, h), radius), (x0, y0))


def gold_text(base, xy, txt, f, vertical=True):
    d0 = ImageDraw.Draw(base)
    w, h = int(tw(d0, txt, f)) + 6, int(f.size * 1.5)
    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).text((2, 0), txt, font=f, fill=255)
    paste_masked(base, gold_gradient(w, h, vertical), mask, (int(xy[0]), int(xy[1])))


# ------------------------------------------------------------------ icons (garis emas, 100x100)
def icon_canvas(kind, color, lw=6):
    S = 400
    k = S / 100.0
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    W = int(lw * k)

    def P(*pts):
        return [(x * k, y * k) for x, y in pts]

    def line(*pts):
        d.line(P(*pts), fill=color, width=W, joint="curve")
        for x, y in P(*pts):
            d.ellipse((x - W / 2, y - W / 2, x + W / 2, y + W / 2), fill=color)

    def circ(cx, cy, r, fill=None):
        d.ellipse(((cx - r) * k, (cy - r) * k, (cx + r) * k, (cy + r) * k), outline=None if fill else color, width=W, fill=fill)

    def rect(x0, y0, x1, y1, r=0):
        d.rounded_rectangle((x0 * k, y0 * k, x1 * k, y1 * k), radius=r * k, outline=color, width=W)

    kind = (kind or "star").lower()
    if kind in ("location", "pin", "map"):
        circ(50, 40, 24)
        line((30, 54), (50, 88), (70, 54))
        circ(50, 40, 8, fill=color)
    elif kind in ("home", "house", "rumah"):
        line((14, 52), (50, 18), (86, 52))
        line((24, 46), (24, 84), (76, 84), (76, 46))
        line((43, 84), (43, 62), (57, 62), (57, 84))
    elif kind in ("shield", "security", "aman"):
        line((50, 12), (84, 24), (84, 52), (50, 88), (16, 52), (16, 24), (50, 12))
        line((34, 48), (46, 60), (68, 36))
    elif kind in ("building", "unit"):
        rect(28, 14, 72, 86)
        for yy in (28, 44, 60):
            line((38, yy), (44, yy))
            line((56, yy), (62, yy))
        line((46, 86), (46, 74), (54, 74), (54, 86))
    elif kind in ("key", "kunci"):
        circ(34, 50, 17)
        line((51, 50), (90, 50))
        line((78, 50), (78, 64))
        line((88, 50), (88, 60))
    elif kind in ("wallet", "money", "price", "harga"):
        rect(12, 28, 88, 78, 8)
        line((12, 42), (88, 42))
        circ(70, 60, 6, fill=color)
    elif kind in ("clock", "time", "waktu"):
        circ(50, 50, 36)
        line((50, 28), (50, 50), (66, 60))
    elif kind in ("pool", "water", "clubhouse"):
        for i, y in enumerate((34, 52, 70)):
            pts = [(12 + t * 76 / 40, y + 7 * math.sin(t / 40 * 4 * math.pi)) for t in range(41)]
            d.line(P(*pts), fill=color, width=W, joint="curve")
    elif kind in ("car", "garage", "mobil"):
        rect(12, 46, 88, 70, 8)
        line((26, 46), (36, 28), (64, 28), (74, 46))
        circ(32, 72, 9)
        circ(68, 72, 9)
    elif kind in ("tree", "park", "garden", "leaf"):
        circ(50, 38, 24)
        line((50, 60), (50, 88))
        line((50, 76), (38, 66))
    elif kind in ("phone", "wa", "chat"):
        rect(30, 12, 70, 88, 10)
        line((44, 78), (56, 78))
    elif kind in ("chart", "invest"):
        line((16, 84), (88, 84))
        rect(22, 54, 36, 84)
        rect(44, 36, 58, 84)
        rect(66, 18, 80, 84)
    elif kind in ("check", "ok"):
        circ(50, 50, 36)
        line((32, 52), (45, 65), (69, 38))
    else:  # star
        pts = []
        for i in range(10):
            ang = -math.pi / 2 + i * math.pi / 5
            r = 38 if i % 2 == 0 else 16
            pts.append((50 + r * math.cos(ang), 52 + r * math.sin(ang)))
        line(*pts, pts[0])
    return im


def draw_icon_badge(base, cx, cy, radius, kind, light=False, ring=True):
    """Lingkaran bingkai emas + ikon garis emas di dalamnya."""
    d = int(radius * 2)
    x0, y0 = int(cx - radius), int(cy - radius)
    if ring:
        layer = Image.new("L", (d * SS, d * SS), 0)
        ImageDraw.Draw(layer).ellipse((0, 0, d * SS - 1, d * SS - 1), fill=255)
        outer = layer.resize((d, d), Image.Resampling.LANCZOS)
        inner = Image.new("L", (d * SS, d * SS), 0)
        wdt = max(2, int(d * 0.045))
        ImageDraw.Draw(inner).ellipse((wdt * SS, wdt * SS, (d - wdt) * SS, (d - wdt) * SS), fill=255)
        inner = inner.resize((d, d), Image.Resampling.LANCZOS)
        paste_masked(base, gold_gradient(d, d, True), ImageChops.subtract(outer, inner), (x0, y0))
    col = (*(EMERALD if light else GOLD_LIGHT), 255)
    ic = icon_canvas(kind, col).resize((int(d * 0.62), int(d * 0.62)), Image.Resampling.LANCZOS)
    base.alpha_composite(ic, (int(cx - ic.width / 2), int(cy - ic.height / 2)))


# ------------------------------------------------------------------ gaya card
def clip_items(items, n):
    out = []
    for it in (items or [])[:n]:
        out.append({"icon": it.get("icon", "star"), "title": str(it.get("title", "")).strip(), "sub": str(it.get("sub", "")).strip()})
    return out


def column_block(base, d_unused, cx, top, col_w, it, s, fg, fg_sub, icon_r, light=False):
    d = ImageDraw.Draw(base)
    draw_icon_badge(base, cx, top + icon_r, icon_r, it["icon"], light=light)
    d = ImageDraw.Draw(base)
    tf = font(SANS_BOLD, 25 * s)
    sf = font(SANS, 19 * s)
    y = top + icon_r * 2 + 14 * s
    for ln in wrap(d, it["title"], tf, col_w - 10 * s, 2):
        d.text((cx - tw(d, ln, tf) / 2, y), ln, font=tf, fill=fg)
        y += tf.size + 2 * s
    y += 2 * s
    for ln in wrap(d, it["sub"], sf, col_w - 10 * s, 2):
        d.text((cx - tw(d, ln, sf) / 2, y), ln, font=sf, fill=fg_sub)
        y += sf.size + 2 * s


def style_glass(base, card, s, footer):
    W, H = base.size
    items = clip_items(card.get("items"), 4)
    hl = card.get("highlight") or {}
    x0, x1 = int(W * 0.045), int(W * 0.955)
    card_h = int(330 * s)
    y1 = int(H - (74 * s if footer else 34 * s))
    box = (x0, y1 - card_h, x1, y1)
    shadow(base, box, int(40 * s))
    frosted(base, box, int(40 * s), EMERALD_DEEP, 205, 18)
    gold_ring(base, box, int(40 * s), max(2, int(3 * s)))
    n = max(1, len(items))
    col_w = (x1 - x0 - 40 * s) / n
    icon_r = 33 * s
    top = box[1] + 28 * s
    d = ImageDraw.Draw(base)
    for i, it in enumerate(items):
        cx = x0 + 20 * s + col_w * (i + 0.5)
        column_block(base, d, cx, top, col_w, it, s, IVORY, (214, 224, 208), icon_r)
        if i < n - 1:
            xd = x0 + 20 * s + col_w * (i + 1)
            ImageDraw.Draw(base).line([(xd, top + 6 * s), (xd, top + 130 * s)], fill=(*GOLD, 150), width=max(1, int(2 * s)))
    if hl.get("value"):
        pb = (box[0] + int(26 * s), box[3] - int(98 * s), box[2] - int(26 * s), box[3] - int(22 * s))
        shadow(base, pb, int(38 * s), blur=10, alpha=90, dy=5)
        gold_fill(base, pb, int(38 * s))
        d = ImageDraw.Draw(base)
        lab = str(hl.get("label", "")).upper()
        lf = font(SANS_BOLD, 22 * s)
        lw = tw(d, lab, lf) + 44 * s
        cap = (pb[0] + int(10 * s), pb[1] + int(10 * s), pb[0] + int(10 * s) + int(lw), pb[3] - int(10 * s))
        pill_fill = Image.new("RGBA", base.size, (0, 0, 0, 0))
        ImageDraw.Draw(pill_fill).rounded_rectangle(cap, radius=(cap[3] - cap[1]) // 2, fill=(*EMERALD_DEEP, 255))
        base.alpha_composite(pill_fill)
        d = ImageDraw.Draw(base)
        d.text((cap[0] + 22 * s, (cap[1] + cap[3]) / 2 - lf.size * 0.62), lab, font=lf, fill=GOLD_LIGHT)
        vf = fit(d, str(hl["value"]), VALUE_FONT, (pb[2] - cap[2]) * 0.46, 54 * s, 26 * s)
        d.text((cap[2] + 22 * s, (pb[1] + pb[3]) / 2 - vf.size * 0.66), str(hl["value"]), font=vf, fill=EMERALD_DEEP)
        note = str(hl.get("note", "")).strip()
        if note:
            nf = font(SANS_BOLD, 20 * s)
            nx = cap[2] + 22 * s + tw(d, str(hl["value"]), vf) + 26 * s
            ImageDraw.Draw(base).line([(nx - 14 * s, pb[1] + 18 * s), (nx - 14 * s, pb[3] - 18 * s)], fill=(*EMERALD_DEEP, 120), width=max(1, int(2 * s)))
            lines = wrap(d, note, nf, pb[2] - nx - 22 * s, 2)
            ty = (pb[1] + pb[3]) / 2 - (len(lines) * (nf.size + 2 * s)) / 2
            for ln in lines:
                d.text((nx, ty), ln, font=nf, fill=EMERALD_DEEP)
                ty += nf.size + 2 * s


def style_ivory(base, card, s, footer):
    W, H = base.size
    items = clip_items(card.get("items"), 3)
    hl = card.get("highlight") or {}
    x0, x1 = int(W * 0.05), int(W * 0.95)
    card_h = int(340 * s)
    y1 = int(H - (74 * s if footer else 34 * s))
    box = (x0, y1 - card_h, x1, y1)
    shadow(base, box, int(34 * s), alpha=150)
    bg = Image.new("RGB", (box[2] - box[0], box[3] - box[1]))
    dbg = ImageDraw.Draw(bg)
    for yy in range(bg.height):
        t = yy / max(1, bg.height - 1)
        dbg.line([(0, yy), (bg.width, yy)], fill=tuple(int(IVORY[c] + (CREAM[c] - IVORY[c]) * t) for c in range(3)))
    paste_masked(base, bg, rr_mask(bg.size, int(34 * s)), (box[0], box[1]))
    gold_ring(base, box, int(34 * s), max(3, int(5 * s)))
    inner = (box[0] + int(14 * s), box[1] + int(14 * s), box[2] - int(14 * s), box[3] - int(14 * s))
    gold_ring(base, inner, int(24 * s), max(1, int(2 * s)))
    d = ImageDraw.Draw(base)
    split = box[0] + (box[2] - box[0]) * 0.36
    # kiri: highlight harga
    lx = (box[0] + split) / 2
    if hl.get("value"):
        lab = str(hl.get("label", "")).upper()
        lf = font(SANS_BOLD, 21 * s)
        d.text((lx - tw(d, lab, lf) / 2, box[1] + 52 * s), lab, font=lf, fill=GOLD_DARK)
        vf = fit(d, str(hl["value"]), VALUE_FONT, (split - box[0]) - 44 * s, 62 * s, 28 * s)
        d.text((lx - tw(d, str(hl["value"]), vf) / 2, box[1] + 84 * s), str(hl["value"]), font=vf, fill=EMERALD)
        note = str(hl.get("note", "")).strip()
        if note:
            nf = font(SANS, 19 * s)
            ny = box[1] + 168 * s
            for ln in wrap(d, note, nf, (split - box[0]) - 40 * s, 3):
                d.text((lx - tw(d, ln, nf) / 2, ny), ln, font=nf, fill=EMERALD)
                ny += nf.size + 3 * s
    ImageDraw.Draw(base).line([(split, box[1] + 40 * s), (split, box[3] - 40 * s)], fill=(*GOLD, 255), width=max(2, int(3 * s)))
    # kanan: baris poin
    rows_x = split + 34 * s
    n = max(1, len(items))
    avail = (box[3] - box[1]) - 86 * s
    row_h = avail / n
    for i, it in enumerate(items):
        cy = box[1] + 43 * s + row_h * (i + 0.5)
        draw_icon_badge(base, rows_x + 30 * s, cy, 27 * s, it["icon"], light=True)
        d = ImageDraw.Draw(base)
        tf = fit(d, it["title"], SANS_BOLD, box[2] - rows_x - 90 * s, 26 * s, 17 * s)
        sf = font(SANS, 19 * s)
        d.text((rows_x + 74 * s, cy - tf.size - 1 * s), it["title"], font=tf, fill=EMERALD)
        d.text((rows_x + 74 * s, cy + 3 * s), it["sub"], font=fit(d, it["sub"], SANS, box[2] - rows_x - 90 * s, 19 * s, 13 * s), fill=(86, 98, 84))
        if i < n - 1:
            ImageDraw.Draw(base).line([(rows_x + 74 * s, cy + row_h / 2), (box[2] - 40 * s, cy + row_h / 2)], fill=(*GOLD, 130), width=max(1, int(2 * s)))


def style_chips(base, card, s, footer):
    W, H = base.size
    items = clip_items(card.get("items"), 3)
    hl = card.get("highlight") or {}
    gap = 18 * s
    margin = W * 0.05
    n = max(1, len(items))
    cw = (W - margin * 2 - gap * (n - 1)) / n
    ch = 215 * s
    bar_h = 84 * s
    y_bar1 = int(H - (74 * s if footer else 34 * s))
    y_bar0 = int(y_bar1 - bar_h)
    y_chip1 = int(y_bar0 - 18 * s)
    y_chip0 = int(y_chip1 - ch)
    for i, it in enumerate(items):
        cx0 = int(margin + i * (cw + gap))
        box = (cx0, y_chip0, int(cx0 + cw), y_chip1)
        shadow(base, box, int(30 * s), blur=18, alpha=120, dy=10)
        frosted(base, box, int(30 * s), (255, 250, 236), 56, 20)
        frosted(base, (box[0], box[1], box[2], box[3]), int(30 * s), EMERALD_DEEP, 120, 1)
        gold_ring(base, box, int(30 * s), max(2, int(3 * s)), vertical=True)
        cx = (box[0] + box[2]) / 2
        draw_icon_badge(base, cx, box[1] + 56 * s, 32 * s, it["icon"])
        d = ImageDraw.Draw(base)
        tf = font(SANS_BOLD, 24 * s)
        sf = font(SANS, 18 * s)
        y = box[1] + 106 * s
        for ln in wrap(d, it["title"], tf, cw - 18 * s, 2):
            d.text((cx - tw(d, ln, tf) / 2, y), ln, font=tf, fill=IVORY)
            y += tf.size + 2 * s
        for ln in wrap(d, it["sub"], sf, cw - 18 * s, 2):
            d.text((cx - tw(d, ln, sf) / 2, y + 2 * s), ln, font=sf, fill=(226, 232, 214))
            y += sf.size + 2 * s
    bar = (int(margin), y_bar0, int(W - margin), y_bar1)
    shadow(base, bar, int(42 * s), blur=14, alpha=130, dy=8)
    gold_fill(base, bar, int(42 * s), vertical=False)
    d = ImageDraw.Draw(base)
    lab = str(hl.get("label", "")).upper()
    val = str(hl.get("value", ""))
    note = str(hl.get("note", ""))
    lf = font(SANS_BOLD, 21 * s)
    vf = fit(d, val, VALUE_FONT, (bar[2] - bar[0]) * 0.40, 52 * s, 26 * s)
    nf = font(SANS_BOLD, 20 * s)
    total = tw(d, lab, lf) + 24 * s + tw(d, val, vf) + (24 * s + tw(d, note, nf) if note else 0)
    x = (bar[0] + bar[2]) / 2 - total / 2
    cy = (bar[1] + bar[3]) / 2
    d.text((x, cy - lf.size * 0.62), lab, font=lf, fill=EMERALD_DEEP)
    x += tw(d, lab, lf) + 24 * s
    d.text((x, cy - vf.size * 0.66), val, font=vf, fill=EMERALD_DEEP)
    x += tw(d, val, vf) + 24 * s
    if note:
        d.line([(x - 12 * s, bar[1] + 20 * s), (x - 12 * s, bar[3] - 20 * s)], fill=(*EMERALD_DEEP, 150), width=max(1, int(2 * s)))
        d.text((x, cy - nf.size * 0.62), note, font=nf, fill=EMERALD_DEEP)


def footer_line(base, s, text):
    W, H = base.size
    d = ImageDraw.Draw(base)
    f = font(SANS_BOLD, 19 * s)
    wtxt = tw(d, text, f)
    cx, y = W / 2, H - 52 * s
    d.text((cx - wtxt / 2, y), text, font=f, fill=IVORY)
    for sign in (-1, 1):
        x_a = cx + sign * (wtxt / 2 + 22 * s)
        x_b = cx + sign * (wtxt / 2 + 22 * s + 150 * s)
        d.line([(x_a, y + f.size * 0.6), (x_b, y + f.size * 0.6)], fill=(*GOLD, 220), width=max(1, int(2 * s)))
    base_pts = [(cx + sign * (wtxt / 2 + 12 * s), y + f.size * 0.6) for sign in (-1, 1)]
    for px, py in base_pts:
        d.ellipse((px - 4 * s, py - 4 * s, px + 4 * s, py + 4 * s), fill=GOLD)


def draw_info_card(base, card, s):
    style = (card.get("style") or "glass").lower()
    footer = card.get("footer")
    {"glass": style_glass, "ivory": style_ivory, "chips": style_chips}.get(style, style_glass)(base, card, s, footer)
    if footer:
        footer_line(base, s, footer)
