from pathlib import Path
from struct import pack
import zlib

W = H = 180
bg = (251, 223, 157)
wood = (182, 226, 221)
left = (251, 223, 157)
right = (251, 201, 157)
knob_l = (200, 221, 187)
knob_r = (251, 179, 157)

pixels = bytearray()
for y in range(H):
    pixels.append(0)
    for x in range(W):
        r, g, b = bg
        if 34 <= x <= 145 and 28 <= y <= 152:
            r, g, b = wood
        if 40 <= x <= 84 and 36 <= y <= 144:
            r, g, b = left
        if 96 <= x <= 140 and 36 <= y <= 144:
            r, g, b = right
        if (x - 78) ** 2 + (y - 90) ** 2 <= 10:
            r, g, b = knob_l
        if (x - 102) ** 2 + (y - 90) ** 2 <= 10:
            r, g, b = knob_r
        pixels.extend((r, g, b))


def chunk(tag: bytes, data: bytes) -> bytes:
    return pack('>I', len(data)) + tag + data + pack('>I', zlib.crc32(tag + data) & 0xFFFFFFFF)


png = b'\x89PNG\r\n\x1a\n'
png += chunk(b'IHDR', pack('>IIBBBBB', W, H, 8, 2, 0, 0, 0))
png += chunk(b'IDAT', zlib.compress(bytes(pixels), 9))
png += chunk(b'IEND', b'')

out = Path(__file__).resolve().parents[1] / 'public' / 'apple-touch-icon.png'
out.write_bytes(png)
print(out, len(png))
