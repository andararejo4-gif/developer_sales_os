"""Template CERAH (hijau segar + putih + emas, tanpa hitam) dengan HOOK besar. Semua adaptif.
Data: card["hook"] = {tag, hook, text, stats:[{icon,value,label}]}. Gaya: marble (putih), burst (hijau segar), split (kartu putih + hijau)."""
import math

from PIL import Image, ImageDraw

from info_card import (  # noqa: F401
    GOLD, GOLD_DARK, GOLD_LIGHT, SANS, SANS_BOLD, SS, VALUE_FONT, font, gold_fill, gold_gradient, icon_canvas,
    paste_masked, shadow, tw, wrap,
)
from info_card_full import (  # noqa: F401
    DISPLAY, Plan, bottom_mask, common_font, fit_box, gold_edge, lines_for,
)

GREEN = (14, 128, 92)
GREEN_LIGHT = (36, 170, 124)
GREEN_DEEP = (8, 92, 68)
WHITE = (255, 255, 255)
CREAM = (250, 246, 232)
INK = (46, 78, 64)
INK_SOFT = (88, 108, 98)


def grad_panel(base, y0, edge_fn, top_rgb, bot_rgb, s, gold_w=4.5, inner=True):
    W, H = base.size
    y0 = int(y0)
    h = H - y0
    mask = bottom_mask(W, y0, H, edge_fn)
    sh = Image.new("RGBA", (W, h), (0, 0, 0, 0))
    sh.putalpha(mask.point(lambda v: int(v * 0.42)))
    from PIL import ImageFilter
    sh = sh.filter(ImageFilter.GaussianBlur(16 * s))
    base.alpha_composite(sh, (0, y0 - int(10 * s)))
    g = Image.new("RGBA", (W, h))
    d = ImageDraw.Draw(g)
    for yy in range(h):
        t = yy / max(1, h - 1)
        d.line([(0, yy), (W, yy)], fill=(*[int(top_rgb[c] + (bot_rgb[c] - top_rgb[c]) * t) for c in range(3)], 252))
    paste_masked(base, g, mask, (0, y0))
    gold_edge(base, y0, edge_fn, gold_w * s)
    if inner:
        gold_edge(base, y0, edge_fn, gold_w * s * 0.42, dy=9 * s)


def solid_badge(base, cx, cy, r, kind, fill=GREEN):
    """Cakram hijau cerah berbingkai emas dengan ikon putih."""
    d = int(r * 2)
    x0, y0 = int(cx - r), int(cy - r)
    disc = Image.new("L", (d * SS, d * SS), 0)
    ImageDraw.Draw(disc).ellipse((0, 0, d * SS - 1, d * SS - 1), fill=255)
    disc = disc.resize((d, d), Image.Resampling.LANCZOS)
    paste_masked(base, gold_gradient(d, d, True), disc, (x0, y0))
    pad = max(2, int(d * 0.07))
    inner = Image.new("L", (d * SS, d * SS), 0)
    ImageDraw.Draw(inner).ellipse((pad * SS, pad * SS, (d - pad) * SS, (d - pad) * SS), fill=255)
    gimg = Image.new("RGB", (d, d))
    gd = ImageDraw.Draw(gimg)
    for yy in range(d):
        t = yy / max(1, d - 1)
        gd.line([(0, yy), (d, yy)], fill=tuple(int(GREEN_LIGHT[c] + (fill[c] - GREEN_LIGHT[c]) * t) for c in range(3)))
    paste_masked(base, gimg, inner.resize((d, d), Image.Resampling.LANCZOS), (x0, y0))
    ic = icon_canvas(kind, (255, 255, 255, 255)).resize((int(d * 0.54), int(d * 0.54)), Image.Resampling.LANCZOS)
    base.alpha_composite(ic, (int(cx - ic.width / 2), int(cy - ic.height / 2)))


