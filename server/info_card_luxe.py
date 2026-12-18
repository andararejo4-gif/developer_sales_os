"""Keluarga MARBLE MEWAH: panel putih dengan gradasi emas di dalamnya (awan emas, urat marmer, kilau diagonal),
ornamen (sulur daun, sudut berukir, kilau bintang, crest, pita). Adaptif lewat Plan/run (data card["hook"]).
Varian: mist (awan emas), crest (medali + sulur), sheen (pita + kilau diagonal + band emas bawah)."""
import math
import random

from PIL import Image, ImageDraw, ImageFilter, ImageOps

from info_card import (  # noqa: F401
    GOLD, GOLD_DARK, GOLD_LIGHT, SANS, SANS_BOLD, SS, VALUE_FONT, font, gold_fill, gold_gradient, gold_text,
    paste_masked, shadow, tw,
)
from info_card_bright import (  # noqa: F401
    CREAM, GREEN, GREEN_DEEP, GREEN_LIGHT, INK, INK_SOFT, WHITE, read_hook, solid_badge, stat_fonts, swipe,
)
from info_card_full import DISPLAY, Plan, bottom_mask, fit_box, gold_edge

CHAMPAGNE = (238, 208, 138)
CHAMPAGNE_SOFT = (248, 232, 190)


# ------------------------------------------------------------------ tekstur & gradasi
def marble_veins(w, h, seed):
    rnd = random.Random(seed)
    layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for _ in range(9):
        x, y = rnd.uniform(0, w), rnd.uniform(0, h * 0.4)
        ang = rnd.uniform(0.15, 0.9)
        pts = []
        for _i in range(70):
            pts.append((x, y))
            ang += rnd.uniform(-0.32, 0.32)
            x += math.cos(ang) * w / 55
            y += abs(math.sin(ang)) * h / 28 + 1
        gold = rnd.random() < 0.65
        col = (205, 168, 96, rnd.randint(46, 96)) if gold else (150, 168, 156, rnd.randint(26, 52))
        d.line(pts, fill=col, width=rnd.choice([1, 2, 2, 3]), joint="curve")
    return layer.filter(ImageFilter.GaussianBlur(1.3))


def radial_glow(w, h, cx, cy, rx, ry, color, opacity):
    """Awan emas lembut: elips di-blur besar sehingga memudar mulus (tanpa tepi/lompatan)."""
    pad = int(max(rx, ry)) + 40
    m = Image.new("L", (w + pad * 2, h + pad * 2), 0)
    ImageDraw.Draw(m).ellipse((cx - rx * 0.78 + pad, cy - ry * 0.78 + pad, cx + rx * 0.78 + pad, cy + ry * 0.78 + pad), fill=255)
    m = m.filter(ImageFilter.GaussianBlur(min(rx, ry) * 0.42)).crop((pad, pad, pad + w, pad + h))
    m = m.point(lambda v: int(v * opacity))
    layer = Image.new("RGBA", (w, h), (*color, 0))
    layer.putalpha(m)
    return layer


def diagonal_sheen(w, h, opacity=110):
    layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for off, wd, a in ((0.18, 0.22, opacity), (0.52, 0.10, int(opacity * 0.7))):
        x0 = w * off
        d.polygon([(x0, 0), (x0 + w * wd, 0), (x0 + w * wd - h * 0.55, h), (x0 - h * 0.55, h)], fill=(255, 255, 255, a))
    return layer.filter(ImageFilter.GaussianBlur(10))


def vertical_wash(w, h, top_a, bot_a, color):
    layer = Image.new("RGBA", (w, h))
    d = ImageDraw.Draw(layer)
    for y in range(h):
        t = y / max(1, h - 1)
        d.line([(0, y), (w, y)], fill=(*color, int(top_a + (bot_a - top_a) * t)))
    return layer


