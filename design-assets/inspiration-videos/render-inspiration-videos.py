"""Render short motion samples from the original gallery stills (no third-party footage).

Each sample is a two-shot edit: smooth eased camera moves on a 2x upscaled still,
a soft light sweep, optional drifting light motes/bubbles, a vignette, a crossfade
between shots and a tail that dissolves back to the first frame so it loops cleanly.
"""
import math, subprocess, sys, random
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

SRC = Path(sys.argv[1])
OUT = Path(sys.argv[2])
ONLY = sys.argv[3:]
OUT.mkdir(parents=True, exist_ok=True)
FPS = 30

def ease(t):  # easeInOutSine: gentle start and stop, like a slider move
    return 0.5 - 0.5 * math.cos(math.pi * min(1, max(0, t)))

SAMPLES = {
    'video-amber-perfume': dict(still='amber-perfume', size=(720, 1280), tint=(255, 196, 140), motes='dust', sweep=0.22,
        shots=[(3.3, (0.45, 0.50, 1.00, 0), (0.47, 0.50, 1.13, 0)), (3.3, (0.49, 0.53, 1.85, 0), (0.53, 0.50, 2.05, 0))]),
    'video-botanical-serum': dict(still='botanical-serum', size=(720, 1280), tint=(236, 255, 236), motes='dust', sweep=0.2,
        shots=[(3.3, (0.53, 0.37, 2.05, 0), (0.52, 0.42, 1.55, 0)), (3.3, (0.50, 0.52, 1.04, 0), (0.50, 0.47, 1.16, 0))]),
    'video-citrus-drink': dict(still='citrus-drink', size=(720, 1280), tint=(255, 226, 150), motes='bubbles', sweep=0.2,
        shots=[(3.2, (0.22, 0.62, 2.1, 0), (0.36, 0.57, 2.1, 0)), (3.4, (0.56, 0.47, 1.12, 0), (0.56, 0.43, 1.38, 0))]),
    'video-leather-bag': dict(still='leather-bag', size=(720, 1280), tint=(255, 214, 170), motes=None, sweep=0.18,
        shots=[(3.3, (0.70, 0.26, 2.4, 0), (0.68, 0.40, 2.0, 0)), (3.3, (0.63, 0.48, 1.28, 0), (0.60, 0.50, 1.00, 0))]),
    'video-studio-headphones': dict(still='studio-headphones', size=(720, 1280), tint=(200, 220, 255), motes='dust', sweep=0.3,
        shots=[(3.3, (0.50, 0.46, 1.00, 0), (0.50, 0.42, 1.16, 0)), (3.3, (0.37, 0.49, 2.25, 0), (0.45, 0.45, 2.0, 0))]),
    'video-trail-sneaker': dict(still='trail-sneaker', size=(720, 720), tint=(235, 245, 255), motes=None, sweep=0.18,
        shots=[(3.3, (0.50, 0.40, 1.05, 0), (0.57, 0.42, 1.28, 0)), (3.3, (0.62, 0.43, 2.05, 0), (0.58, 0.42, 1.65, 0))]),
    'video-matcha-ritual': dict(still='matcha-ritual', size=(1280, 720), tint=(240, 255, 225), motes=None, sweep=0.16,
        shots=[(3.3, (0.47, 0.50, 1.02, -2.2), (0.47, 0.50, 1.14, 1.4)), (3.3, (0.43, 0.42, 2.0, 0), (0.40, 0.46, 2.18, 0))]),
    'video-sculptural-lamp': dict(still='sculptural-lamp', size=(1280, 720), tint=(255, 200, 150), motes='dust', sweep=0.2,
        shots=[(3.3, (0.40, 0.50, 1.16, 0), (0.56, 0.50, 1.16, 0)), (3.3, (0.52, 0.46, 1.6, 0), (0.52, 0.43, 1.88, 0))]),
}
XFADE = 0.6

def frame_from(src, out_w, out_h, cx, cy, z, rot):
    W, H = src.size
    aspect = out_w / out_h
    base_w = min(W, H * aspect)
    cw = base_w / z
    ch = cw / aspect
    x = cx * W - cw / 2
    y = cy * H - ch / 2
    x = min(max(x, 0), W - cw)
    y = min(max(y, 0), H - ch)
    if not rot:
        return src.transform((out_w, out_h), Image.EXTENT, (x, y, x + cw, y + ch), Image.BICUBIC)
    # rotate around crop centre: map output pixel -> source pixel
    a = math.radians(rot)
    sx, sy = cw / out_w, ch / out_h
    ccx, ccy = x + cw / 2, y + ch / 2
    ca, sa = math.cos(a), math.sin(a)
    # src = C + R * S * (p - O/2)
    A = ca * sx; B = -sa * sy; D = sa * sx; E = ca * sy
    Cc = ccx - A * out_w / 2 - B * out_h / 2
    F = ccy - D * out_w / 2 - E * out_h / 2
    return src.transform((out_w, out_h), Image.AFFINE, (A, B, Cc, D, E, F), Image.BICUBIC)