def swipe(base, s, text, ink, line):
    W, H = base.size
    d = ImageDraw.Draw(base)
    f = font(SANS_BOLD, 19 * s)
    w = tw(d, text, f)
    cx, y = W / 2, H - 50 * s
    d.text((cx - w / 2, y), text, font=f, fill=ink)
    for sg in (-1, 1):
        d.line([(cx + sg * (w / 2 + 22 * s), y + f.size * 0.6), (cx + sg * (w / 2 + 170 * s), y + f.size * 0.6)], fill=(*line, 230), width=max(1, int(2 * s)))
        d.ellipse((cx + sg * (w / 2 + 12 * s) - 4 * s, y + f.size * 0.6 - 4 * s, cx + sg * (w / 2 + 12 * s) + 4 * s, y + f.size * 0.6 + 4 * s), fill=line)


def run_bright(base, card, s, planner):
    W, H = base.size
    d = ImageDraw.Draw(Image.new("RGBA", (8, 8)))
    max_h, min_h = H * 0.31, H * 0.20
    plan = None
    for k in (1.0, 0.92, 0.84, 0.76, 0.68, 0.6):
        plan = planner(card, s, W, H, k, d)
        if plan.h <= max_h:
            break
    ph = max(plan.h, min_h)
    plan.draw(base, H - ph, ph - plan.h)
    return H - ph


def read_hook(card):
    hk = card.get("hook") or {}
    stats = [st for st in (hk.get("stats") or [])[:3] if str(st.get("value", "")).strip()]
    return (
        str(hk.get("tag") or "TAHUKAH KAMU?").strip().upper(),
        str(hk.get("hook") or "").strip(),
        str(hk.get("text") or "").strip(),
        stats,
    )


def stat_fonts(d, stats, cw, k, s):
    vf = common_font(d, [str(x["value"]) for x in stats], VALUE_FONT, cw - 84 * s, 1, 38 * s * k, 20 * s)
    lf = common_font(d, [str(x.get("label", "")) for x in stats], SANS, cw - 74 * s, 2, 21 * s * k, 14 * s)
    ll = [lines_for(d, str(x.get("label", "")), lf, cw - 74 * s, 2) for x in stats]
    sh = max(54 * s, vf.size * 1.1 + max(len(z) for z in ll) * lf.size * 1.06 + 4 * s)
    return vf, lf, ll, sh


