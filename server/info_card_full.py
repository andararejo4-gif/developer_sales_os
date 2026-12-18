"""Template PENUH kompak: panel ±26% tinggi poster dari dasar (footer ala contoh brand).
Isi: 4 kolom ikon dari AI (dilengkapi default brand bila kurang), pil harga/kontak, garis geser.
Tepi atas panel berbeda per template: arch (gerbang), medallion (segel tengah), slant (atap miring)."""
import math

from PIL import Image, ImageDraw, ImageFilter

from info_card import (  # noqa: F401
    EMERALD, EMERALD_DEEP, GOLD, GOLD_LIGHT, IVORY, SANS, SANS_BOLD, SS, VALUE_FONT,
    clip_items, draw_icon_badge, fit, font, footer_line, gold_fill, gold_gradient, paste_masked,
    shadow, tw, wrap,
)

EMERALD_MID = (14, 74, 56)

BRAND_COLUMNS = [
    {"icon": "location", "title": "Lokasi Strategis", "sub": "di Pusat Kota Sukoharjo"},
    {"icon": "home", "title": "Desain Japandi", "sub": "Modern & Timeless"},
    {"icon": "shield", "title": "Keamanan 24 Jam", "sub": "Hidup Lebih Tenang"},
    {"icon": "building", "title": "Fasilitas Lengkap", "sub": "Untuk Keluarga Tercinta"},
]


def four_columns(items):
    """Pakai item AI dulu; lengkapi dengan keunggulan brand sampai 4 kolom."""
    cols = clip_items(items, 4)
    for b in BRAND_COLUMNS:
        if len(cols) >= 4:
            break
        if all(b["icon"] != c["icon"] for c in cols):
            cols.append(b)
    return cols[:4]


def bottom_mask(W, y0, H, edge_fn):
    h = H - y0
    pts = [(x * SS, (edge_fn(x) - y0) * SS) for x in range(0, W + 1, 3)]
    m = Image.new("L", (W * SS, h * SS), 0)
    ImageDraw.Draw(m).polygon(pts + [(W * SS, h * SS), (0, h * SS)], fill=255)
    return m.resize((W, h), Image.Resampling.LANCZOS)


def panel_fill(kind, W, h, base, y0):
    if kind == "glass":
        reg = base.crop((0, y0, W, y0 + h)).filter(ImageFilter.GaussianBlur(22))
        reg.alpha_composite(Image.new("RGBA", (W, h), (*EMERALD_DEEP, 205)))
        return reg
    g = Image.new("RGBA", (W, h))
    d = ImageDraw.Draw(g)
    for yy in range(h):
        t = yy / max(1, h - 1)
        d.line([(0, yy), (W, yy)], fill=(*[int(EMERALD_MID[c] + (EMERALD_DEEP[c] - EMERALD_MID[c]) * t) for c in range(3)], 246))
    return g


def gold_edge(base, y0, edge_fn, width_px, dy=0):
    W, H = base.size
    h = H - y0
    ln = Image.new("L", (W * SS, h * SS), 0)
    ImageDraw.Draw(ln).line([(x * SS, (edge_fn(x) + dy - y0) * SS) for x in range(0, W + 1, 3)], fill=255, width=max(1, int(width_px * SS)), joint="curve")
    ln = ln.resize((W, h), Image.Resampling.LANCZOS)
    paste_masked(base, gold_gradient(W, h, False), ln, (0, y0))


def paint_bottom_panel(base, y0, edge_fn, kind, s, gold_w=5, inner_line=False):
    W, H = base.size
    y0 = int(y0)
    h = H - y0
    mask = bottom_mask(W, y0, H, edge_fn)
    sh = Image.new("RGBA", (W, h), (0, 0, 0, 0))
    sh.putalpha(mask.point(lambda v: int(v * 0.6)))
    sh = sh.filter(ImageFilter.GaussianBlur(16 * s))
    base.alpha_composite(sh, (0, y0 - int(10 * s)))
    paste_masked(base, panel_fill(kind, W, h, base, y0), mask, (0, y0))
    gold_edge(base, y0, edge_fn, gold_w * s)
    if inner_line:
        gold_edge(base, y0, edge_fn, gold_w * s * 0.45, dy=9 * s)


