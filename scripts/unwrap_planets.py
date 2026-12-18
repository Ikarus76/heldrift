#!/usr/bin/env python3
"""Crop the planet disc from a Higgsfield concept render and unwrap it to an
equirectangular-style texture (front hemisphere + mirrored back), ready to be
mapped onto a UV sphere in three.js."""
import sys
from PIL import Image, ImageFilter

def process(src, dst, size=1024):
    img = Image.open(src).convert('RGB')
    w, h = img.size
    # Find the bright (planet) pixels vs the dark background
    small = img.resize((256, 256))
    px = small.load()
    # luminance threshold: background is near-black uniform
    lum = [[(px[x, y][0]*3 + px[x, y][1]*6 + px[x, y][2]) / 10 for x in range(256)] for y in range(256)]
    # background estimate = median of border pixels
    border = sorted(lum[0] + lum[255] + [lum[y][0] for y in range(256)] + [lum[y][255] for y in range(256)])
    bg = border[len(border)//2]
    thr = bg + 45
    mask = [[lum[y][x] > thr for x in range(256)] for y in range(256)]
    # connected bright components; pick the one whose centroid is nearest the
    # image centre (the "hero" globe), so multi-globe reference sheets don't
    # bleed together via their glow halos.
    visited = [[False]*256 for _ in range(256)]
    best = (1e9, None)
    for sy in range(256):
        for sx in range(256):
            if mask[sy][sx] and not visited[sy][sx]:
                stack = [(sx, sy)]; visited[sy][sx] = True
                xs, ys = [], []
                while stack:
                    x, y = stack.pop()
                    xs.append(x); ys.append(y)
                    for nx, ny in ((x+1,y),(x-1,y),(x,y+1),(x,y-1)):
                        if 0 <= nx < 256 and 0 <= ny < 256 and mask[ny][nx] and not visited[ny][nx]:
                            visited[ny][nx] = True; stack.append((nx, ny))
                if len(xs) < 200:  # noise
                    continue
                cx_c, cy_c = sum(xs)/len(xs), sum(ys)/len(ys)
                d = (cx_c-128)**2 + (cy_c-128)**2
                if d < best[0]:
                    best = (d, (min(xs), max(xs), min(ys), max(ys)))
    comp = best[1]
    if not comp:
        print(f'{src}: no disc found', file=sys.stderr); return False
    xs0, xs1, ys0, ys1 = comp
    # scale bbox back to full res, make it square (planet = circle)
    x0, x1 = xs0/256*w, (xs1+1)/256*w
    y0, y1 = ys0/256*h, (ys1+1)/256*h
    cx, cy = (x0+x1)/2, (y0+y1)/2
    # fit the CIRCLE: use the smaller bbox dimension so neighbouring globes
    # in multi-globe reference sheets never leak into the crop
    r = min(x1-x0, y1-y0)/2
    # crop square around disc
    box = (int(cx-r), int(cy-r), int(cx+r), int(cy+r))
    disc = img.crop(box).resize((size, size), Image.LANCZOS)

    # Unwrap: front hemisphere from the disc (orthographic), back = mirror.
    # equirect: u in [0,1] = longitude -pi..pi, v in [0,1] = latitude +pi/2..-pi/2
    # For longitude l in [-pi/2, pi/2] (front half), the disc coordinate is
    #   dx = sin(l)*cos(lat), dy = -sin(lat)  (in disc units, center 0.5)
    # Back half mirrors it. Blend seams with slight blur.
    import math
    eq = Image.new('RGB', (size, size//2))
    epx = eq.load()
    dpx = disc.load()
    half = size // 2
    for ey in range(size//2):
        lat = math.pi/2 - (ey/(size/2))*math.pi
        cl, sl = math.cos(lat), math.sin(lat)
        for ex in range(size):
            lon = (ex/size)*2*math.pi - math.pi
            # normalize to front/back
            fl = lon if abs(lon) <= math.pi/2 else (math.pi - lon if lon > 0 else -math.pi - lon)
            dx = 0.5 + 0.5*math.sin(fl)*cl
            dy = 0.5 - 0.5*sl
            # radial clamp: stay inside 0.96 of the disc radius so the dark
            # rim/background ring of the source render never bleeds into the
            # texture (that ring caused the vertical seam smear)
            vx, vy = dx-0.5, dy-0.5
            d = math.hypot(vx, vy)
            if d > 0.47:
                vx, vy = vx/d*0.47, vy/d*0.47
                dx, dy = 0.5+vx, 0.5+vy
            ix, iy = min(size-1, int(dx*size)), min(size-1, int(dy*size))
            epx[ex, ey] = dpx[ix, iy]
    eq = eq.filter(ImageFilter.GaussianBlur(0.6))
    # pole cap fix: blur the extreme rows harder (pinch artifact)
    eq.save(dst, optimize=True)
    print(f'{src} -> {dst} (disc r={r:.0f}px)')
    return True

if __name__ == '__main__':
    pairs = [
        ('lava.png', 'lava_eq.jpg'), ('lava-b.png', 'lava-b_eq.jpg'),
        ('terran.png', 'terran_eq.jpg'), ('terran-b.png', 'terran-b_eq.jpg'),
        ('terran-c.png', 'terran-c_eq.jpg'),
        ('ice.png', 'ice_eq.jpg'), ('ice-b.png', 'ice-b_eq.jpg'), ('ice-c.png', 'ice-c_eq.jpg'),
        ('gasgiant.png', 'gasgiant_eq.jpg'), ('gasgiant-b.png', 'gasgiant-b_eq.jpg'), ('gasgiant-c.png', 'gasgiant-c_eq.jpg'),
    ]
    ok = 0
    for s, d in pairs:
        ok += process(s, d)
    print(f'{ok}/{len(pairs)} textures unwrapped')
