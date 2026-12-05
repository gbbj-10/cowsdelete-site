"""작업 마무리 지도 — 맨 위 제목, 아래로 열(단계).
사용: python3 colmap.py out.png '제목' '열1|항목a|항목b' '열2|항목c' …
필요: Pillow (pip install pillow). 한글 글꼴은 아래 FONT_PATHS 에서 처음 찾은 것을 쓴다."""
import os, sys
from PIL import Image, ImageDraw, ImageFont

FONT_PATHS = [
    "/usr/share/fonts/opentype/noto/NotoSansCJK-{w}.ttc",            # 리눅스 (fonts-noto-cjk)
    "/System/Library/Fonts/AppleSDGothicNeo.ttc",                     # macOS
    "C:/Windows/Fonts/malgunbd.ttf",                                  # Windows 맑은 고딕 굵게
    "C:/Windows/Fonts/malgun.ttf",
]


def F(sz, w="Bold"):
    for p in FONT_PATHS:
        p = p.format(w=w)
        if p and os.path.exists(p):
            return ImageFont.truetype(p, sz, index=1) if p.endswith(".ttc") and "Noto" in p else ImageFont.truetype(p, sz)
    return ImageFont.load_default()


COLS = ["#ffd43b", "#58e08f", "#ff8a5b", "#6a8fd6", "#c77dff", "#8ecae6"]


def hexc(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def main(argv):
    if len(argv) < 4:
        print(__doc__)
        return 2
    out, title, *cols = argv[1:]
    cols = [c.split("|") for c in cols]
    n = len(cols); cw = 260; gap = 22; pad = 40
    W = max(900, pad * 2 + n * cw + (n - 1) * gap)
    rows = max(len(c) - 1 for c in cols)
    H = 222 + rows * 62 + 30
    im = Image.new("RGB", (W, H), (13, 17, 24)); d = ImageDraw.Draw(im)
    tw = d.textlength(title, font=F(34)); d.text(((W - tw) / 2, 42), title, font=F(34), fill=(236, 239, 244))
    d.line((pad, 112, W - pad, 112), fill=(40, 48, 64), width=2)
    x0 = (W - (n * cw + (n - 1) * gap)) / 2
    for i, c in enumerate(cols):
        col = hexc(COLS[i % len(COLS)]); x = x0 + i * (cw + gap)
        d.rounded_rectangle((x, 140, x + cw, 196), 28, fill=col)
        t = c[0]; w = d.textlength(t, font=F(22)); d.text((x + (cw - w) / 2, 152), t, font=F(22), fill=(13, 17, 24))
        d.line((x + cw / 2, 196, x + cw / 2, 196 + len(c[1:]) * 62 - 20), fill=col, width=2)
        for j, it in enumerate(c[1:]):
            y = 222 + j * 62
            d.rounded_rectangle((x + 10, y, x + cw - 10, y + 44), 22, fill=(24, 34, 58), outline=col, width=2)
            f = F(17); w = d.textlength(it, font=f)
            while w > cw - 40 and f.size > 12:
                f = F(f.size - 1); w = d.textlength(it, font=f)
            d.text((x + (cw - w) / 2, y + 10), it, font=f, fill=(236, 239, 244))
    im.save(out); print(out, im.size)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