def price_seal(base, hl, cx, cy, r, s):
    d = int(r * 2)
    x0, y0 = int(cx - r), int(cy - r)
    shadow(base, (x0, y0, x0 + d, y0 + d), int(r), blur=14, alpha=150, dy=8)
    disc = Image.new("L", (d * SS, d * SS), 0)
    ImageDraw.Draw(disc).ellipse((0, 0, d * SS - 1, d * SS - 1), fill=255)
    disc = disc.resize((d, d), Image.Resampling.LANCZOS)
    paste_masked(base, gold_gradient(d, d, True), disc, (x0, y0))
    pad = int(8 * s)
    inner = Image.new("L", (d * SS, d * SS), 0)
    ImageDraw.Draw(inner).ellipse((pad * SS, pad * SS, (d - pad) * SS, (d - pad) * SS), fill=255)
    paste_masked(base, Image.new("RGB", (d, d), EMERALD_DEEP), inner.resize((d, d), Image.Resampling.LANCZOS), (x0, y0))
    dr = ImageDraw.Draw(base)
    lab = str(hl.get("label", "")).upper()
    lf = font(SANS_BOLD, 15 * s)
    dr.text((cx - tw(dr, lab, lf) / 2, cy - r * 0.60), lab, font=lf, fill=GOLD_LIGHT)
    parts = str(hl.get("value", "")).split(" ")
    big, rest = parts[0], " ".join(parts[1:])
    vf = fit(dr, big, VALUE_FONT, r * 1.45, 54 * s, 24 * s)
    dr.text((cx - tw(dr, big, vf) / 2, cy - vf.size * 0.52), big, font=vf, fill=IVORY)
    if rest:
        rf = font(SANS_BOLD, 20 * s)
        dr.text((cx - tw(dr, rest, rf) / 2, cy + vf.size * 0.30), rest, font=rf, fill=GOLD_LIGHT)


def column_set(base, cols, centers, col_w, y, s):
    d = ImageDraw.Draw(base)
    for i, (it, cx) in enumerate(zip(cols, centers)):
        draw_icon_badge(base, cx, y + 25 * s, 25 * s, it["icon"])
        d = ImageDraw.Draw(base)
        tf, sf = font(SANS_BOLD, 21 * s), font(SANS, 16 * s)
        yy = y + 58 * s
        for ln in wrap(d, it["title"], tf, col_w - 8 * s, 2):
            d.text((cx - tw(d, ln, tf) / 2, yy), ln, font=tf, fill=IVORY)
            yy += tf.size
        for ln in wrap(d, it["sub"], sf, col_w - 8 * s, 2):
            d.text((cx - tw(d, ln, sf) / 2, yy + 2 * s), ln, font=sf, fill=(214, 224, 208))
            yy += sf.size


def dividers(base, centers, col_w, y, s):
    d = ImageDraw.Draw(base)
    for i in range(len(centers) - 1):
        xd = (centers[i] + centers[i + 1]) / 2
        d.line([(xd, y + 4 * s), (xd, y + 84 * s)], fill=(*GOLD, 150), width=max(1, int(2 * s)))


