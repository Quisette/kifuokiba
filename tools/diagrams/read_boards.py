"""Reads shogi positions out of the board diagrams on two sites.

    python3 -I tools/diagrams/read_boards.py DIR_OR_IMAGE... > boards.json

Needs numpy and Pillow. It reads files you already have; it downloads nothing.

The diagrams are drawn by a program, not photographed: a piece is always the same pixels
in the same place. So a square is cut out, reduced to black and white, and looked up by its
fingerprint. Three layouts are known, told apart by the size of the image:

    ameblo       283x263   board, both hands, whose move was last (the yellow square)
    lounge       292x257   board, both hands
    lounge-large 360x270   board only; its hands use a larger font that was never labelled

ameblo.jp also has JPEG copies of its diagrams. Compression changes their pixels, so they are
compared with the pieces seen in the PNG files of the same run: give both together.

For each image (by file name without extension):
    layout    one of the names above
    board     the board part of an SFEN; null if a square wasn't recognised
    cells     81 squares, rank by rank from 9a: SFEN letters, "." empty, "?" unknown
    hands     the hands part of an SFEN, or null if not read
    complete  whether board and hands hold exactly the 40 pieces of a set. False is normal for
              a diagram that shows only part of a board, and otherwise means a misreading
    last      "b" or "w": who made the last move; null if not marked

fingerprints.json holds a hash and a meaning for each piece and hand character. No picture is
in it. For a new layout, find the grid, list the unknown fingerprints with --unknown OUT.png,
and add their meanings by hand.
"""
import argparse, hashlib, json, sys
from collections import Counter
from pathlib import Path

import numpy as np
from PIL import Image

KNOWN = json.loads((Path(__file__).resolve().parent / "fingerprints.json").read_text(encoding="utf8"))
FULL_SET = dict(P=18, L=4, N=4, S=4, G=4, B=2, R=2, K=2)
PIECE = dict(zip("飛角金銀桂香歩", "RBGSNLP"))
NUMBER = {c: i for i, c in enumerate("一二三四五六七八九十", 1)}


class Layout:
    """Where the squares are (left and top edges of what is cut out, and its size), and the hand
    strip: its columns for black and for white (whose hand is read with the image upside down),
    the distance from the top of the strip's caption to the first character, and between characters."""

    def __init__(self, name, xs, ys, w, h, strips=None, first=0, box=0, step=15):
        self.name, self.xs, self.ys, self.w, self.h = name, xs, ys, w, h
        self.strips, self.first, self.box, self.step = strips, first, box, step


LAYOUTS = {
    (283, 263): Layout("ameblo", [32 + 23 * c for c in range(9)], [44 + 23 * r for r in range(9)], 20, 20,
                       strips=((255, 283), (255, 283)), first=52, box=15),
    (292, 257): Layout("lounge", [34, 58, 82, 106, 130, 154, 178, 202, 226], [31, 55, 79, 103, 127, 151, 175, 199, 223], 18, 17,
                       strips=((268, 281), (270, 283)), first=52, box=13),
    (360, 270): Layout("lounge-large", [56 + 27 * c for c in range(9)], [23 + 27 * r for r in range(9)], 19, 19),
}


def fingerprint(q):
    return hashlib.sha256(f"{q.shape[0]}x{q.shape[1]}:".encode() + np.packbits(q).tobytes()).hexdigest()[:16]


