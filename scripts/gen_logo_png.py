"""Generate a clean app logo PNG (Pillow)."""
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT_APP = ROOT / "src" / "assets" / "logo.png"
OUT_ICON = ROOT / "app-icon.png"


def rounded_rect_mask(size: int, radius: int) -> Image.Image:
    mask = Image.new("L", (size, size), 0)
    d = ImageDraw.Draw(mask)
    d.rounded_rectangle((0, 0, size - 1, size - 1), radius=radius, fill=255)
    return mask


def draw_logo(size: int = 1024) -> Image.Image:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # azure gradient background
    for y in range(size):
        t = y / max(size - 1, 1)
        r = int(11 + (79 - 11) * t)
        g = int(107 + (195 - 107) * t)
        b = int(203 + (247 - 203) * t)
        draw.line([(0, y), (size, y)], fill=(r, g, b, 255))

    s = size / 512.0
    white = (255, 255, 255, 255)
    soft = (255, 255, 255, 200)
    faint = (255, 255, 255, 110)

    stroke = max(3, int(12 * s))
    radius = max(4, int(18 * s))

    def frame(x0: float, y0: float, x1: float, y1: float) -> None:
        box = (int(x0 * s), int(y0 * s), int(x1 * s), int(y1 * s))
        draw.rounded_rectangle(box, radius=radius, outline=white, width=stroke)

    # dual monitors
    frame(98, 176, 236, 286)
    frame(276, 176, 414, 286)

    # sun between monitors
    cx, cy = int(256 * s), int(220 * s)
    rad = int(28 * s)
    draw.ellipse((cx - rad, cy - rad, cx + rad, cy + rad), fill=white)

    # horizon bar under monitors
    y = int(312 * s)
    x0, x1 = int(120 * s), int(392 * s)
    h = max(3, int(10 * s))
    draw.rounded_rectangle((x0, y, x1, y + h), radius=h // 2, fill=soft)

    # secondary horizon lines
    y2 = int(342 * s)
    draw.rounded_rectangle(
        (int(156 * s), y2, int(356 * s), y2 + max(2, int(6 * s))),
        radius=2,
        fill=faint,
    )
    y3 = int(366 * s)
    draw.rounded_rectangle(
        (int(184 * s), y3, int(328 * s), y3 + max(2, int(5 * s))),
        radius=2,
        fill=(255, 255, 255, 70),
    )

    # rounded app-icon mask
    mask = rounded_rect_mask(size, int(size * 0.22))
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