def luxe_panel(base, y0, edge_fn, s, variant, seed=7):
    W, H = base.size
    y0 = int(y0)
    h = H - y0
    mask = bottom_mask(W, y0, H, edge_fn)
    sh = Image.new("RGBA", (W, h), (0, 0, 0, 0))
    sh.putalpha(mask.point(lambda v: int(v * 0.40)))
    sh = sh.filter(ImageFilter.GaussianBlur(16 * s))
    base.alpha_composite(sh, (0, y0 - int(10 * s)))
    panel = Image.new("RGBA", (W, h))
    pd = ImageDraw.Draw(panel)
    for yy in range(h):
        t = yy / max(1, h - 1)
        pd.line([(0, yy), (W, yy)], fill=(*[int(255 + (CREAM[c] - 255) * t) for c in range(3)], 255))
    panel.alpha_composite(marble_veins(W, h, seed))
    if variant == "mist":
        panel.alpha_composite(radial_glow(W, h, W * 0.04, h * 0.95, W * 0.55, h * 0.95, CHAMPAGNE, 0.95))
        panel.alpha_composite(radial_glow(W, h, W * 0.98, h * 0.12, W * 0.46, h * 0.7, CHAMPAGNE_SOFT, 0.9))
    elif variant == "crest":
        panel.alpha_composite(radial_glow(W, h, W * 0.5, h * 1.02, W * 0.78, h * 0.80, CHAMPAGNE, 0.92))
        panel.alpha_composite(radial_glow(W, h, W * 0.5, -h * 0.05, W * 0.48, h * 0.45, CHAMPAGNE_SOFT, 0.8))
    else:  # sheen
        panel.alpha_composite(vertical_wash(W, int(h * 0.55), 0, 150, CHAMPAGNE), (0, int(h * 0.45)))
        panel.alpha_composite(diagonal_sheen(W, h, 120))
    paste_masked(base, panel, mask, (0, y0))
    gold_edge(base, y0, edge_fn, 5 * s)
    gold_edge(base, y0, edge_fn, 2 * s, dy=10 * s)


# ------------------------------------------------------------------ ornamen
def sparkle(d, cx, cy, r, col):
    pts = []
    for i in range(8):
        a = i * math.pi / 4 - math.pi / 2
        rr = r if i % 2 == 0 else r * 0.28
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    d.polygon(pts, fill=col)


