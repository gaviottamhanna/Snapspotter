# Regenerates app icons, splash and logo from the original logo image.
# Usage: python3 scripts/make_assets.py path/to/logo.jpg   (run from the project root)
from PIL import Image, ImageFilter
import numpy as np, sys
import os
S=os.environ.get('PREVIEW_DIR', '/tmp/')
src=Image.open(sys.argv[1]).convert('RGB')
a=np.asarray(src).astype(int)[99:]
H,W,_=a.shape
mx=a.max(2); mn=a.min(2); sat=mx-mn; lum=a.mean(2)
yy=np.arange(H)[:,None]*np.ones((1,W))
xx=np.ones((H,1))*np.arange(W)[None,:]
inside_shutter=(xx-478)**2+(yy-363)**2 < 172**2   # keep the white behind the shutter blades
cand=((mn>225)|((sat<30)&(lum>25)&(yy>0.6*H)))&~inside_shutter   # white, or grey shadow under the rings
bg=np.zeros_like(cand); bg[0,:]=bg[-1,:]=bg[:,0]=bg[:,-1]=True; bg&=cand
while True:   # flood fill from the border through candidate pixels
    g=bg.copy()
    g[1:]|=bg[:-1]; g[:-1]|=bg[1:]; g[:,1:]|=bg[:,:-1]; g[:,:-1]|=bg[:,1:]
    g&=cand
    if (g==bg).all(): break
    bg=g
print('background fraction', round(bg.mean(),3))
near=np.asarray(Image.fromarray((bg*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5)))>0
edge=near&~bg
alpha=np.ones((H,W)); rgb=a.astype(float)
ca=np.clip(((255-a).max(2)/255.0-0.02)/0.98,0,1)
use=edge&(sat<60)
alpha[use]=ca[use]
un=(a-(1-ca[...,None])*255)/np.maximum(ca[...,None],1e-3)
rgb[use]=np.clip(un[use],0,255)
alpha[bg]=0
# keep only shapes connected to the logo (drops stray bits of the shadow); bird feathers touch the ring
solid=alpha>0.05
keep=np.zeros_like(solid); keep[600,470]=True   # a point inside the green pin
grow=np.asarray(Image.fromarray((solid*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9)))>0  # bridge tiny gaps
while True:
    g=keep.copy(); g[1:]|=keep[:-1]; g[:-1]|=keep[1:]; g[:,1:]|=keep[:,:-1]; g[:,:-1]|=keep[:,1:]
    g&=grow
    if (g==keep).all(): break
    keep=g
alpha[~keep]=0
logo=Image.fromarray(np.dstack([rgb,alpha*255]).astype(np.uint8),'RGBA'); logo=logo.crop(logo.getbbox()); print('logo size',logo.size)
def fit(img,box):
    r=min(box/img.width,box/img.height); return img.resize((round(img.width*r),round(img.height*r)),Image.LANCZOS)
def canvas(size,inner,bgc=(255,255,255,0)):
    c=Image.new('RGBA',(size,size),bgc); l=fit(logo,inner); c.alpha_composite(l,((size-l.width)//2,(size-l.height)//2)); return c
fit(logo,1024).save('assets/logo.png')
canvas(1024,820,(255,255,255,255)).convert('RGB').save('assets/icon.png')
canvas(1024,900).save('assets/splash-icon.png')
canvas(1024,600).save('assets/android-icon-foreground.png')
Image.new('RGB',(1024,1024),(255,255,255)).save('assets/android-icon-background.png')
fg=np.asarray(canvas(1024,600)); mono=np.zeros_like(fg); mono[...,3]=fg[...,3]; Image.fromarray(mono,'RGBA').save('assets/android-icon-monochrome.png')
canvas(256,240,(255,255,255,255)).resize((48,48),Image.LANCZOS).convert('RGB').save('assets/favicon.png')
sheet=Image.new('RGBA',(840,300),(240,240,240,255))
for i,bgc in enumerate([(255,255,255,255),(46,125,50,255),(40,40,40,255)]):
    t=Image.new('RGBA',(260,260),bgc); l=fit(logo,240); t.alpha_composite(l,((260-l.width)//2,(260-l.height)//2)); sheet.alpha_composite(t,(20+i*275,20))
sheet.save(S+'icon_sheet2.png')