def tight(q):
    """The character in a box, without the empty rows and columns around it."""
    ys, xs = np.where(q)
    return q[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def squares(a, lay):
    return [a[y:y + lay.h, x:x + lay.w] for y in lay.ys for x in lay.xs]


def characters(a, lay, side):
    """The characters of one player's hand, top to bottom."""
    x0, x1 = lay.strips[side]
    s = (a[::-1, ::-1] if side else a)[:, x0:x1]
    rows = np.where(s.any(1))[0]
    out = []
    y = rows[0] + lay.first if len(rows) else len(s)
    # A box may run past the bottom edge by the blank row under a character.
    while y + lay.box - 2 <= len(s) and s[y:y + lay.box].any():
        out.append(tight(s[y:y + lay.box]))
        y += lay.step
    return out


def distance(a, b, reach_x, reach_y):
    """Pixels that differ between two characters, at the best small shift."""
    size = max(*a.shape, *b.shape) + 2 * max(reach_x, reach_y)
    c = np.zeros((size, size), bool)
    c[reach_y:reach_y + a.shape[0], reach_x:reach_x + a.shape[1]] = a
    best = size * size
    for dy in range(2 * reach_y + 1):
        for dx in range(2 * reach_x + 1):
            d = np.zeros((size, size), bool)
            d[dy:dy + b.shape[0], dx:dx + b.shape[1]] = b
            best = min(best, int((c ^ d).sum()))
    return best


class Reader:
    def __init__(self):
        self.seen = {"squares": {}, "hands": {}}  # the pixels of each known fingerprint met in a PNG
        self.unknown = Counter()
        self.pixels = {}

    def learn(self, a, lay):
        """Keeps the pixels of what is recognised, to compare JPEGs and odd characters with."""
        for q in squares(a, lay):
            f = fingerprint(q)
            if f in KNOWN["squares"]:
                self.seen["squares"].setdefault(f, (q, KNOWN["squares"][f]))
        for side in (0, 1) if lay.strips else ():
            for q in characters(a, lay, side):
                f = fingerprint(q)
                if f in KNOWN["hands"]:
                    self.seen["hands"].setdefault(f, (q, KNOWN["hands"][f]))

    def square(self, q, jpeg):
        f = fingerprint(q)
        if f in KNOWN["squares"]:
            return KNOWN["squares"][f]
        if jpeg:  # the nearest piece, if it is near and no other is nearly as near
            near = sorted((int((q ^ t).sum()), v) for t, v in self.seen["squares"].values() if t.shape == q.shape)
            other = next((n for n, v in near if v != near[0][1]), None)
            if other is not None and near[0][0] <= 60 and other - near[0][0] >= 12:
                return near[0][1]
        self.unknown[f] += 1
        self.pixels[f] = q
        return "?"

    def character(self, q, jpeg):
        f = fingerprint(q)
        if f in KNOWN["hands"]:
            return KNOWN["hands"][f]
        near = min(((distance(q, t, 2 if jpeg else 1, 2), v) for t, v in self.seen["hands"].values()), default=(999, "?"))
        if near[0] <= (26 if jpeg else 8):
            return near[1]
        self.unknown[f] += 1
        self.pixels[f] = q
        return "?"

    def read(self, rgb, lay, jpeg):
        a = ink(rgb)
        cells = [self.square(q, jpeg) for q in squares(a, lay)]
        hands = None
        if lay.strips:
            both = [parse_hand("".join(self.character(q, jpeg) for q in characters(a, lay, side))) for side in (0, 1)]
            hands = None if None in both else both
        return {
            "layout": lay.name,
            "board": None if "?" in cells else board_sfen(cells),
            "cells": cells,
            "hands": None if hands is None else hands_sfen(hands),
            "complete": hands is not None and "?" not in cells and is_full_set(cells, hands),
            "last": last_mover(rgb, lay, cells) if lay.name == "ameblo" else None,
        }


def ink(rgb):
    return rgb.max(2) < 128


def parse_hand(text):
    """飛歩三 -> {R: 1, P: 3}; none (なし) -> {}; unreadable -> None."""
    if text in ("", "なし"):
        return {}
    hand, piece, n = {}, None, 0
    for c in text + "$":
        if c in PIECE or c == "$":
            if piece:
                hand[piece] = hand.get(piece, 0) + (n or 1)
            piece, n = PIECE.get(c), 0
        elif c in NUMBER and piece:
            n += NUMBER[c]  # 十二 is 10 + 2
        else:
            return None
    return hand


def hands_sfen(hands):
    return "".join((str(h[p]) if h[p] > 1 else "") + (p.lower() if side else p) for side, h in enumerate(hands) for p in "RBGSNLP" if p in h) or "-"


def board_sfen(cells):
    ranks = []
    for r in range(9):
        out, empty = "", 0
        for c in cells[9 * r:9 * r + 9]:
            if c == ".":
                empty += 1
                continue
            out += (str(empty) if empty else "") + c
            empty = 0
        ranks.append(out + (str(empty) if empty else ""))
    return "/".join(ranks)


def is_full_set(cells, hands):
    n = Counter(c.strip("+").upper() for c in cells if c != ".")
    for h in hands:
        n.update(h)
    return n == FULL_SET and cells.count("K") == 1


def last_mover(rgb, lay, cells):
    c = rgb.astype(int)
    ys, xs = np.where((c[:, :, 0] > 190) & (c[:, :, 1] > 190) & (c[:, :, 2] < 100))
    if len(ys) < 40:
        return None
    col, row = int(np.median(xs) - lay.xs[0] + 2) // 23, int(np.median(ys) - lay.ys[0] + 2) // 23
    if not (0 <= col < 9 and 0 <= row < 9) or cells[9 * row + col] in ".?":
        return None
    return "b" if cells[9 * row + col].strip("+").isupper() else "w"


def save_unknown(reader, out):
    """A picture of the unknown shapes, most frequent first, and their fingerprints on stderr."""
    items = [f for f, _ in reader.unknown.most_common(120)]
    im = Image.new("L", (12 * 70, max(1, -(-len(items) // 12)) * 70), 255)
    for i, f in enumerate(items):
        q = reader.pixels[f]
        im.paste(Image.fromarray(np.where(q, 0, 255).astype("uint8")).resize((q.shape[1] * 3, q.shape[0] * 3), 0), (i % 12 * 70 + 5, i // 12 * 70 + 5))
        print(i, f, reader.unknown[f], file=sys.stderr)
    im.save(out)


def main():
    ap = argparse.ArgumentParser(description="Reads shogi positions out of board diagrams.")
    ap.add_argument("paths", nargs="+", type=Path)
    ap.add_argument("--unknown", metavar="OUT.png", help="save a picture of the shapes that weren't recognised")
    args = ap.parse_args()
    files = [f for p in args.paths for f in (sorted(p.iterdir()) if p.is_dir() else [p]) if f.suffix.lower() in (".png", ".jpg", ".jpeg")]
    images, skipped = [], Counter()
    for f in files:
        try:
            with Image.open(f) as im:
                if im.size not in LAYOUTS:
                    skipped["%dx%d" % im.size] += 1
                    continue
                images.append((f.stem, np.array(im.convert("RGB")), LAYOUTS[im.size], im.format == "JPEG"))
        except Exception as e:
            skipped[type(e).__name__] += 1
    reader = Reader()
    for _, rgb, lay, jpeg in images:
        if not jpeg:
            reader.learn(ink(rgb), lay)
    out = {name: reader.read(rgb, lay, jpeg) for name, rgb, lay, jpeg in images}
    json.dump(out, sys.stdout, ensure_ascii=False, indent=None, separators=(",", ":"))
    print(f"{len(out)} read, {sum(v['board'] is None for v in out.values())} with unknown squares, {sum(v['complete'] for v in out.values())} complete; skipped: {dict(skipped)}", file=sys.stderr)
    if args.unknown:
        save_unknown(reader, args.unknown)


if __name__ == "__main__":
    main()
