"""Smooth the speckle that is left in a baked light map without washing out shadow edges.
Every texel becomes a weighted mean of its neighbours. Weights come from a median-filtered copy, so
fireflies cannot vouch for themselves, and empty texels between UV islands never bleed in.
Run directly to clean finished maps:  python lmfilter.py <map>_lm.webp ..."""
import sys
import cv2
import numpy as np


def smooth(q, valid, radius=4, passes=2, edge=.07):
    """q: HxWx3 float32, square-root encoded 0..1. valid: HxW bool."""
    lin = (q * q).astype(np.float32)
    v = valid.astype(np.float32)
    h, w = v.shape
    for n in range(passes):
        step = n + 1
        g8 = (np.sqrt(np.clip(lin, 0, 1)) * 255).astype(np.uint8)
        guide = cv2.cvtColor(cv2.medianBlur(g8, 7), cv2.COLOR_RGB2GRAY).astype(np.float32) / 255
        total = np.zeros_like(lin)
        weight = np.full((h, w), 1e-6, np.float32)
        for dy in range(-radius, radius + 1):
            for dx in range(-radius, radius + 1):
                if dx * dx + dy * dy > radius * radius + 1:
                    continue
                oy, ox = dy * step, dx * step
                a = (slice(max(0, oy), h + min(0, oy)), slice(max(0, ox), w + min(0, ox)))
                b = (slice(max(0, -oy), h + min(0, -oy)), slice(max(0, -ox), w + min(0, -ox)))
                d = (guide[a] - guide[b]) / edge
                k = v[a] * np.exp(-d * d - (dx * dx + dy * dy) / (radius * radius * .9))
                total[b] += lin[a] * k[..., None]
                weight[b] += k
        lin = np.where(valid[..., None], total / weight[..., None], lin)
    return np.sqrt(np.clip(lin, 0, 1))


if __name__ == '__main__':
    from PIL import Image
    for path in sys.argv[1:]:
        q = np.asarray(Image.open(path).convert('RGB'), np.float32) / 255
        out = smooth(q, q.max(-1) > .012)
        Image.fromarray((out * 255 + .5).astype(np.uint8)).save(path, quality=88, method=4)
        print('smoothed', path)
