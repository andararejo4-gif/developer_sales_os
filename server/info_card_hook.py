"""Panel putih-emas (dasar Gold Mist) KOMPAK + tipografi hook sebagai bintang.
Tanpa kartu/pil untuk tag. Tiga gaya: script (script emas + hook rata-lebar), stack (hook menumpuk tebal + angka besar),
quest (tanda tanya emas raksasa + hook rata kiri). Adaptif: ukuran tiap baris dihitung agar mengisi lebar."""
import itertools
import math
import os

from PIL import Image, ImageDraw

from info_card import (  # noqa: F401
    GOLD, GOLD_DARK, GOLD_LIGHT, SANS, SANS_BOLD, VALUE_FONT, font, gold_gradient, gold_text, paste_masked, tw,
)
from info_card_bright import GREEN_DEEP, INK, INK_SOFT, WHITE, read_hook, solid_badge, swipe
from info_card_full import DISPLAY, Plan, fit_box, lines_for
from info_card_luxe import corner_flourish, luxe_panel, sparkle, sprig

SCRIPT = ["C:/Windows/Fonts/segoescb.ttf", "C:/Windows/Fonts/segoesc.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSerif-BoldItalic.ttf"]
IMPACT = ["C:/Windows/Fonts/impact.ttf", "C:/Windows/Fonts/ARIALNB.TTF", "C:/Windows/Fonts/arialnb.ttf"] + DISPLAY


def balanced(d, words, f, n):
    """Pecah kata menjadi n baris dengan lebar terlebar sekecil mungkin (baris seimbang)."""
    m = len(words)
    n = max(1, min(n, m))
    best = None
    for cuts in itertools.combinations(range(1, m), n - 1):
        idx = (0,) + cuts + (m,)
        lines = [" ".join(words[idx[i]:idx[i + 1]]) for i in range(n)]
        score = max(tw(d, ln, f) for ln in lines)
        if best is None or score < best[0]:
            best = (score, lines)
    return best[1]


def justified_sizes(d, lines, paths, maxw, cap, floor, budget_h):
    """Ukuran tiap baris agar lebarnya mengisi maxw (gaya poster); total tinggi dibatasi budget_h."""
    f100 = font(paths, 100)
    sizes = [max(floor, min(cap, maxw / max(1, tw(d, ln, f100)) * 100)) for ln in lines]
    total = sum(sizes) * 1.0
    if total > budget_h:
        sizes = [sz * budget_h / total for sz in sizes]
    return sizes


def strong_gold_text(base, xy, txt, f):
    """Emas pekat berkontur tipis agar tetap tegas di atas awan emas / krem."""
    d0 = ImageDraw.Draw(base)
    w, h = int(tw(d0, txt, f)) + 12, int(f.size * 1.5)
    stroke = max(2, int(f.size * 0.03))
    edge = Image.new("L", (w, h), 0)
    ImageDraw.Draw(edge).text((6, 0), txt, font=f, fill=255, stroke_width=stroke, stroke_fill=255)
    paste_masked(base, Image.new("RGB", (w, h), (126, 88, 24)), edge, (int(xy[0]) - 4, int(xy[1])))
    fill = Image.new("L", (w, h), 0)
    ImageDraw.Draw(fill).text((6, 0), txt, font=f, fill=255)
    grad = Image.new("RGB", (w, h))
    gd = ImageDraw.Draw(grad)
    for yy in range(h):
        t = yy / max(1, h - 1)
        col = tuple(int((236, 190, 84)[c] + ((158, 108, 30)[c] - (236, 190, 84)[c]) * t) for c in range(3))
        gd.line([(0, yy), (w, yy)], fill=col)
    paste_masked(base, grad, fill, (int(xy[0]) - 4, int(xy[1])))


def gold_glyph(base, xy, txt, f, alpha):
    d0 = ImageDraw.Draw(base)
    w, h = int(tw(d0, txt, f)) + 8, int(f.size * 1.4)
    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).text((4, 0), txt, font=f, fill=255)
    mask = mask.point(lambda v: int(v * alpha))
    paste_masked(base, gold_gradient(w, h, True), mask, (int(xy[0]), int(xy[1])))


