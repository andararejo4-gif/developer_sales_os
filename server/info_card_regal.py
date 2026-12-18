"""REGAL: turunan Gold Mist (P) yang lebih pendek dan tipografinya mewah.
Font OFL di server/fonts: Playfair Display / Cinzel (judul), Cormorant Garamond (teks), Pinyon Script (tag).
Huruf bertekstur: gradasi vertikal, kontur emas, bayangan lembut, tracking huruf kapital. Adaptif (Plan/run)."""
import math
import os

from PIL import Image, ImageDraw, ImageFilter

from info_card import GOLD, GOLD_DARK, VALUE_FONT, font, paste_masked, tw
from info_card_bright import GREEN_DEEP, INK, INK_SOFT, read_hook, solid_badge
from info_card_full import Plan, fit_box, lines_for
from info_card_luxe import corner_flourish, luxe_panel, sparkle

FONT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fonts")
_CACHE = {}


def vfont(name, size, wght):
    """Font variabel (Pillow set_variation_by_axes); jatuh ke font sistem bila berkas tidak ada."""
    key = (name, int(size), wght)
    if key in _CACHE:
        return _CACHE[key]
    path = os.path.join(FONT_DIR, name)
    try:
        f = _CACHE[key] = _make(path, size, wght)
    except Exception:
        f = _CACHE[key] = font(VALUE_FONT, size)
    return f


def _make(path, size, wght):
    from PIL import ImageFont
    f = ImageFont.truetype(path, max(8, int(size)))
    if wght is not None:
        try:
            f.set_variation_by_axes([wght])
        except Exception:
            pass
    return f


PLAYFAIR = ("PlayfairDisplay[wght].ttf", 800)
CINZEL = ("Cinzel[wght].ttf", 800)
CORMORANT = ("CormorantGaramond[wght].ttf", 650)
SCRIPT_FILE = ("PinyonScript-Regular.ttf", None)


def mk(spec, size):
    return vfont(spec[0], size, spec[1])


def tracked_width(f, text, tr):
    return sum(f.getlength(ch) for ch in text) + tr * max(0, len(text) - 1)


def grad3(w, h, c0, c1, c2):
    g = Image.new("RGB", (w, h))
    d = ImageDraw.Draw(g)
    for y in range(h):
        t = y / max(1, h - 1)
        a, b, u = (c0, c1, t / 0.5) if t < 0.5 else (c1, c2, (t - 0.5) / 0.5)
        d.line([(0, y), (w, y)], fill=tuple(int(a[i] + (b[i] - a[i]) * u) for i in range(3)))
    return g


STYLES = {
    "green": dict(stops=((26, 150, 108), (10, 104, 76), (3, 62, 44)), edge=(214, 172, 82), shadow=0.5),
    "gold": dict(stops=((255, 226, 140), (222, 172, 66), (150, 100, 28)), edge=(116, 78, 18), shadow=0.55),
    "script": dict(stops=((252, 222, 128), (216, 164, 58), (150, 100, 28)), edge=(150, 104, 30), shadow=0.45),
}


