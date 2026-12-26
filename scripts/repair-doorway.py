"""Isolated 720p entrance continuity study. Run locally with OpenCV, NumPy and imageio-ffmpeg.
Uses only decoded forecourt-v1 and shot-2b frames. Never replaces either take.
"""
from pathlib import Path
import subprocess
import shutil
import cv2 as cv
import numpy as np
import imageio_ffmpeg

ROOT = Path(__file__).resolve().parents[1] / "walk.local"
OUT = ROOT / "repair"
OUT.mkdir(exist_ok=True)
# Index is relative to the eight-second boundary. Outer edges of the dark jambs,
# measured from both takes (the first 192 frames have negative local times).
TRACK = np.float32([
    [-192,509,496,766,618], [-168,504,489,772,616], [-144,497,478,781,613],
    [-120,485,460,793,605], [-96,470,434,806,595], [-84,461,419,816,588],
    [-72,450,402,829,583], [-60,438,383,842,576], [-48,426,365,854,572],
    [-36,412,345,868,566], [-24,400,326,882,560], [-12,389,310,894,556],
    [0,379,299,903,552], [8,371,293,915,554], [16,360,285,929,556],
    [24,345,274,948,561], [32,327,261,970,565], [40,305,245,998,573],
    [44,290,236,1016,578], [48,276,226,1036,582], [52,259,213,1061,588],
    [56,238,197,1088,596], [57,228,190,1102,599]
])
L,T,R,B = TRACK[-1,1:]
X,Y = 650,430   # lobby vanishing point
def source(i):
    return ROOT / (f"forecourt-v1/{192+i}.webp" if i <= 0 else f"shot-2b/{i}.webp")

def read(i):
    im = cv.imread(str(source(i)))
    if im is None or im.shape != (720,1280,3):
        raise ValueError(source(i))
    return im

# Recover the room visible at the first intact frame after the edit.
plate = read(57)
bars = np.zeros(plate.shape[:2],np.uint8)
for a,b in [(318,334),(421,437),(481,501),(796,814),(869,886),(945,967),(990,1009)]:
    bars[201:591,a:b] = 255
bars[303:325,245:498] = bars[303:325,801:1086] = 255
bars[470:490,828:954] = 255
# Repair thin gaps behind the moving glass bars along scan lines.
clean = plate.copy()
for j in range(201,591):
    bad = np.flatnonzero(bars[j])
    good = np.flatnonzero(bars[j]==0)
    for c in range(3):
        clean[j,bad,c] = np.interp(bad,good,plate[j,good,c])
for a,b in [(247,499),(800,1080)]:
    for j in range(303,325):
        clean[j,a:b] = cv.addWeighted(clean[302,a:b],(325-j)/23,clean[325,a:b],(j-302)/23,0)

def composite(dst, src, alpha):
    return (dst + (src.astype(np.float32)-dst)*alpha[...,None]).clip(0,255).astype(np.uint8)