def inline_stats(base, stats, y, W, s, vf, lf, ll, cw, x0):
    d = ImageDraw.Draw(base)
    for i, st in enumerate(stats):
        x = x0 + cw * i
        solid_badge(base, x + 22 * s, y + 24 * s, 21 * s, st.get("icon", "star"))
        d = ImageDraw.Draw(base)
        d.text((x + 52 * s, y), str(st["value"]), font=vf, fill=GREEN_DEEP)
        d.text((x + 52 * s, y + vf.size * 1.05), ll[i][0] if ll[i] else "", font=lf, fill=INK_SOFT)
        if i < len(stats) - 1:
            d.line([(x + cw - 10 * s, y + 4 * s), (x + cw - 10 * s, y + 46 * s)], fill=(*GOLD, 200), width=max(1, int(2 * s)))


def run_hook(base, card, s, variant):
    W, H = base.size
    dm = ImageDraw.Draw(Image.new("RGBA", (8, 8)))
    max_h, min_h = H * 0.275, H * 0.19
    plan = None
    for k, with_stats in ((1.0, True), (0.92, True), (0.84, True), (0.84, False), (0.74, False), (0.64, False)):
        plan = plan_hook(card, s, W, H, k, dm, variant, with_stats)
        if plan.h <= max_h:
            break
    ph = max(plan.h, min_h)
    plan.draw(base, H - ph, ph - plan.h)
    return H - ph