# ---------------------------------------------------------------- M: marble putih
def plan_marble(card, s, W, H, k, d):
    tag, hook, text, stats = read_hook(card)
    foot = 70 * s if card.get("footer") else 26 * s
    maxw = W * 0.84
    hf, hl = fit_box(d, hook.upper(), DISPLAY, maxw, 2, 64 * s * k, 30 * s) if hook else (font(DISPLAY, 30 * s), [])
    tf, tl = fit_box(d, text, SANS, maxw, 2, 25 * s * k, 16 * s) if text else (font(SANS, 16 * s), [])
    hook_h = len(hl) * hf.size * 1.06
    text_h = len(tl) * tf.size * 1.18
    n = len(stats)
    cw = W * 0.86 / max(1, n)
    vf = lf = None
    ll = []
    stat_h = 0
    if n:
        vf, lf, ll, stat_h = stat_fonts(d, stats, cw, k, s)
    h = 24 * s + 20 * s + hook_h + 24 * s + text_h + ((18 * s + stat_h) if n else 0) + foot

    def draw(base, T, extra):
        amp = 30 * s
        edge = lambda x: T + amp * (1 - math.sin(math.pi * x / W) ** 0.8)
        grad_panel(base, T - 0, edge, WHITE, CREAM, s)
        dr = ImageDraw.Draw(base)
        tgf = font(SANS_BOLD, 20 * s)
        tw_ = tw(dr, tag, tgf) + 70 * s
        tab = (int(W / 2 - tw_ / 2), int(T - 20 * s), int(W / 2 + tw_ / 2), int(T + 22 * s))
        shadow(base, tab, int(21 * s), blur=10, alpha=110, dy=5)
        gold_fill(base, tab, int(21 * s), vertical=False)
        inner = (tab[0] + int(4 * s), tab[1] + int(4 * s), tab[2] - int(4 * s), tab[3] - int(4 * s))
        lay = Image.new("RGBA", base.size, (0, 0, 0, 0))
        ImageDraw.Draw(lay).rounded_rectangle(inner, radius=(inner[3] - inner[1]) // 2, fill=(*GREEN, 255))
        base.alpha_composite(lay)
        dr = ImageDraw.Draw(base)
        dr.text((W / 2 - tw(dr, tag, tgf) / 2, (tab[1] + tab[3]) / 2 - tgf.size * 0.64), tag, font=tgf, fill=WHITE)
        y = T + 44 * s + extra * 0.5
        for ln in hl:
            dr.text((W / 2 - tw(dr, ln, hf) / 2, y), ln, font=hf, fill=GREEN_DEEP)
            y += hf.size * 1.06
        y += 8 * s
        dr.line([(W / 2 - 70 * s, y), (W / 2 - 10 * s, y)], fill=(*GOLD, 255), width=max(2, int(3 * s)))
        dr.line([(W / 2 + 10 * s, y), (W / 2 + 70 * s, y)], fill=(*GOLD, 255), width=max(2, int(3 * s)))
        dr.polygon([(W / 2, y - 6 * s), (W / 2 + 6 * s, y), (W / 2, y + 6 * s), (W / 2 - 6 * s, y)], fill=GOLD)
        y += 16 * s
        for ln in tl:
            dr.text((W / 2 - tw(dr, ln, tf) / 2, y), ln, font=tf, fill=INK)
            y += tf.size * 1.18
        if n:
            sy = y + 18 * s
            for i, st in enumerate(stats):
                x = W * 0.07 + cw * i
                solid_badge(base, x + 26 * s, sy + stat_h / 2, 25 * s, st.get("icon", "star"))
                dr = ImageDraw.Draw(base)
                dr.text((x + 62 * s, sy), str(st["value"]), font=vf, fill=GREEN_DEEP)
                ly = sy + vf.size * 1.1
                for ln in ll[i]:
                    dr.text((x + 62 * s, ly), ln, font=lf, fill=INK_SOFT)
                    ly += lf.size * 1.06
        if card.get("footer"):
            swipe(base, s, card["footer"], GREEN_DEEP, GOLD_DARK)

    return Plan(h, draw)


# ---------------------------------------------------------------- N: hijau segar
def plan_burst(card, s, W, H, k, d):
    tag, hook, text, stats = read_hook(card)
    foot = 70 * s if card.get("footer") else 26 * s
    maxw = W * 0.86
    hf, hl = fit_box(d, hook.upper(), DISPLAY, maxw, 2, 66 * s * k, 30 * s) if hook else (font(DISPLAY, 30 * s), [])
    tf, tl = fit_box(d, text, SANS, maxw, 2, 25 * s * k, 16 * s) if text else (font(SANS, 16 * s), [])
    hook_h = len(hl) * hf.size * 1.04
    text_h = len(tl) * tf.size * 1.18
    n = len(stats)
    gap = 14 * s
    pw = (W * 0.86 - gap * (n - 1)) / max(1, n)
    vf = lf = None
    ll = []
    pill_h = 0
    if n:
        vf = common_font(d, [str(x["value"]) for x in stats], VALUE_FONT, pw - 84 * s, 1, 34 * s * k, 18 * s)
        lf = common_font(d, [str(x.get("label", "")) for x in stats], SANS, pw - 76 * s, 1, 18 * s * k, 12 * s)
        ll = [lines_for(d, str(x.get("label", "")), lf, pw - 76 * s, 1) for x in stats]
        pill_h = max(62 * s, vf.size * 1.1 + lf.size * 1.2 + 14 * s)
    slope = 54 * s * k
    h = slope + 12 * s + 40 * s + 16 * s + hook_h + 10 * s + 8 * s + text_h + ((16 * s + pill_h) if n else 0) + foot

    def draw(base, T, extra):
        edge = lambda x: T + slope * (1 - x / W)
        grad_panel(base, T, edge, GREEN_LIGHT, GREEN, s)
        dr = ImageDraw.Draw(base)
        y = T + slope + 12 * s + extra * 0.4
        tgf = font(SANS_BOLD, 21 * s)
        bw = tw(dr, tag, tgf) + 56 * s
        rb = (int(W * 0.07), int(y), int(W * 0.07 + bw), int(y + 40 * s))
        shadow(base, rb, int(20 * s), blur=8, alpha=110, dy=4)
        gold_fill(base, rb, int(20 * s), vertical=False)
        dr = ImageDraw.Draw(base)
        dr.text((rb[0] + 28 * s, (rb[1] + rb[3]) / 2 - tgf.size * 0.64), tag, font=tgf, fill=GREEN_DEEP)
        y = rb[3] + 16 * s
        for ln in hl:
            dr.text((W * 0.07 + 2 * s, y + 3 * s), ln, font=hf, fill=(0, 60, 40, 110))
            dr.text((W * 0.07, y), ln, font=hf, fill=WHITE)
            y += hf.size * 1.04
        y += 6 * s
        gold_fill(base, (int(W * 0.07), int(y), int(W * 0.07 + 110 * s), int(y + 6 * s)), int(3 * s), vertical=False)
        y += 16 * s
        dr = ImageDraw.Draw(base)
        for ln in tl:
            dr.text((W * 0.07, y), ln, font=tf, fill=(240, 252, 244))
            y += tf.size * 1.18
        if n:
            py = y + 16 * s
            for i, st in enumerate(stats):
                x = W * 0.07 + (pw + gap) * i
                box = (int(x), int(py), int(x + pw), int(py + pill_h))
                shadow(base, box, int(pill_h / 2), blur=8, alpha=90, dy=4)
                lay = Image.new("RGBA", base.size, (0, 0, 0, 0))
                ImageDraw.Draw(lay).rounded_rectangle(box, radius=int(pill_h / 2), fill=(*WHITE, 246))
                base.alpha_composite(lay)
                solid_badge(base, box[0] + pill_h / 2, (box[1] + box[3]) / 2, pill_h / 2 - 7 * s, st.get("icon", "star"))
                dr = ImageDraw.Draw(base)
                tx = box[0] + pill_h + 4 * s
                block = vf.size * 1.1 + lf.size * 1.2
                ty = (box[1] + box[3]) / 2 - block / 2
                dr.text((tx, ty), str(st["value"]), font=vf, fill=GREEN_DEEP)
                dr.text((tx, ty + vf.size * 1.1), ll[i][0] if ll[i] else "", font=lf, fill=INK_SOFT)
        if card.get("footer"):
            swipe(base, s, card["footer"], WHITE, GOLD_LIGHT)

    return Plan(h, draw)


# ---------------------------------------------------------------- O: split kartu putih + hijau
def plan_split(card, s, W, H, k, d):
    tag, hook, text, stats = read_hook(card)
    foot = 70 * s if card.get("footer") else 26 * s
    has_big = bool(stats)
    left_w = W * 0.30 if has_big else 0
    rx = W * (0.05 + 0.30 + 0.035) if has_big else W * 0.07
    rw = W * 0.95 - rx - (0 if has_big else W * 0.02)
    hf, hl = fit_box(d, hook.upper(), DISPLAY, rw, 3, 56 * s * k, 26 * s) if hook else (font(DISPLAY, 26 * s), [])
    tf, tl = fit_box(d, text, SANS, rw, 3, 23 * s * k, 15 * s) if text else (font(SANS, 15 * s), [])
    hook_h = len(hl) * hf.size * 1.05
    text_h = len(tl) * tf.size * 1.18
    right_h = 30 * s + 8 * s + hook_h + 12 * s + text_h
    more = stats[1:3]
    big_vf = big_lf = None
    big_ll = []
    left_h = 0
    if has_big:
        big_vf = fit_box(d, str(stats[0]["value"]), VALUE_FONT, left_w - 28 * s, 1, 66 * s * k, 28 * s)[0]
        big_lf = common_font(d, [str(stats[0].get("label", ""))], SANS_BOLD, left_w - 28 * s, 2, 22 * s * k, 13 * s)
        big_ll = lines_for(d, str(stats[0].get("label", "")), big_lf, left_w - 28 * s, 2)
        left_h = 62 * s + big_vf.size * 1.1 + len(big_ll) * big_lf.size * 1.1 + 22 * s
    chips_h = 52 * s if more else 0
    block_h = max(left_h, right_h + (chips_h + 12 * s if more else 0))
    wave = 14 * s
    h = wave + 26 * s + block_h + foot

    def draw(base, T, extra):
        edge = lambda x: T + wave * (1 - math.cos(2 * math.pi * x / W)) / 2
        grad_panel(base, T, edge, GREEN_LIGHT, GREEN, s)
        top = T + wave + 22 * s + extra * 0.4
        dr = ImageDraw.Draw(base)
        if has_big:
            box = (int(W * 0.05), int(top), int(W * 0.05 + left_w), int(top + block_h))
            shadow(base, box, int(26 * s), blur=12, alpha=120, dy=6)
            card_img = Image.new("RGB", (box[2] - box[0], box[3] - box[1]))
            cd = ImageDraw.Draw(card_img)
            for yy in range(card_img.height):
                t = yy / max(1, card_img.height - 1)
                cd.line([(0, yy), (card_img.width, yy)], fill=tuple(int(WHITE[c] + (CREAM[c] - WHITE[c]) * t) for c in range(3)))
            from info_card import rr_mask, gold_ring
            paste_masked(base, card_img, rr_mask(card_img.size, int(26 * s)), (box[0], box[1]))
            gold_ring(base, box, int(26 * s), max(2, int(3.5 * s)))
            cx = (box[0] + box[2]) / 2
            off = (block_h - left_h) / 2
            solid_badge(base, cx, box[1] + off + 38 * s, 24 * s, stats[0].get("icon", "star"))
            dr = ImageDraw.Draw(base)
            vy = box[1] + off + 68 * s
            dr.text((cx - tw(dr, str(stats[0]["value"]), big_vf) / 2, vy), str(stats[0]["value"]), font=big_vf, fill=GREEN_DEEP)
            ly = vy + big_vf.size * 1.1
            for ln in big_ll:
                dr.text((cx - tw(dr, ln, big_lf) / 2, ly), ln, font=big_lf, fill=GOLD_DARK)
                ly += big_lf.size * 1.1
        y = top
        tgf = font(SANS_BOLD, 20 * s)
        dr.text((rx, y), tag, font=tgf, fill=(255, 238, 190))
        dr.line([(rx, y + tgf.size * 1.25), (rx + tw(dr, tag, tgf), y + tgf.size * 1.25)], fill=(*GOLD, 255), width=max(2, int(3 * s)))
        y += 40 * s
        for ln in hl:
            dr.text((rx + 2 * s, y + 3 * s), ln, font=hf, fill=(0, 60, 40, 110))
            dr.text((rx, y), ln, font=hf, fill=WHITE)
            y += hf.size * 1.05
        y += 10 * s
        for ln in tl:
            dr.text((rx, y), ln, font=tf, fill=(240, 252, 244))
            y += tf.size * 1.18
        if more:
            cx0 = rx
            cf = font(SANS_BOLD, 20 * s)
            y += 12 * s
            for st in more:
                label = f"{st['value']} {st.get('label', '')}".strip()
                w = tw(dr, label, cf) + 66 * s
                if cx0 + w > W * 0.95:
                    break
                box = (int(cx0), int(y), int(cx0 + w), int(y + 44 * s))
                lay = Image.new("RGBA", base.size, (0, 0, 0, 0))
                ImageDraw.Draw(lay).rounded_rectangle(box, radius=22 * s, fill=(*WHITE, 244))
                base.alpha_composite(lay)
                solid_badge(base, box[0] + 22 * s, (box[1] + box[3]) / 2, 15 * s, st.get("icon", "star"))
                dr = ImageDraw.Draw(base)
                dr.text((box[0] + 44 * s, (box[1] + box[3]) / 2 - cf.size * 0.62), label, font=cf, fill=GREEN_DEEP)
                cx0 += w + 12 * s
        if card.get("footer"):
            swipe(base, s, card["footer"], WHITE, GOLD_LIGHT)

    return Plan(h, draw)


def draw_bright_template(base, card, s):
    style = (card.get("style") or "marble").lower()
    planner = {"marble": plan_marble, "burst": plan_burst, "split": plan_split}.get(style, plan_marble)
    return run_bright(base, card, s, planner)
