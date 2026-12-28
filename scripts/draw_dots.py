"""Draw the homepage's dot artwork: Adam's portrait, the agent film, and the funding figure.

Needs Pillow, fonttools, and brotli. Rerun it after changing the portrait, the film
poster, or the funding figure, and keep FUNDED_APPLICATIONS equal to the homepage copy.
"""

import math
from collections import defaultdict
from collections.abc import Iterator
from io import BytesIO
from pathlib import Path

from fontTools.ttLib import TTFont
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont, ImageOps

ASSETS = Path(__file__).resolve().parent.parent / 'assets'
BLUE = '#1b36f5'
FIGURE = '$119.6M'
FILM_BACKGROUND = (9, 17, 30)
# The poster has a date and token count burned into this corner.
FILM_COUNTER = (0, 530, 620, 720)
FILM_SPACING = 4.5
FUNDED_APPLICATIONS = 1087
PORTRAIT_CROP = (46, 0, 586, 540)
PORTRAIT_SIZE = 1000
PORTRAIT_SPACING = 9.6

Dot = tuple[float, float, float]


def hex_grid(width: float, height: float, spacing: float) -> Iterator[tuple[float, float]]:
    row_height = spacing * math.sqrt(3) / 2

    for row in range(int(height / row_height) + 1):
        offset = spacing / 2 if row % 2 else 0

        for column in range(int(width / spacing) + 1):
            yield column * spacing + offset, row * row_height


def write_dots(path: Path, width: int, height: int, dots: list[Dot]) -> None:
    """Save dots as round-capped, zero-length strokes, which is a fifth the size of circles."""
    strokes = defaultdict(list)

    for x, y, radius in dots:
        strokes[round(radius * 2, 1)].append(f'M{x:.1f} {y:.1f}h0')

    paths = ''.join(
        f'<path stroke-width="{diameter}" d="{"".join(moves)}"/>' for diameter, moves in sorted(strokes.items())
    )
    path.write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" width="{width}" height="{height}">'
        f'<g fill="none" stroke="{BLUE}" stroke-linecap="round">{paths}</g></svg>\n'
    )
    print(f'{path.name}: {len(dots):,} dots, {path.stat().st_size / 1024:.0f} KB')


def draw_portrait() -> None:
    size = PORTRAIT_SIZE
    photo = Image.open(ASSETS / 'img/optimized/portrait.webp').convert('L').crop(PORTRAIT_CROP)
    photo = ImageOps.autocontrast(photo.resize((size, size), Image.LANCZOS), cutoff=(4, 8))
    # A wide unsharp mask keeps the eyes and smile readable once the photo becomes dots.
    photo = photo.filter(ImageFilter.UnsharpMask(radius=45, percent=70, threshold=0))
    tones = photo.resize((size // 4, size // 4), Image.BOX)
    center = size / 2
    dots = []

    for x, y in hex_grid(size, size, PORTRAIT_SPACING):
        if math.hypot(x - center, y - center) > center - 5:
            continue

        shade = (tones.getpixel((int(x / 4), int(y / 4))) / 255) ** 0.7
        radius = PORTRAIT_SPACING * 0.58 * math.sqrt(1 - shade)

        if radius > 0.8:
            dots.append((x, y, radius))

    write_dots(ASSETS / 'img/portrait-dots.svg', size, size, dots)


def draw_film() -> None:
    """Redraw the film's poster in ink, so its brightest branches get the largest dots."""
    poster = Image.open(ASSETS / 'video/agent-activity.webp').convert('RGB')
    ImageDraw.Draw(poster).rectangle(FILM_COUNTER, fill=FILM_BACKGROUND)
    light = ImageChops.difference(poster, Image.new('RGB', poster.size, FILM_BACKGROUND)).convert('L')
    left, top, right, bottom = light.point(lambda value: 255 if value > 70 else 0).getbbox()
    light = light.crop((left - 8, top - 8, right + 8, bottom + 8))
    # Each dot takes the brightest pixel under it, because averaging would erase thin branches.
    peaks = light.filter(ImageFilter.MaxFilter(3))
    dots = []

    for x, y in hex_grid(light.width - 1, light.height - 1, FILM_SPACING):
        strength = max(0, peaks.getpixel((min(light.width - 1, int(x)), min(light.height - 1, int(y)))) - 88) / 167

        if strength > 0.05:
            dots.append((x, y, FILM_SPACING * 0.52 * min(1, 0.22 + strength)))

    write_dots(ASSETS / 'img/film-dots.svg', light.width, light.height, dots)


def draw_figure() -> None:
    """Spell the funding figure with exactly one dot per funded application."""
    typeface = TTFont(ASSETS / 'fonts/funnel-display.woff2')
    typeface.flavor = None
    decompressed = BytesIO()
    typeface.save(decompressed)
    decompressed.seek(0)
    font = ImageFont.truetype(decompressed, 460)
    font.set_variation_by_axes([800])
    left, top, right, bottom = font.getbbox(FIGURE)
    width, height = right - left + 32, bottom - top + 32
    mask = Image.new('L', (width, height))
    ImageDraw.Draw(mask).text((16 - left, 16 - top), FIGURE, font=font, fill=255)
    coverage = mask.resize((width // 4, height // 4), Image.BOX)

    def dots_inside(spacing: float) -> list[tuple[int, float, float]]:
        samples = (
            (coverage.getpixel((min(coverage.width - 1, int(x / 4)), min(coverage.height - 1, int(y / 4)))), x, y)
            for x, y in hex_grid(width, height, spacing)
        )
        return [sample for sample in samples if sample[0] > 110]

    spacing = 30.0

    while len(dots_inside(spacing)) < FUNDED_APPLICATIONS:
        spacing -= 0.05

    # Any extra dots come off the edges, where the grid covers the letters least.
    fullest = sorted(dots_inside(spacing), reverse=True)[:FUNDED_APPLICATIONS]
    radius = spacing * 0.43
    # Trim to the outermost dots so the figure lines up with the text beside it.
    left_edge = min(x for _, x, _ in fullest) - radius
    top_edge = min(y for _, _, y in fullest) - radius
    dots = [(x - left_edge, y - top_edge, radius) for _, x, y in fullest]
    write_dots(
        ASSETS / 'img/figure-dots.svg',
        math.ceil(max(x for x, _, _ in dots) + radius),
        math.ceil(max(y for _, y, _ in dots) + radius),
        dots,
    )


if __name__ == '__main__':
    draw_portrait()
    draw_film()
    draw_figure()