def regal_text(base, x, y, text, f, tr, kind, s):
    """Huruf mewah bertekstur. (x, y) = kiri-atas teks."""
    st = STYLES[kind]
    d0 = ImageDraw.Draw(base)
    total = tracked_width(f, text, tr)
    pad = int(10 * s + f.size * 0.06)
    w, h = int(total) + pad * 2, int(f.size * 1.6) + pad
    sw = max(1, int(f.size * 0.02)) if st["edge"] else 0
    fill_m = Image.new("L", (w, h), 0)
    stroke_m = Image.new("L", (w, h), 0)
    fd, sd = ImageDraw.Draw(fill_m), ImageDraw.Draw(stroke_m)
    cx = pad
    for ch in text:
        fd.text((cx, pad // 2), ch, font=f, fill=255)
        sd.text((cx, pad // 2), ch, font=f, fill=255, stroke_width=sw)
        cx += f.getlength(ch) + tr
    ox, oy = int(x) - pad, int(y) - pad // 2
    shadow_m = stroke_m.filter(ImageFilter.GaussianBlur(max(2, 5 * s))).point(lambda v: int(v * st["shadow"]))
    paste_masked(base, Image.new("RGB", (w, h), (4, 40, 28)), shadow_m, (ox, oy + int(5 * s)))
    if st["edge"]:
        paste_masked(base, Image.new("RGB", (w, h), st["edge"]), stroke_m, (ox, oy))
    paste_masked(base, grad3(w, h, *st["stops"]), fill_m, (ox, oy))
    # kilau tipis di tepi atas huruf
    hi = Image.new("L", (w, h), 0)
    top_band = Image.new("L", (w, max(2, int(f.size * 0.16))), 255)
    hi.paste(top_band, (0, pad // 2 + int(f.size * 0.2)))
    from PIL import ImageChops
    paste_masked(base, Image.new("RGB", (w, h), (255, 244, 205)), ImageChops.multiply(ImageChops.multiply(fill_m, hi), Image.new("L", (w, h), 70)), (ox, oy))
    return total


def swipe_regal(base, s, text):
    W, H = base.size
    text = text.replace("→", "").strip()
    d = ImageDraw.Draw(base)
    f = mk(CINZEL, 17 * s)
    tr = 2.2 * s
    w = tracked_width(f, text, tr)
    cx, y = W / 2, H - 46 * s
    x = cx - w / 2
    for ch in text:
        d.text((x, y), ch, font=f, fill=GREEN_DEEP)
        x += f.getlength(ch) + tr
    for sg in (-1, 1):
        d.line([(cx + sg * (w / 2 + 24 * s), y + f.size * 0.62), (cx + sg * (w / 2 + 170 * s), y + f.size * 0.62)], fill=(*GOLD, 255), width=max(1, int(2 * s)))
        px = cx + sg * (w / 2 + 14 * s)
        d.polygon([(px, y + f.size * 0.62 - 5 * s), (px + 5 * s, y + f.size * 0.62), (px, y + f.size * 0.62 + 5 * s), (px - 5 * s, y + f.size * 0.62)], fill=GOLD)


def common_size(d, texts, spec, max_w, tr_em, start, floor):
    size = int(start)
    while size > floor:
        f = mk(spec, size)
        if all(tracked_width(f, t, tr_em * size) <= max_w for t in texts):
            return size
        size -= 1
    return int(floor)


def balanced(words, f, n, tr):
    import itertools
    m = len(words)
    n = max(1, min(n, m))
    best = None
    for cuts in itertools.combinations(range(1, m), n - 1):
        idx = (0,) + cuts + (m,)
        lines = [" ".join(words[idx[i]:idx[i + 1]]) for i in range(n)]
        score = max(tracked_width(f, ln, tr) for ln in lines)
        if best is None or score < best[0]:
            best = (score, lines)
    return best[1]


def run_regal(base, card, s, heading):
    W, H = base.size
    dm = ImageDraw.Draw(Image.new("RGBA", (8, 8)))
    max_h, min_h = H * 0.272, H * 0.17
    plan = None
    for k, with_stats in ((1.0, True), (0.92, True), (0.86, True), (0.86, False), (0.76, False), (0.66, False)):
        plan = plan_regal(card, s, W, H, k, dm, heading, with_stats)
        if plan.h <= max_h:
            break
    ph = max(plan.h, min_h)
    plan.draw(base, H - ph, ph - plan.h)
    return H - ph


def plan_regal(card, s, W, H, k, d, heading, with_stats):
    tag, hook, text, stats = read_hook(card)
    stats = stats if with_stats else []
    foot = 56 * s if card.get("footer") else 22 * s
    head_spec = PLAYFAIR if heading == "playfair" else CINZEL
    tr_em = 0.025 if heading == "playfair" else 0.05
    words = hook.upper().split() or ["-"]
    maxw = W * 0.86
    f100 = mk(head_spec, 100)
    lines = balanced(words, f100, 2 if len(words) > 2 else 1, tr_em * 100)
    hsize = common_size(d, lines, head_spec, maxw, tr_em, 66 * s * k, 24 * s)
    hf = mk(head_spec, hsize)
    htr = tr_em * hsize
    hook_h = len(lines) * hsize * 1.06
    tagf = mk(SCRIPT_FILE, 54 * s * k)
    tag_label = tag.capitalize() if tag.isupper() else tag
    tag_h = tagf.size * 0.95
    txf, txl = fit_box_regal(d, text, maxw, k, s)
    text_h = len(txl) * txf.size * 1.12
    n = len(stats)
    cw = W * 0.84 / max(1, n)
    stat_h = 58 * s if n else 0
    h = 30 * s + tag_h + hook_h + 12 * s + text_h + ((16 * s + stat_h + 14 * s) if n else 0) + foot

    def draw(base, T, extra):
        amp = 26 * s
        edge = lambda x: T + amp * (1 - math.sin(math.pi * x / W) ** 0.75)
        luxe_panel(base, T, edge, s, "mist")
        dr = ImageDraw.Draw(base)
        cx = W / 2
        y = T + 20 * s + extra * 0.4
        tw_ = tracked_width(tagf, tag_label, 0)
        regal_text(base, cx - tw_ / 2, y, tag_label, tagf, 0, "script", s)
        dr = ImageDraw.Draw(base)
        ly = y + tagf.size * 0.62
        for sg in (-1, 1):
            dr.line([(cx + sg * (tw_ / 2 + 26 * s), ly - 3 * s), (cx + sg * (tw_ / 2 + 150 * s), ly - 3 * s)], fill=(*GOLD, 255), width=max(1, int(2 * s)))
            dr.line([(cx + sg * (tw_ / 2 + 26 * s), ly + 3 * s), (cx + sg * (tw_ / 2 + 120 * s), ly + 3 * s)], fill=(*GOLD, 160), width=max(1, int(1.5 * s)))
            sparkle(dr, cx + sg * (tw_ / 2 + 16 * s), ly, 8 * s, (*GOLD, 255))
        y += tag_h
        for i, ln in enumerate(lines):
            lw = tracked_width(hf, ln, htr)
            regal_text(base, cx - lw / 2, y, ln, hf, htr, "green", s)
            y += hsize * 1.06
        y += 10 * s
        dr = ImageDraw.Draw(base)
        for ln in txl:
            dr.text((cx - tw(dr, ln, txf) / 2, y), ln, font=txf, fill=INK)
            y += txf.size * 1.12
        if n:
            sy = y + 16 * s
            box = (int(W * 0.06), int(sy), int(W * 0.94), int(sy + stat_h))
            lay = Image.new("RGBA", base.size, (0, 0, 0, 0))
            ImageDraw.Draw(lay).rounded_rectangle(box, radius=int(stat_h / 2), fill=(255, 255, 255, 205), outline=(*GOLD, 255), width=max(2, int(2.5 * s)))
            base.alpha_composite(lay)
            vf = mk(CINZEL, 28 * s * k)
            lf = mk(CORMORANT, 22 * s * k)
            for i, st in enumerate(stats):
                xx = W * 0.09 + cw * i
                solid_badge(base, xx + 22 * s, sy + stat_h / 2, 21 * s, st.get("icon", "star"))
                dr = ImageDraw.Draw(base)
                val = str(st["value"])
                lab = lines_for(dr, str(st.get("label", "")), lf, cw - 70 * s, 1)
                block = vf.size * 1.12 + lf.size * 1.0
                top = sy + (stat_h - block) / 2
                dr.text((xx + 54 * s, top), val, font=vf, fill=GREEN_DEEP)
                dr.text((xx + 54 * s, top + vf.size * 1.12), lab[0] if lab else "", font=lf, fill=INK_SOFT)
                if i < n - 1:
                    dr.line([(xx + cw - 8 * s, sy + 10 * s), (xx + cw - 8 * s, sy + stat_h - 10 * s)], fill=(*GOLD, 200), width=max(1, int(2 * s)))
        dr = ImageDraw.Draw(base)
        corner_flourish(base, W * 0.03, T + 52 * s, 44 * s, s)
        corner_flourish(base, W * 0.97 - 44 * s, T + 52 * s, 44 * s, s, flip_x=True)
        sparkle(dr, W * 0.92, T + 120 * s, 9 * s, (*GOLD, 255))
        sparkle(dr, W * 0.08, T + 150 * s, 7 * s, (*GOLD, 255))
        if card.get("footer"):
            swipe_regal(base, s, card["footer"])

    return Plan(h, draw)


def fit_box_regal(d, text, maxw, k, s):
    """Teks pendukung Cormorant: 1 baris (potong dengan elipsis bila perlu)."""
    if not text:
        return mk(CORMORANT, 20 * s), []
    size = int(30 * s * k)
    while size > 17 * s:
        f = mk(CORMORANT, size)
        if tw(d, text, f) <= maxw:
            return f, [text]
        size -= 1
    f = mk(CORMORANT, int(17 * s))
    return f, lines_for(d, text, f, maxw, 1)


def draw_regal_template(base, card, s):
    heading = "cinzel" if (card.get("style") or "").lower() == "cinzel" else "playfair"
    return run_regal(base, card, s, heading)