def cta_pill(base, y, card, s, with_price):
    W = base.size[0]
    hl = card.get("highlight") or {}
    ph = 68 * s
    pb = (int(W * 0.055), int(y), int(W * 0.945), int(y + ph))
    shadow(base, pb, int(ph / 2), blur=10, alpha=100, dy=5)
    gold_fill(base, pb, int(ph / 2))
    d = ImageDraw.Draw(base)
    contact = str(card.get("contact", "")).strip()
    note = str(hl.get("note", "")).strip()
    if with_price and hl.get("value"):
        lab = str(hl.get("label", "")).upper()
        lf = font(SANS_BOLD, 19 * s)
        cap = (pb[0] + int(7 * s), pb[1] + int(7 * s), pb[0] + int(7 * s) + int(tw(d, lab, lf) + 36 * s), pb[3] - int(7 * s))
        lay = Image.new("RGBA", base.size, (0, 0, 0, 0))
        ImageDraw.Draw(lay).rounded_rectangle(cap, radius=(cap[3] - cap[1]) // 2, fill=(*EMERALD_DEEP, 255))
        base.alpha_composite(lay)
        d = ImageDraw.Draw(base)
        d.text((cap[0] + 18 * s, (cap[1] + cap[3]) / 2 - lf.size * 0.62), lab, font=lf, fill=GOLD_LIGHT)
        vf = fit(d, str(hl["value"]), VALUE_FONT, (pb[2] - cap[2]) * 0.40, 46 * s, 24 * s)
        d.text((cap[2] + 16 * s, (pb[1] + pb[3]) / 2 - vf.size * 0.64), str(hl["value"]), font=vf, fill=EMERALD_DEEP)
        tail = " • ".join([t for t in [note, contact] if t])
        if tail:
            nx = cap[2] + 16 * s + tw(d, str(hl["value"]), vf) + 20 * s
            d.line([(nx - 10 * s, pb[1] + 16 * s), (nx - 10 * s, pb[3] - 16 * s)], fill=(*EMERALD_DEEP, 130), width=max(1, int(2 * s)))
            nf = fit(d, tail, SANS_BOLD, pb[2] - nx - 20 * s, 17 * s, 11 * s)
            lines = wrap(d, tail, nf, pb[2] - nx - 18 * s, 2)
            ty = (pb[1] + pb[3]) / 2 - len(lines) * (nf.size + 2 * s) / 2
            for ln in lines:
                d.text((nx, ty), ln, font=nf, fill=EMERALD_DEEP)
                ty += nf.size + 2 * s
    else:
        txt = " • ".join([t for t in [contact, note] if t])
        if txt:
            cf = fit(d, txt, SANS_BOLD, (pb[2] - pb[0]) - 56 * s, 26 * s, 14 * s)
            d.text(((W - tw(d, txt, cf)) / 2, (pb[1] + pb[3]) / 2 - cf.size * 0.64), txt, font=cf, fill=EMERALD_DEEP)


def even_centers(W, n=4):
    x0, x1 = W * 0.06, W * 0.94
    cw = (x1 - x0) / n
    return [x0 + cw * (i + 0.5) for i in range(n)], cw


def tpl_arch(base, card, s):
    """G: panel emerald, tepi atas melengkung seperti gerbang (tengah naik), 4 kolom + pil harga."""
    W, H = base.size
    T = H * 0.752
    amp = 40 * s
    edge = lambda x: T + amp * (1 - math.sin(math.pi * x / W) ** 0.8)
    paint_bottom_panel(base, T, edge, "emerald", s)
    pill_y = H - 134 * s
    cols_y = pill_y - 136 * s
    centers, cw = even_centers(W)
    column_set(base, four_columns(card.get("items")), centers, cw, cols_y, s)
    dividers(base, centers, cw, cols_y, s)
    cta_pill(base, pill_y, card, s, with_price=True)
    if card.get("footer"):
        footer_line(base, s, card["footer"])


def tpl_medallion(base, card, s):
    """H: panel emerald dengan garis emas ganda; segel harga bundar menimpa tepi di tengah, 2 kolom kiri + 2 kanan."""
    W, H = base.size
    T = H * 0.765
    bump = 20 * s
    edge = lambda x: T - bump * math.exp(-(((x - W / 2) / (125 * s)) ** 2))
    paint_bottom_panel(base, T - bump, edge, "emerald", s, gold_w=4.5, inner_line=True)
    hl = card.get("highlight") or {}
    pill_y = H - 134 * s
    cols_y = pill_y - 136 * s
    cw = W * 0.165
    centers = [W * 0.115, W * 0.29, W * 0.71, W * 0.885]
    column_set(base, four_columns(card.get("items")), centers, cw, cols_y, s)
    d = ImageDraw.Draw(base)
    for xd in (W * 0.2025, W * 0.7975):
        d.line([(xd, cols_y + 4 * s), (xd, cols_y + 84 * s)], fill=(*GOLD, 150), width=max(1, int(2 * s)))
    if hl.get("value"):
        price_seal(base, hl, W / 2, cols_y + 34 * s, 76 * s, s)
    cta_pill(base, pill_y, card, s, with_price=False)
    if card.get("footer"):
        footer_line(base, s, card["footer"])


def tpl_slant(base, card, s):
    """I: kaca emerald, tepi miring seperti atap miring brand (tinggi di kanan), 4 kolom + pil harga."""
    W, H = base.size
    T = H * 0.738
    slope = 62 * s
    edge = lambda x: T + slope * (1 - x / W)
    paint_bottom_panel(base, T, edge, "glass", s)
    pill_y = H - 134 * s
    cols_y = pill_y - 132 * s
    centers, cw = even_centers(W)
    column_set(base, four_columns(card.get("items")), centers, cw, cols_y, s)
    dividers(base, centers, cw, cols_y, s)
    cta_pill(base, pill_y, card, s, with_price=True)
    if card.get("footer"):
        footer_line(base, s, card["footer"])


# =====================================================================================
# TEMPLATE EDUKASI (TOFU): Fun Fact, Langkah/Ceklist, Mitos vs Fakta. Tetap kompak ±27% tinggi.
# =====================================================================================
DISPLAY = ["C:/Windows/Fonts/cambriab.ttf", "C:/Windows/Fonts/timesbd.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"]


def fit_lines(d, txt, paths, max_w, max_lines, start, min_size):
    """Ukuran font terbesar yang membuat teks muat dalam max_lines baris."""
    size = start
    while size > min_size:
        f = font(paths, size)
        if len(wrap(d, txt, f, max_w, 99)) <= max_lines:
            return f
        size -= 1
    return font(paths, min_size)


def tag_pill(base, cx, y, text, s, light=False):
    d = ImageDraw.Draw(base)
    f = font(SANS_BOLD, 19 * s)
    w = tw(d, text, f) + 44 * s
    box = (int(cx - w / 2), int(y), int(cx + w / 2), int(y + 38 * s))
    gold_fill(base, box, int(19 * s))
    d = ImageDraw.Draw(base)
    d.text((cx - tw(d, text, f) / 2, y + 8 * s), text, font=f, fill=EMERALD_DEEP)
    return box


# =====================================================================================
# MESIN ADAPTIF: ukur isi dulu (font nyata), perkecil bertahap, potong rapi, tinggi panel mengikuti isi.
# =====================================================================================
from collections import namedtuple

Plan = namedtuple("Plan", "h draw")


def lines_for(d, txt, f, max_w, max_lines):
    """Bungkus teks; bila melebihi max_lines, potong di kata terakhir dengan elipsis."""
    lines = wrap(d, txt, f, max_w, 99)
    if len(lines) <= max_lines:
        return lines
    out = lines[:max_lines]
    last = out[-1]
    while last and tw(d, last + "…", f) > max_w:
        last = last[:-1].rstrip()
    out[-1] = last + "…"
    return out


def fit_box(d, txt, paths, max_w, max_lines, start, min_size):
    """Font terbesar (start..min) yang membuat teks muat max_lines baris; kembalikan (font, baris)."""
    size = int(start)
    while size > min_size:
        f = font(paths, size)
        ls = wrap(d, txt, f, max_w, 99)
        if len(ls) <= max_lines:
            return f, ls
        size -= 1
    f = font(paths, min_size)
    return f, lines_for(d, txt, f, max_w, max_lines)


def common_font(d, texts, paths, max_w, max_lines, start, min_size):
    """Satu ukuran font bersama agar semua teks muat (tampilan seragam antar kolom)."""
    size = int(start)
    while size > min_size:
        f = font(paths, size)
        if all(len(wrap(d, t, f, max_w, 99)) <= max_lines for t in texts):
            return f
        size -= 1
    return font(paths, min_size)


def run_planner(base, card, s, planner):
    """Coba skala k dari besar ke kecil sampai panel <= 30% tinggi; tinggi akhir mengikuti isi (min 19%)."""
    W, H = base.size
    d = ImageDraw.Draw(Image.new("RGBA", (8, 8)))
    max_h, min_h = H * 0.30, H * 0.19
    plan = None
    for k in (1.0, 0.92, 0.84, 0.76, 0.68, 0.6):
        plan = planner(card, s, W, H, k, d)
        if plan.h <= max_h:
            break
    ph = max(plan.h, min_h)
    plan.draw(base, H - ph, ph - plan.h)
    if card.get("footer"):
        footer_line(base, s, card["footer"])
    return H - ph


def plan_fact(card, s, W, H, k, d):
    """J (Fun Fact) adaptif: jumlah baris kalimat 0-3, statistik 0-3, tag panjang/pendek, footer opsional."""
    fact = card.get("fact") or {}
    tag = str(fact.get("tag") or "FUN FACT").strip().upper()
    text = str(fact.get("text") or "").strip()
    stats = [st for st in (fact.get("stats") or [])[:3] if str(st.get("value", "")).strip()]
    foot = 74 * s if card.get("footer") else 30 * s
    maxw = W * 0.86
    if text:
        tf, lines = fit_box(d, text, DISPLAY, maxw, 3, 46 * s * k, 24 * s)
    else:
        tf, lines = font(DISPLAY, 24 * s), []
    text_h = len(lines) * tf.size * 1.12
    n = len(stats)
    cw = maxw / max(1, n)
    vf = lf = None
    llines = []
    stat_h = 0
    if n:
        vf = common_font(d, [str(st["value"]) for st in stats], VALUE_FONT, cw - 84 * s, 1, 38 * s * k, 20 * s)
        lf = common_font(d, [str(st.get("label", "")) for st in stats], SANS, cw - 74 * s, 2, 22 * s * k, 15 * s)
        llines = [lines_for(d, str(st.get("label", "")), lf, cw - 74 * s, 2) for st in stats]
        stat_h = max(50 * s, vf.size * 1.12 + max(len(x) for x in llines) * lf.size * 1.08 + 4 * s)
    h = 40 * s + text_h + ((24 * s + stat_h) if n else 0) + foot

    def draw(base, T, extra):
        paint_bottom_panel(base, T, lambda x: T, "emerald", s, gold_w=4.5, inner_line=True)
        dr = ImageDraw.Draw(base)
        tagf = font(SANS_BOLD, 21 * s)
        tab = (int(W * 0.06), int(T - 24 * s), int(W * 0.06 + tw(dr, tag, tagf) + 78 * s), int(T + 24 * s))
        shadow(base, tab, int(24 * s), blur=10, alpha=120, dy=5)
        gold_fill(base, tab, int(24 * s), vertical=False)
        draw_icon_badge(base, tab[0] + 27 * s, (tab[1] + tab[3]) / 2, 15 * s, "star", light=True, ring=False)
        dr = ImageDraw.Draw(base)
        dr.text((tab[0] + 50 * s, (tab[1] + tab[3]) / 2 - tagf.size * 0.64), tag, font=tagf, fill=EMERALD_DEEP)
        y = T + 40 * s + extra * 0.5
        for ln in lines:
            dr.text((W * 0.07, y), ln, font=tf, fill=IVORY)
            y += tf.size * 1.12
        if n:
            sy = y + 24 * s
            dr.line([(W * 0.07, sy - 12 * s), (W * 0.93, sy - 12 * s)], fill=(*GOLD, 120), width=max(1, int(2 * s)))
            for i, st in enumerate(stats):
                x = W * 0.07 + cw * i
                draw_icon_badge(base, x + 24 * s, sy + stat_h / 2 - 2 * s, 23 * s, st.get("icon", "star"))
                dr = ImageDraw.Draw(base)
                dr.text((x + 60 * s, sy), str(st["value"]), font=vf, fill=GOLD_LIGHT)
                ly = sy + vf.size * 1.12
                for ln in llines[i]:
                    dr.text((x + 60 * s, ly), ln, font=lf, fill=(214, 224, 208))
                    ly += lf.size * 1.08

    return Plan(h, draw)


def tpl_fact(base, card, s):
    return run_planner(base, card, s, plan_fact)


def tpl_steps(base, card, s):
    """K: garis waktu bernomor (langkah/ceklist) yang dihubungkan garis emas + pil ajakan."""
    W, H = base.size
    T = H * 0.725
    wave = 16 * s
    edge = lambda x: T + wave * math.sin(2 * math.pi * x / W)
    paint_bottom_panel(base, T - wave, edge, "emerald", s)
    steps = (card.get("steps") or [])[:4]
    tag = str(card.get("tag", "LANGKAH MUDAH")).upper()
    tag_pill(base, W / 2, T + wave + 16 * s, tag, s)
    n = max(1, len(steps))
    x0, x1 = W * 0.09, W * 0.91
    cw = (x1 - x0) / n
    cy = T + wave + 98 * s
    d = ImageDraw.Draw(base)
    if n > 1:
        d.line([(x0 + cw / 2, cy), (x1 - cw / 2, cy)], fill=(*GOLD, 200), width=max(2, int(3 * s)))
    for i, st in enumerate(steps):
        cx = x0 + cw * (i + 0.5)
        r = 28 * s
        shadow(base, (int(cx - r), int(cy - r), int(cx + r), int(cy + r)), int(r), blur=8, alpha=110, dy=4)
        gold_fill(base, (int(cx - r), int(cy - r), int(cx + r), int(cy + r)), int(r))
        d = ImageDraw.Draw(base)
        nf = font(VALUE_FONT, 34 * s)
        d.text((cx - tw(d, str(i + 1), nf) / 2, cy - nf.size * 0.64), str(i + 1), font=nf, fill=EMERALD_DEEP)
        tf, sf = font(SANS_BOLD, 21 * s), font(SANS, 16 * s)
        yy = cy + r + 12 * s
        for ln in wrap(d, str(st.get("title", "")), tf, cw - 12 * s, 2):
            d.text((cx - tw(d, ln, tf) / 2, yy), ln, font=tf, fill=IVORY)
            yy += tf.size
        for ln in wrap(d, str(st.get("sub", "")), sf, cw - 12 * s, 2):
            d.text((cx - tw(d, ln, sf) / 2, yy + 2 * s), ln, font=sf, fill=(214, 224, 208))
            yy += sf.size
    cta = str(card.get("cta", "")).strip()
    if cta:
        pb = (int(W * 0.18), int(H - 128 * s), int(W * 0.82), int(H - 128 * s + 56 * s))
        gold_fill(base, pb, int(28 * s))
        d = ImageDraw.Draw(base)
        cf = fit(d, cta, SANS_BOLD, (pb[2] - pb[0]) - 40 * s, 24 * s, 14 * s)
        d.text(((W - tw(d, cta, cf)) / 2, (pb[1] + pb[3]) / 2 - cf.size * 0.64), cta, font=cf, fill=EMERALD_DEEP)
    if card.get("footer"):
        footer_line(base, s, card["footer"])


def tpl_myth(base, card, s):
    """L: dua kartu 'MITOS' (redup) vs 'FAKTA' (emas) dengan segel VS di tengah."""
    W, H = base.size
    T = H * 0.72
    slope = 54 * s
    edge = lambda x: T + slope * (x / W)
    paint_bottom_panel(base, T, edge, "glass", s)
    myth = card.get("myth") or {}
    fact = card.get("truth") or {}
    top = T + slope + 22 * s
    bottom = H - 76 * s
    gap = 34 * s
    cw = (W * 0.88 - gap) / 2
    for i, (label, data, hot) in enumerate([("MITOS", myth, False), ("FAKTA", fact, True)]):
        x0 = W * 0.06 + i * (cw + gap)
        box = (int(x0), int(top), int(x0 + cw), int(bottom))
        shadow(base, box, int(26 * s), blur=12, alpha=110, dy=6)
        lay = Image.new("RGBA", base.size, (0, 0, 0, 0))
        fill = (*(EMERALD_MID if hot else (18, 38, 32)), 255 if hot else 235)
        ImageDraw.Draw(lay).rounded_rectangle(box, radius=int(26 * s), fill=fill)
        base.alpha_composite(lay)
        if hot:
            from info_card import gold_ring
            gold_ring(base, box, int(26 * s), max(2, int(3 * s)))
        d = ImageDraw.Draw(base)
        lf = font(SANS_BOLD, 21 * s)
        col = GOLD_LIGHT if hot else (176, 184, 170)
        d.text((box[0] + 22 * s, box[1] + 16 * s), label, font=lf, fill=col)
        d.line([(box[0] + 22 * s, box[1] + 50 * s), (box[0] + 74 * s, box[1] + 50 * s)], fill=col, width=max(2, int(3 * s)))
        txt = str(data.get("text", "")).strip()
        tf = fit_lines(d, txt, SANS_BOLD if hot else SANS, cw - 44 * s, 5, 34 * s, 16 * s)
        lines = wrap(d, txt, tf, cw - 44 * s, 5)
        y = box[1] + 64 * s
        for ln in lines:
            d.text((box[0] + 22 * s, y), ln, font=tf, fill=IVORY if hot else (190, 198, 186))
            if not hot:
                d.line([(box[0] + 22 * s, y + tf.size * 0.62), (box[0] + 22 * s + tw(d, ln, tf), y + tf.size * 0.62)], fill=(190, 198, 186, 150), width=max(1, int(2 * s)))
            y += tf.size + 4 * s
    cx, cy, r = W / 2, (top + bottom) / 2, 30 * s
    shadow(base, (int(cx - r), int(cy - r), int(cx + r), int(cy + r)), int(r), blur=8, alpha=130, dy=4)
    gold_fill(base, (int(cx - r), int(cy - r), int(cx + r), int(cy + r)), int(r))
    d = ImageDraw.Draw(base)
    vf = font(SANS_BOLD, 24 * s)
    d.text((cx - tw(d, "VS", vf) / 2, cy - vf.size * 0.64), "VS", font=vf, fill=EMERALD_DEEP)
    if card.get("footer"):
        footer_line(base, s, card["footer"])


def draw_full_template(base, card, s):
    style = (card.get("style") or "arch").lower()
    {
        "arch": tpl_arch, "medallion": tpl_medallion, "slant": tpl_slant,
        "fact": tpl_fact, "steps": tpl_steps, "myth": tpl_myth,
    }.get(style, tpl_arch)(base, card, s)