def sprig(base, x, y, length, s, flip=False, angle=0.0, col=(190, 150, 70, 255)):
    """Sulur daun emas: batang melengkung + daun runcing berpasangan. Titik pangkal = (x, y)."""
    S = 3
    L = int(length)
    pad = int(26 * s)
    w, h = L + pad * 2, pad * 2 + int(40 * s)
    layer = Image.new("RGBA", (w * S, h * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    n = 7
    stem = []
    for i in range(n + 1):
        t = i / n
        stem.append(((pad + t * L) * S, (h / 2 - 9 * s * math.sin(t * math.pi * 0.9)) * S))
    d.line(stem, fill=col, width=max(2, int(3 * s * S)), joint="curve")
    for i in range(1, n + 1):
        px, py = stem[i]
        ll = (24 - 9 * i / n) * s * S
        lw = (8.2 - 2.4 * i / n) * s * S
        for sg in (-1, 1):
            ang = math.radians(-44 * sg)
            cx, cy = px + math.cos(ang) * ll * 0.5, py + math.sin(ang) * ll * 0.5
            pts = []
            for k in range(0, 25):
                tt = k / 24 * 2 * math.pi
                ex, ey = ll * 0.5 * math.cos(tt), lw * math.sin(tt)
                pts.append((cx + ex * math.cos(ang) - ey * math.sin(ang), cy + ex * math.sin(ang) + ey * math.cos(ang)))
            d.polygon(pts, fill=col)
    img = layer.resize((w, h), Image.Resampling.LANCZOS)
    if flip:
        img = img.transpose(Image.FLIP_LEFT_RIGHT)
    if angle:
        img = img.rotate(angle, expand=True, resample=Image.Resampling.BICUBIC)
    base.alpha_composite(img, (int(x - img.width / 2), int(y - img.height / 2)))


def corner_flourish(base, x, y, size, s, flip_x=False, flip_y=False, col=(196, 156, 76, 255)):
    S = 3
    n = int(size)
    layer = Image.new("RGBA", (n * S, n * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    w = max(2, int(2.4 * s * S))
    d.line([(0, 0), (n * S * 0.9, 0)], fill=col, width=w)
    d.line([(0, 0), (0, n * S * 0.9)], fill=col, width=w)
    d.arc((n * S * 0.12, n * S * 0.12, n * S * 0.62, n * S * 0.62), 180, 270, fill=col, width=w)
    d.ellipse((n * S * 0.9 - 5 * s * S, -4 * s * S, n * S * 0.9 + 6 * s * S, 5 * s * S), fill=col)
    d.ellipse((-4 * s * S, n * S * 0.9 - 5 * s * S, 5 * s * S, n * S * 0.9 + 6 * s * S), fill=col)
    d.ellipse((n * S * 0.12 - 4 * s * S, n * S * 0.12 - 4 * s * S, n * S * 0.12 + 5 * s * S, n * S * 0.12 + 5 * s * S), fill=col)
    img = layer.resize((n, n), Image.Resampling.LANCZOS)
    if flip_x:
        img = img.transpose(Image.FLIP_LEFT_RIGHT)
    if flip_y:
        img = img.transpose(Image.FLIP_TOP_BOTTOM)
    base.alpha_composite(img, (int(x), int(y)))


def ribbon(base, cx, cy, text, f, s):
    d = ImageDraw.Draw(base)
    w = tw(d, text, f) + 90 * s
    h = 46 * s
    box = (int(cx - w / 2), int(cy - h / 2), int(cx + w / 2), int(cy + h / 2))
    tail = 30 * s
    lay = Image.new("RGBA", base.size, (0, 0, 0, 0))
    ld = ImageDraw.Draw(lay)
    dark = (176, 132, 52, 255)
    for sg, x in ((-1, box[0]), (1, box[2])):
        xe = x + sg * tail
        ld.polygon([(x, box[1] + 10 * s), (xe, box[1] + 10 * s), (x + sg * (tail * 0.45), cy + 10 * s), (xe, box[3] + 10 * s), (x, box[3] + 10 * s)], fill=dark)
    base.alpha_composite(lay)
    shadow(base, box, int(6 * s), blur=8, alpha=100, dy=5)
    gold_fill(base, box, int(6 * s), vertical=True)
    d = ImageDraw.Draw(base)
    d.text((cx - tw(d, text, f) / 2, cy - f.size * 0.64), text, font=f, fill=GREEN_DEEP)
    return box


def crest(base, cx, cy, r, s):
    d = int(r * 2)
    x0, y0 = int(cx - r), int(cy - r)
    shadow(base, (x0, y0, x0 + d, y0 + d), int(r), blur=12, alpha=130, dy=6)
    disc = Image.new("L", (d * SS, d * SS), 0)
    ImageDraw.Draw(disc).ellipse((0, 0, d * SS - 1, d * SS - 1), fill=255)
    disc = disc.resize((d, d), Image.Resampling.LANCZOS)
    paste_masked(base, gold_gradient(d, d, True), disc, (x0, y0))
    solid_badge(base, cx, cy, r - 7 * s, "home")


def cap_label(base, cx, y, text, f, col, s, diamonds=True):
    d = ImageDraw.Draw(base)
    w = tw(d, text, f)
    d.text((cx - w / 2, y), text, font=f, fill=col)
    if diamonds:
        for sg in (-1, 1):
            px = cx + sg * (w / 2 + 22 * s)
            py = y + f.size * 0.62
            d.polygon([(px, py - 6 * s), (px + 6 * s, py), (px, py + 6 * s), (px - 6 * s, py)], fill=GOLD)
            d.line([(px + sg * 12 * s, py), (px + sg * 80 * s, py)], fill=(*GOLD, 255), width=max(1, int(2 * s)))


# ------------------------------------------------------------------ planner
def run_luxe(base, card, s, variant):
    W, H = base.size
    dm = ImageDraw.Draw(Image.new("RGBA", (8, 8)))
    max_h, min_h = H * 0.335, H * 0.22
    plan = None
    for k in (1.0, 0.92, 0.84, 0.76, 0.68, 0.6):
        plan = plan_luxe(card, s, W, H, k, dm, variant)
        if plan.h <= max_h:
            break
    ph = max(plan.h, min_h)
    plan.draw(base, H - ph, ph - plan.h)
    return H - ph


def plan_luxe(card, s, W, H, k, d, variant):
    tag, hook, text, stats = read_hook(card)
    foot = 70 * s if card.get("footer") else 26 * s
    maxw = W * 0.82
    hf, hl = fit_box(d, hook.upper(), DISPLAY, maxw, 2, 68 * s * k, 30 * s) if hook else (font(DISPLAY, 30 * s), [])
    tf, tl = fit_box(d, text, SANS, maxw, 2, 25 * s * k, 16 * s) if text else (font(SANS, 16 * s), [])
    hook_h = len(hl) * hf.size * 1.05
    text_h = len(tl) * tf.size * 1.18
    n = len(stats)
    cw = W * 0.84 / max(1, n)
    vf = lf = None
    ll = []
    stat_h = 0
    if n:
        vf, lf, ll, stat_h = stat_fonts(d, stats, cw, k, s)
    top_zone = {"mist": 46, "crest": 78, "sheen": 52}[variant] * s
    pad_stats = {"mist": 30, "crest": 34, "sheen": 26}[variant] * s
    h = top_zone + 14 * s + hook_h + 30 * s + text_h + ((30 * s + stat_h + pad_stats) if n else 0) + foot
    if variant == "sheen":
        h += 12 * s

    def draw(base, T, extra):
        if variant == "mist":
            amp = 36 * s
            edge = lambda x: T + amp * (1 - math.sin(math.pi * x / W) ** 0.75)
        elif variant == "crest":
            edge = lambda x: T - 26 * s * math.exp(-(((x - W / 2) / (150 * s)) ** 2)) + 0 * x
        else:
            edge = lambda x: T + 22 * s * (1 - math.cos(4 * math.pi * x / W)) / 2
        luxe_panel(base, T - (28 * s if variant == "crest" else 0), edge, s, variant)
        dr = ImageDraw.Draw(base)
        cx = W / 2
        y = T + extra * 0.5
        # --- zona atas: tag
        tgf = font(SANS_BOLD, 20 * s)
        if variant == "mist":
            tw_ = tw(dr, tag, tgf) + 70 * s
            tab = (int(cx - tw_ / 2), int(T - 20 * s), int(cx + tw_ / 2), int(T + 22 * s))
            shadow(base, tab, int(21 * s), blur=10, alpha=110, dy=5)
            gold_fill(base, tab, int(21 * s), vertical=False)
            lay = Image.new("RGBA", base.size, (0, 0, 0, 0))
            inner = (tab[0] + int(4 * s), tab[1] + int(4 * s), tab[2] - int(4 * s), tab[3] - int(4 * s))
            ImageDraw.Draw(lay).rounded_rectangle(inner, radius=(inner[3] - inner[1]) // 2, fill=(*GREEN, 255))
            base.alpha_composite(lay)
            dr = ImageDraw.Draw(base)
            dr.text((cx - tw(dr, tag, tgf) / 2, (tab[1] + tab[3]) / 2 - tgf.size * 0.64), tag, font=tgf, fill=WHITE)
            sprig(base, cx - tw_ / 2 - 54 * s, (tab[1] + tab[3]) / 2, 90 * s, s, flip=True)
            sprig(base, cx + tw_ / 2 + 54 * s, (tab[1] + tab[3]) / 2, 90 * s, s)
            y += 46 * s
        elif variant == "crest":
            crest(base, cx, T - 26 * s, 40 * s, s)
            dr = ImageDraw.Draw(base)
            sprig(base, cx - 120 * s, T - 26 * s, 130 * s, s, flip=True)
            sprig(base, cx + 120 * s, T - 26 * s, 130 * s, s)
            cap_label(base, cx, T + 28 * s, tag, tgf, GOLD_DARK, s)
            y += 78 * s
        else:
            rb = ribbon(base, cx, T + 4 * s, tag, tgf, s)
            dr = ImageDraw.Draw(base)
            y += 52 * s
        y += 14 * s
        # --- hook (emas timbul + hijau)
        for i, ln in enumerate(hl):
            x = cx - tw(dr, ln, hf) / 2
            dr.text((x + 2 * s, y + 4 * s), ln, font=hf, fill=(*GOLD, 255))
            if variant == "sheen" and i == len(hl) - 1 and len(hl) > 1:
                gold_text(base, (x, y), ln, hf)
                dr = ImageDraw.Draw(base)
            else:
                dr.text((x, y), ln, font=hf, fill=GREEN_DEEP)
            y += hf.size * 1.05
        y += 10 * s
        # --- ornamen pemisah
        if variant == "crest":
            sparkle(dr, cx, y, 11 * s, (*GOLD, 255))
            for sg in (-1, 1):
                dr.line([(cx + sg * 22 * s, y), (cx + sg * 110 * s, y)], fill=(*GOLD, 255), width=max(1, int(2 * s)))
        else:
            dr.line([(cx - 90 * s, y), (cx - 12 * s, y)], fill=(*GOLD, 255), width=max(2, int(3 * s)))
            dr.line([(cx + 12 * s, y), (cx + 90 * s, y)], fill=(*GOLD, 255), width=max(2, int(3 * s)))
            dr.polygon([(cx, y - 7 * s), (cx + 7 * s, y), (cx, y + 7 * s), (cx - 7 * s, y)], fill=GOLD)
        y += 20 * s
        for ln in tl:
            dr.text((cx - tw(dr, ln, tf) / 2, y), ln, font=tf, fill=INK)
            y += tf.size * 1.18
        # --- statistik
        if n:
            sy = y + 34 * s
            x_left = W * 0.08
            box = (int(W * 0.05), int(sy - 12 * s), int(W * 0.95), int(sy + stat_h + 14 * s))
            lay = Image.new("RGBA", base.size, (0, 0, 0, 0))
            ld = ImageDraw.Draw(lay)
            if variant == "mist":
                ld.rounded_rectangle(box, radius=int(26 * s), fill=(255, 255, 255, 190), outline=(*GOLD, 255), width=max(2, int(2.5 * s)))
            elif variant == "crest":
                band = Image.new("RGBA", (W, box[3] - box[1]), (0, 0, 0, 0))
                bd = ImageDraw.Draw(band)
                for xx in range(W):
                    t = abs(xx / W - 0.5) * 2
                    bd.line([(xx, 0), (xx, band.height)], fill=(*CHAMPAGNE, int(150 * (1 - t ** 1.6))))
                lay.alpha_composite(band, (0, box[1]))
                ld.line([(W * 0.08, box[1]), (W * 0.92, box[1])], fill=(*GOLD, 220), width=max(1, int(2 * s)))
                ld.line([(W * 0.08, box[3]), (W * 0.92, box[3])], fill=(*GOLD, 220), width=max(1, int(2 * s)))
            else:
                ld.rounded_rectangle(box, radius=int((box[3] - box[1]) / 2), fill=(255, 255, 255, 170), outline=(*GOLD, 255), width=max(2, int(2.5 * s)))
            base.alpha_composite(lay)
            for i, st in enumerate(stats):
                xx = x_left + cw * i
                solid_badge(base, xx + 26 * s, sy + stat_h / 2, 25 * s, st.get("icon", "star"))
                dr = ImageDraw.Draw(base)
                dr.text((xx + 62 * s, sy), str(st["value"]), font=vf, fill=GREEN_DEEP)
                ly = sy + vf.size * 1.1
                for ln in ll[i]:
                    dr.text((xx + 62 * s, ly), ln, font=lf, fill=INK_SOFT)
                    ly += lf.size * 1.06
                if variant == "sheen" and i < n - 1:
                    dr.line([(xx + cw - 6 * s, sy + 4 * s), (xx + cw - 6 * s, sy + stat_h - 4 * s)], fill=(*GOLD, 200), width=max(1, int(2 * s)))
        # --- ornamen sudut & kilau
        dr = ImageDraw.Draw(base)
        if variant == "mist":
            corner_flourish(base, W * 0.03, T + 62 * s, 54 * s, s)
            corner_flourish(base, W * 0.97 - 54 * s, T + 62 * s, 54 * s, s, flip_x=True)
            for (px, py, r) in ((W * 0.09, T + 140 * s, 9 * s), (W * 0.92, T + 120 * s, 11 * s), (W * 0.86, T + 200 * s, 7 * s)):
                sparkle(dr, px, py, r, (*GOLD, 255))
        elif variant == "crest":
            for (px, py, r) in ((W * 0.07, T + 90 * s, 10 * s), (W * 0.93, T + 100 * s, 12 * s), (W * 0.12, T + 190 * s, 7 * s), (W * 0.88, T + 215 * s, 8 * s)):
                sparkle(dr, px, py, r, (*GOLD, 255))
        else:
            for (px, py, r) in ((W * 0.08, T + 100 * s, 10 * s), (W * 0.93, T + 130 * s, 12 * s)):
                sparkle(dr, px, py, r, (*GOLD, 255))
        # --- footer
        if card.get("footer"):
            if variant == "sheen":
                bh = int(54 * s)
                band = gold_gradient(W, bh, True)
                base.paste(band, (0, H - bh))
                swipe(base, s, card["footer"], GREEN_DEEP, (255, 250, 230))
            else:
                swipe(base, s, card["footer"], GREEN_DEEP, GOLD_DARK)

    return Plan(h, draw)


def draw_luxe_template(base, card, s):
    style = (card.get("style") or "mist").lower()
    variant = style if style in ("mist", "crest", "sheen") else "mist"
    return run_luxe(base, card, s, variant)