def render(i):
    im = read(i)
    if i>=57:
        return im
    l,t,r,b = [np.float32(np.interp(i,TRACK[:,0],col)) for col in TRACK[:,1:].T]
    left,top,right,bottom = int(l),int(t),int(np.ceil(r)),int(np.ceil(b))
    yy,xx = np.mgrid[top:bottom,left:right].astype(np.float32)
    u = L+(xx-l)*(R-L)/(r-l)
    v = T+(yy-t)*(B-T)/(b-t)
    sx,sy = (r-l)/(R-L),(b-t)/(B-T)
    def sample(img,x,y):
        return cv.remap(img,x,y,cv.INTER_LINEAR,borderMode=cv.BORDER_REPLICATE)
    # Project measured verticals and horizontal courses at different depths.
    # Inverse depth = camera-to-door distance / camera-to-feature distance.
    # Constrain interpolants to straight axes to keep mullions vertical and
    # the marble courses level despite incomplete coverage behind the glass.
    def axis(positions, depths, origin, scale, pixels):
        source_points = np.float32(positions)
        dest = origin + (source_points-origin)/(scale+(1-scale)*np.float32(depths))
        if not np.all(np.diff(dest)>0):
            raise ValueError("Projected edges crossed")
        return np.interp(pixels,dest,source_points).astype(np.float32)
    px = axis([228,263,328,406,488,565,602,690,750,843,950,1070,1102],
              [1,1,.93,.87,.73,.53,.39,.39,.65,.75,.87,1,1], X,sx,u[0])
    py = axis([190,223,250,314,380,430,465,502,553,578,599],
              [1,1,.91,.73,.52,.35,.37,.56,.82,.94,1], Y,sy,v[:,0])
    room = sample(clean,*np.meshgrid(px,py))
    # Keep jambs, sill, glazing and transom edges from the actual threshold shot.
    # Twin leaves close against the centreline when scrubbing backwards.
    p = np.clip((i-32)/25,0.,1.)
    shift = np.float32(157*(1-p*p*(2-p)))
    glass = sample(plate,u,v)
    edges = np.minimum.reduce([u-266,1068-u,v-206,586-v])
    room = composite(glass,room,np.clip(edges/4,0,1))
    # Fixed side panel rails extend as far as the sliding frame at rest.
    fixed = np.maximum(432-u,u-877)
    room = composite(room,glass,np.clip(np.minimum(fixed,7-np.abs(v-313)),0,1))
    for x,w in [(326,7),(429,6),(878,6),(999,7)]:
        room = composite(room,glass,np.clip(w+1-np.abs(u-x),0,1))
    for sign,start,end in [(1,327,491),(-1,957,805)]:
        q = u-sign*shift
        pane = sample(plate,q,v)
        inner = sign*(end-q)
        outer = sign*(q-start)
        inside = np.minimum(inner,outer)
        # Glass reflections stay attached to each leaf as it slides.
        a = np.clip(inside,0,1)*np.clip((v-203)/2,0,1)*np.clip((590-v)/2,0,1)
        tint = np.float32(.065)*a*np.float32(1-p)
        room = composite(room,np.full_like(room,(156,139,124)),tint)
        if sign == -1:
            stripe = np.clip(np.minimum.reduce([6-np.abs(v-480),inner-31,outer-9]),0,1)
            room = composite(room,pane,stripe)
        border = np.maximum.reduce([7-np.abs(inner),6-np.abs(outer),6-np.abs(v-313),v-585])
        coverage = np.clip(np.minimum.reduce([inside+7,v-199,596-v,border]),0,1)
        room = composite(room,pane,coverage)
    # Small fixed strip of transom behind the moving door.
    for start,end in [(429,491),(805,878)]:
        a = np.minimum.reduce([u-start,end-u,6-np.abs(v-313)])
        room = composite(room,glass,np.clip(a,0,1))
    # Subpixel filtering for the thin frames at distance.
    sigma = float(.84*(1-sy))
    if sigma>.12:
        room=cv.GaussianBlur(room,(3,3),sigma)
    feather = np.clip(np.minimum.reduce([u-L,R-u,v-T,B-v])/3,0,1)
    im[top:bottom,left:right] = composite(im[top:bottom,left:right],room,feather)
    return im

def encode(name,w,h):
    return subprocess.Popen([imageio_ffmpeg.get_ffmpeg_exe(),'-loglevel','error','-y',
        '-f','rawvideo','-pix_fmt','bgr24','-s',f'{w}x{h}','-r','24','-i','-',
        '-c:v','libx264','-preset','fast','-crf','16','-pix_fmt','yuv420p',
        '-movflags','+faststart',str(OUT/name)],stdin=subprocess.PIPE)

def main():
    full=encode('entrance.mp4',1280,720)
    pair=encode('comparison.mp4',1600,450)
    try:
        for i in range(-192,97):
            im=render(i)
            dest=OUT/f'{192+i}.webp'
            if i>=57:
                shutil.copyfile(source(i),dest)
            elif not cv.imwrite(str(dest),im,[cv.IMWRITE_WEBP_QUALITY,94]):
                raise IOError(dest)
            full.stdin.write(im.tobytes())
            if i>=0:
                side=cv.resize(np.hstack([read(i),im]),(1600,450),interpolation=cv.INTER_AREA)
                pair.stdin.write(side.tobytes())
    finally:
        for pipe in [full,pair]:
            pipe.stdin.close()
        codes=[p.wait() for p in [full,pair]]
        if any(codes):
            raise RuntimeError(codes)
if __name__ == '__main__':
    main()