def plan_hook(card, s, W, H, k, d, variant, with_stats):
    tag, hook, text, stats = read_hook(card)
    stats = stats if with_stats else []
    foot = 62 * s if card.get("footer") else 24 * s
    words = hook.upper().split() or ["-"]
    n = len(stats)
    cw = W * 0.86 / max(1, n)
    vf = lf = None
    ll = []
    if n:
        from info_card_full import common_font
        vf = common_font(d, [str(x["value"]) for x in stats], VALUE_FONT, cw - 70 * s, 1, 30 * s * k, 18 * s)
        lf = common_font(d, [str(x.get("label", "")) for x in stats], SANS, cw - 62 * s, 1, 18 * s * k, 12 * s)
        ll = [lines_for(d, str(x.get("label", "")), lf, cw - 62 * s, 1) for x in stats]
    stats_h = (14 * s + 50 * s) if n else 0

    if variant == "script":
        maxw = W * 0.88
        lines = balanced(d, words, font(DISPLAY, 100), 2 if len(words) > 2 else 1)
        sizes = justified_sizes(d, lines, DISPLAY, maxw, 88 * s * k, 30 * s, 156 * s * k)
        hook_h = sum(sizes) * 1.0
        tag_f = font(SCRIPT, 46 * s * k)
        tag_h = tag_f.size * 1.15
        tf, tl = fit_box(d, text, SANS, W * 0.84, 2, 24 * s * k, 15 * s) if text else (font(SANS, 15 * s), [])
        text_h = len(tl) * tf.size * 1.16
        h = 30 * s + tag_h + hook_h + 12 * s + text_h + stats_h + foot

        def draw(base, T, extra):
            amp = 30 * s
            edge = lambda x: T + amp * (1 - math.sin(math.pi * x / W) ** 0.75)
            luxe_panel(base, T, edge, s, "mist")
            dr = ImageDraw.Draw(base)
            cx = W / 2
            y = T + 22 * s + extra * 0.4
            tw_ = tw(dr, tag.capitalize() if tag.isupper() else tag, tag_f)
            label = tag.capitalize() if tag.isupper() else tag
            strong_gold_text(base, (cx - tw_ / 2, y), label, tag_f)
            for sg in (-1, 1):
                dr.line([(cx + sg * (tw_ / 2 + 22 * s), y + tag_f.size * 0.72), (cx + sg * (tw_ / 2 + 120 * s), y + tag_f.size * 0.72)], fill=(*GOLD, 255), width=max(2, int(3 * s)))
                sparkle(dr, cx + sg * (tw_ / 2 + 12 * s), y + tag_f.size * 0.72, 8 * s, (*GOLD, 255))
            y += tag_h
            dr = ImageDraw.Draw(base)
            for i, (ln, sz) in enumerate(zip(lines, sizes)):
                f = font(DISPLAY, sz)
                x = cx - tw(dr, ln, f) / 2
                if i == len(lines) - 1 and len(lines) > 1:
                    strong_gold_text(base, (x, y - sz * 0.06), ln, f)
                    dr = ImageDraw.Draw(base)
                else:
                    dr.text((x + 2 * s, y + 3 * s), ln, font=f, fill=(*GOLD, 255))
                    dr.text((x, y), ln, font=f, fill=GREEN_DEEP)
                y += sz * 1.0
            y += 12 * s
            for ln in tl:
                dr.text((cx - tw(dr, ln, tf) / 2, y), ln, font=tf, fill=INK)
                y += tf.size * 1.16
            if n:
                inline_stats(base, stats, y + 14 * s, W, s, vf, lf, ll, cw, W * 0.07)
            corner_flourish(base, W * 0.03, T + 54 * s, 46 * s, s)
            corner_flourish(base, W * 0.97 - 46 * s, T + 54 * s, 46 * s, s, flip_x=True)
            sparkle(dr, W * 0.92, T + 150 * s, 10 * s, (*GOLD, 255))
            sparkle(dr, W * 0.08, T + 190 * s, 8 * s, (*GOLD, 255))
            if card.get("footer"):
                swipe(base, s, card["footer"], GREEN_DEEP, GOLD_DARK)

        return Plan(h, draw)

    if variant == "stack":
        colw = W * 0.60
        big = stats[0] if stats else None
        lines = balanced(d, words, font(IMPACT, 100), 3 if len(words) >= 5 else (2 if len(words) > 1 else 1))
        sizes = justified_sizes(d, lines, IMPACT, colw, 96 * s * k, 28 * s, 190 * s * k)
        hook_h = sum(sizes) * 0.98
        tf, tl = fit_box(d, text, SANS, colw, 2, 22 * s * k, 14 * s) if text else (font(SANS, 14 * s), [])
        text_h = len(tl) * tf.size * 1.16
        tag_f = font(SANS_BOLD, 20 * s * k)
        h = 28 * s + 30 * s + hook_h + 12 * s + text_h + foot
        side_stats = stats[1:3] if big else []

        def draw(base, T, extra):
            amp = 26 * s
            edge = lambda x: T + amp * (1 - math.sin(math.pi * x / W) ** 0.75)
            luxe_panel(base, T, edge, s, "mist")
            dr = ImageDraw.Draw(base)
            x0 = W * 0.07
            y = T + 24 * s + extra * 0.4
            dr.line([(x0, y + tag_f.size * 0.6), (x0 + 38 * s, y + tag_f.size * 0.6)], fill=(*GOLD, 255), width=max(2, int(3 * s)))
            dr.text((x0 + 50 * s, y), tag, font=tag_f, fill=GOLD_DARK)
            y += 34 * s
            for i, (ln, sz) in enumerate(zip(lines, sizes)):
                f = font(IMPACT, sz)
                if i == 1 and len(lines) > 1:
                    strong_gold_text(base, (x0, y - sz * 0.08), ln, f)
                    dr = ImageDraw.Draw(base)
                else:
                    dr.text((x0 + 2 * s, y + 2 * s), ln, font=f, fill=(*GOLD_LIGHT, 255))
                    dr.text((x0, y), ln, font=f, fill=GREEN_DEEP)
                y += sz * 0.98
            y += 10 * s
            for ln in tl:
                dr.text((x0, y), ln, font=tf, fill=INK)
                y += tf.size * 1.16
            if big:
                rx0, rx1 = W * 0.69, W * 0.95
                dr.line([(rx0 - 14 * s, T + 40 * s), (rx0 - 14 * s, H - 76 * s)], fill=(*GOLD, 220), width=max(2, int(3 * s)))
                bf = font(VALUE_FONT, 100)
                bs = min(92 * s * k, (rx1 - rx0) / max(1, tw(dr, str(big["value"]), bf)) * 100)
                bf = font(VALUE_FONT, bs)
                cxr = (rx0 + rx1) / 2
                vy = T + 56 * s
                solid_badge(base, cxr, vy, 24 * s, big.get("icon", "star"))
                strong_gold_text(base, (cxr - tw(dr, str(big["value"]), bf) / 2, vy + 30 * s), str(big["value"]), bf)
                dr = ImageDraw.Draw(base)
                lab = str(big.get("label", "")).upper()
                lfont = font(SANS_BOLD, 19 * s)
                ly = vy + 30 * s + bf.size * 1.12
                for ln in lines_for(dr, lab, lfont, rx1 - rx0, 2):
                    dr.text((cxr - tw(dr, ln, lfont) / 2, ly), ln, font=lfont, fill=GREEN_DEEP)
                    ly += lfont.size * 1.15
            sparkle(dr, W * 0.60, T + 36 * s, 9 * s, (*GOLD, 255))
            if card.get("footer"):
                swipe(base, s, card["footer"], GREEN_DEEP, GOLD_DARK)

        return Plan(h, draw)

    # quest
    colw = W * 0.66
    lines = balanced(d, words, font(DISPLAY, 100), 2 if len(words) > 2 else 1)
    sizes = justified_sizes(d, lines, DISPLAY, colw, 80 * s * k, 28 * s, 150 * s * k)
    hook_h = sum(sizes) * 1.0
    tf, tl = fit_box(d, text, SANS, W * 0.84, 2, 24 * s * k, 15 * s) if text else (font(SANS, 15 * s), [])
    text_h = len(tl) * tf.size * 1.16
    tag_f = font(SANS_BOLD, 22 * s * k)
    h = 26 * s + 36 * s + hook_h + 12 * s + text_h + stats_h + foot

    def draw(base, T, extra):
        amp = 30 * s
        edge = lambda x: T + amp * (1 - math.sin(math.pi * x / W) ** 0.75)
        luxe_panel(base, T, edge, s, "mist")
        ph = H - T
        glyph = "?" if "?" in tag else "!"
        gf = font(DISPLAY, ph * 1.05)
        gold_glyph(base, (W - tw(ImageDraw.Draw(base), glyph, gf) - W * 0.03, T - ph * 0.10), glyph, gf, 0.78)
        dr = ImageDraw.Draw(base)
        x0 = W * 0.07
        y = T + 26 * s + extra * 0.4
        label = tag.rstrip("?!").strip() or tag
        dr.text((x0, y), label, font=tag_f, fill=GOLD_DARK)
        dr.line([(x0 + tw(dr, label, tag_f) + 14 * s, y + tag_f.size * 0.6), (x0 + tw(dr, label, tag_f) + 110 * s, y + tag_f.size * 0.6)], fill=(*GOLD, 255), width=max(2, int(3 * s)))
        y += 38 * s
        for ln, sz in zip(lines, sizes):
            f = font(DISPLAY, sz)
            dr.text((x0 + 2 * s, y + 3 * s), ln, font=f, fill=(*GOLD, 255))
            dr.text((x0, y), ln, font=f, fill=GREEN_DEEP)
            y += sz * 1.0
        y += 12 * s
        for ln in tl:
            dr.text((x0, y), ln, font=tf, fill=INK)
            y += tf.size * 1.16
        if n:
            inline_stats(base, stats, y + 14 * s, W, s, vf, lf, ll, cw, W * 0.07)
        sparkle(dr, W * 0.55, T + 44 * s, 9 * s, (*GOLD, 255))
        if card.get("footer"):
            swipe(base, s, card["footer"], GREEN_DEEP, GOLD_DARK)

    return Plan(h, draw)


def draw_hook_template(base, card, s):
    style = (card.get("style") or "script").lower()
    variant = style if style in ("script", "stack", "quest") else "script"
    return run_hook(base, card, s, variant)
