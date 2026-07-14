"""Generate app logo PNG assets from a simple vector composition (Pillow)."""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
OUT_APP = ROOT / "src" / "assets" / "logo.png"
OUT_ICON = ROOT / "app-icon.png"
OUT_SRC_TAURI = ROOT / "src-tauri" / "icons" / "icon.png"


def rounded_rect_mask(size: int, radius: int) -> Image.Image:
    mask = Image.new("L", (size, size), 0)
    d = ImageDraw.Draw(mask)
    d.rounded_rectangle((0, 0, size - 1, size - 1), radius=radius, fill=255)
    return mask


def draw_logo(size: int = 1024) -> Image.Image:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # background gradient (azure -> sky)
    for y in range(size):
        t = y / (size - 1)
        r = int(11 + (79 - 11) * t)
        g = int(107 + (195 - 107) * t)
        b = int(203 + (247 - 203) * t)
        draw.line([(0, y), (size, y)], fill=(r, g, b, 255))

    s = size / 512.0
    # dual monitor frames
    stroke = max(2, int(14 * s))
    white = (255, 255, 255, 235)
    for box in [(92, 168, 240, 280), (272, 168, 420, 280)]:
        x0, y0, x1, y1 = [int(v * s) for v in box]
        r = int(16 * s)
        # outer stroke via multiple rounded rects
        for i in range(stroke):
            draw.rounded_rectangle(
                (x0 - i, y0 - i, x1 + i, y1 + i),
                radius=r + i,
                outline=white,
                width=1,
            )

    # sun
    cx, cy, rad = int(256 * s), int(214 * s), int(34 * s)
    sun = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sun)
    sd.ellipse((cx - rad, cy - rad, cx + rad, cy + rad), fill=(255, 255, 255, 255))
    sun = sun.filter(ImageFilter.GaussianBlur(radius=max(1, int(4 * s))))
    img = Image.alpha_composite(img, sun)
    draw = ImageDraw.Draw(img)
    draw.ellipse((cx - rad, cy - rad, cx + rad, cy + rad), fill=(255, 255, 255, 255))

    # horizon lines
    for y, alpha, w in [(300, 242, 14), (336, 115, 10), (366, 56, 8)]:
        yy = int(y * s)
        ww = max(2, int(w * s))
        x0 = int((118 if y == 300 else 148 if y == 336 else 176) * s)
        x1 = int((394 if y == 300 else 364 if y == 336 else 336) * s)
        draw.line([(x0, yy), (x1, yy)], fill=(255, 255, 255, alpha), width=ww)

    # apply rounded square mask for app icon look
    radius = int(size * 0.22)
    mask = rounded_rect_mask(size, radius)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(img, (0, 0), mask=mask)
    return out


def main() -> None:
    logo = draw_logo(1024)
    OUT_APP.parent.mkdir(parents=True, exist_ok=True)
    logo.save(OUT_APP, "PNG")
    logo.save(OUT_ICON, "PNG")
    print(f"wrote {OUT_APP}")
    print(f"wrote {OUT_ICON}")


if __name__ == "__main__":
    main()
