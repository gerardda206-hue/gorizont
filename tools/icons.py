"""Рисует иконки без сторонних библиотек: python tools/icons.py"""
import math, struct, sys, zlib
from pathlib import Path
OUT = Path(__file__).resolve().parent.parent / "icons"
def mix(a, b, t):
    t = max(0, min(1, t)); return [x + (y - x) * t for x, y in zip(a, b)]
def pixel(x, y):
    c = mix((44, 52, 112), (190, 98, 122), y / .5) if y < .5 else mix((190, 98, 122), (250, 190, 135), (y - .5) / .25)
    d = math.hypot(x - .5, y - .5)
    c = mix(c, (255, 226, 170), .75 * math.exp(-max(0, d - .17) * 9))
    e = .0025
    c = mix(c, (255, 250, 232), (.175 - d) / e + .5)
    for base, amp, ph, col in ((.60, .035, .6, (150, 84, 122)), (.68, .04, 2.6, (84, 62, 118)), (.78, .035, 4.6, (32, 38, 84))):
        c = mix(c, col, (y - (base + amp * math.sin(x * 5.2 + ph))) / e + .5)
    return bytes(int(v + .5) for v in c)
def png(n, name):
    rows = b"".join(b"\0" + b"".join(pixel((x + .5) / n, (y + .5) / n) for x in range(n)) for y in range(n))
    ch = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
    (OUT / name).write_bytes(b"\x89PNG\r\n\x1a\n" + ch(b"IHDR", struct.pack(">IIBBBBB", n, n, 8, 2, 0, 0, 0)) + ch(b"IDAT", zlib.compress(rows, 9)) + ch(b"IEND", b""))
for n, f in ((192, "icon-192.png"), (512, "icon-512.png"), (180, "apple-touch-icon.png")): png(n, f)