def vignette(w, h, strength=0.32):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.sqrt(((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2) / math.sqrt(2)
    return (1 - strength * np.clip(d, 0, 1) ** 2.2)[..., None]

def sweep_layer(w, h, pos, width_frac=0.22, angle=-24):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    a = math.radians(angle)
    u = (xx * math.cos(a) + yy * math.sin(a))
    span = w * math.cos(a) + h * abs(math.sin(a))
    centre = -0.3 * span + pos * 1.6 * span
    sigma = width_frac * max(w, h) / 2
    return np.exp(-((u - centre) ** 2) / (2 * sigma ** 2))[..., None]

def make_motes(kind, w, h, n, rng):
    ms = []
    for _ in range(n):
        if kind == 'bubbles':
            ms.append(dict(x=rng.uniform(0.25, 0.85) * w, y=rng.uniform(0, 1.2) * h, r=rng.uniform(1.5, 4.5) * w / 720,
                           vy=-rng.uniform(40, 110) * w / 720, vx=rng.uniform(-6, 6), a=rng.uniform(0.25, 0.55), ph=rng.uniform(0, 6.28)))
        else:
            ms.append(dict(x=rng.uniform(0, 1) * w, y=rng.uniform(0, 1) * h, r=rng.uniform(1.2, 3.4) * max(w, h) / 1280,
                           vy=-rng.uniform(4, 16), vx=rng.uniform(-10, 10), a=rng.uniform(0.15, 0.5), ph=rng.uniform(0, 6.28)))
    return ms

def draw_motes(arr, ms, t, kind, w, h, tint):
    for m in ms:
        x = (m['x'] + m['vx'] * t + 6 * math.sin(t * 0.9 + m['ph'])) % w
        y = (m['y'] + m['vy'] * t) % (h * 1.2) - 0.1 * h
        r = m['r']
        tw = 0.55 + 0.45 * math.sin(t * 1.7 + m['ph'])
        x0, x1 = int(max(0, x - 4 * r)), int(min(w, x + 4 * r + 1))
        y0, y1 = int(max(0, y - 4 * r)), int(min(h, y + 4 * r + 1))
        if x1 <= x0 or y1 <= y0:
            continue
        yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
        d2 = ((xx - x) ** 2 + (yy - y) ** 2) / (r * r)
        if kind == 'bubbles':
            ring = np.exp(-((np.sqrt(d2) - 1.0) ** 2) / 0.08) * 0.9 + np.exp(-((xx - x + r * 0.35) ** 2 + (yy - y + r * 0.35) ** 2) / (0.09 * r * r))
            g = (ring * m['a'])[..., None]
            col = np.array([255, 252, 240], np.float32)
        else:
            g = (np.exp(-d2 / 1.6) * m['a'] * tw)[..., None]
            col = np.array(tint, np.float32)
        patch = arr[y0:y1, x0:x1]
        arr[y0:y1, x0:x1] = patch + (col - patch) * np.clip(g, 0, 1) * 0.85

def render(name, cfg):
    src = Image.open(next(SRC / f"{cfg['still']}{ext}" for ext in (".png", ".webp") if (SRC / f"{cfg['still']}{ext}").exists())).convert('RGB')
    src = src.resize((src.width * 2, src.height * 2), Image.LANCZOS)
    w, h = cfg['size']
    vig = vignette(w, h)
    tint = np.array(cfg['tint'], np.float32)
    rng = random.Random(name)
    ms = make_motes(cfg['motes'], w, h, 34 if cfg['motes'] == 'bubbles' else 46, rng) if cfg['motes'] else []
    shots = cfg['shots']
    total = sum(d for d, *_ in shots) - XFADE * (len(shots) - 1)
    n = int(round(total * FPS))
    starts = []
    acc = 0
    for d, *_ in shots:
        starts.append(acc)
        acc += d - XFADE
    proc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{w}x{h}', '-r', str(FPS), '-i', '-',
                             '-c:v', 'libx264', '-preset', 'slow', '-crf', '21', '-pix_fmt', 'yuv420p', '-profile:v', 'high',
                             '-movflags', '+faststart', '-an', str(OUT / f'{name}.mp4')], stdin=subprocess.PIPE)
    poster = None
    for i in range(n):
        t = i / FPS
        layers = []
        for k, (d, a, b) in enumerate(shots):
            lt = t - starts[k]
            if lt < -1e-6 or lt > d + 1e-6:
                continue
            p = ease(lt / d)
            params = [a[j] + (b[j] - a[j]) * p for j in range(4)]
            img = np.asarray(frame_from(src, w, h, *params), np.float32)
            wgt = 1.0
            if k > 0 and lt < XFADE:
                wgt = ease(lt / XFADE)
            layers.append((img, wgt))
        frame = layers[0][0]
        for img, wgt in layers[1:]:
            frame = frame * (1 - wgt) + img * wgt
        # Seamless loop: the tail dissolves back into the opening frame of shot 1.
        if t > total - XFADE:
            d0, a0, _ = shots[0]
            first = np.asarray(frame_from(src, w, h, *a0), np.float32)
            wgt = ease((t - (total - XFADE)) / XFADE)
            frame = frame * (1 - wgt) + first * wgt
        # light sweep: one pass per clip, across the middle of the timeline
        sp = (t / total)
        sl = sweep_layer(w, h, sp)
        frame = 255 - (255 - frame) * (1 - sl * cfg['sweep'] * tint / 255)
        if ms:
            # Motes fade in and out so the loop point does not pop.
            level = max(0.0, min(1.0, t / 0.6, (total - t) / 0.6))
            for m in ms:
                m.setdefault('a0', m['a'])
                m['a'] = m['a0'] * level
            draw_motes(frame, ms, t, cfg['motes'], w, h, tint)
        frame = frame * vig
        frame = np.clip(frame, 0, 255).astype(np.uint8)
        if poster is None and t >= 1.2:
            poster = Image.fromarray(frame)
        proc.stdin.write(frame.tobytes())
    proc.stdin.close()
    proc.wait()
    poster.save(OUT / f'{name}.webp', 'WEBP', quality=82, method=6)
    print(name, n, 'frames')

for name, cfg in SAMPLES.items():
    if ONLY and name not in ONLY:
        continue
    render(name, cfg)
