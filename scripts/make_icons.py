# Draws the simple app icon (green pin + camera aperture).
# Usage: python3 scripts/make_icons.py assets
import math, sys
from PIL import Image, ImageDraw, ImageChops
GREEN=(76,166,76); BLACK=(20,20,20)
def masks(N, scale):
    # pin box height = scale*N, centered
    h=scale*N; top=(N-h)/2
    R=h*0.33; cx=N/2; cy=top+R; tip=(cx, top+h)
    ang=math.asin(R/(tip[1]-cy)); dx=R*math.cos(ang); dy=R*math.sin(ang)
    G=Image.new('L',(N,N),0); g=ImageDraw.Draw(G)
    g.polygon([(cx-dx,cy+dy),(cx+dx,cy+dy),tip],fill=255); g.ellipse([cx-R,cy-R,cx+R,cy+R],fill=255)
    r1=R*0.80; W=Image.new('L',(N,N),0); ImageDraw.Draw(W).ellipse([cx-r1,cy-r1,cx+r1,cy+r1],fill=255)
    r2=R*0.70; B=Image.new('L',(N,N),0); b=ImageDraw.Draw(B)
    b.ellipse([cx-r2,cy-r2,cx+r2,cy+r2],fill=255)
    rin=r2*0.38; gap=r2*0.07
    P=[(cx+rin*math.cos(math.radians(60*i-90)), cy+rin*math.sin(math.radians(60*i-90))) for i in range(6)]
    for i in range(6):
        a,c=P[i],P[(i+1)%6]; ux,uy=c[0]-a[0],c[1]-a[1]; L=math.hypot(ux,uy)
        b.line([a,(a[0]+ux/L*r2*2,a[1]+uy/L*r2*2)],fill=0,width=int(gap))
    b.polygon(P,fill=0)
    disc=Image.new('L',(N,N),0); ImageDraw.Draw(disc).ellipse([cx-r2,cy-r2,cx+r2,cy+r2],fill=255)
    B=ImageChops.multiply(B,disc)
    return G,W,B
def render(size, scale, bg=None, mono=False):
    N=size*4; G,W,B=masks(N,scale)
    if mono:
        a=ImageChops.add(ImageChops.subtract(G,W),B)
        im=Image.new('RGBA',(N,N),(255,255,255,0)); im.putalpha(a)
        im=Image.composite(Image.new('RGBA',(N,N),(255,255,255,255)),im,a)
    else:
        im=Image.new('RGBA',(N,N),bg+(255,) if bg else (255,255,255,0))
        im.paste(GREEN+(255,),(0,0),G); im.paste((255,255,255,255),(0,0),W); im.paste(BLACK+(255,),(0,0),B)
    return im.resize((size,size),Image.LANCZOS)
if __name__ == '__main__':
    out=sys.argv[1]
    render(1024,0.82,bg=(255,255,255)).convert('RGB').save(f'{out}/icon.png')
    render(1024,0.56).save(f'{out}/android-icon-foreground.png')   # inside Android's safe zone
    render(1024,0.56,mono=True).save(f'{out}/android-icon-monochrome.png')
    render(48,0.86,bg=(255,255,255)).convert('RGB').save(f'{out}/favicon.png')
    # In-app logo (tight crop, transparent) and splash screen.
    logo=render(1024,0.98); logo.crop(logo.getbbox()).save(f'{out}/logo.png')
    render(1024,0.5).save(f'{out}/splash-icon.png')
