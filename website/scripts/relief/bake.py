import numpy as np
from PIL import Image
h=np.load('h.npy');H0,W0=h.shape
sea=(h<=0)
hh=np.clip(h,0,3100)
def rs(a,w,hgt,m=Image.BICUBIC):return np.asarray(Image.fromarray(a.astype(np.float32),mode='F').resize((w,hgt),m))
w=1024;ht=round(w*H0/W0)
a=rs(hh,w,ht);px=166000/w
def shift(a,dx,dy):
    a=np.pad(a,((abs(dy),)*2,(abs(dx),)*2),mode='edge');return np.roll(a,(dy,dx),(0,1))[abs(dy):a.shape[0]-abs(dy),abs(dx):a.shape[1]-abs(dx)]
EX=2.4
gx=np.gradient(a,axis=1)/px*EX;gy=np.gradient(a,axis=0)/px*EX
n=np.sqrt(gx**2+gy**2+1);nx=-gx/n;ny=gy/n   # +ny = north
# sky visibility: average horizon angle in 12 directions
vis=np.zeros_like(a)
for k in range(12):
    t=k*np.pi/6;m=np.zeros_like(a)
    for d in (1,2,4,7,12,20,32):
        dx,dy=int(round(np.cos(t)*d)),int(round(np.sin(t)*d))
        s=shift(a,dx,dy) if (dx or dy) else a
        m=np.maximum(m,(s-a)*3.2/(px*np.hypot(dx,dy)))
    vis+=1-m/np.sqrt(1+m*m)
vis/=12
rgb=np.stack([nx*.5+.5,ny*.5+.5,np.clip((vis-.35)/.65,0,1)],-1)
Image.fromarray((rgb*255).round().clip(0,255).astype('uint8')).save('relief.webp',quality=84,method=6)
w2=384;h2=round(w2*H0/W0)
b=np.sqrt(np.clip(rs(hh,w2,h2,Image.BOX),0,3100)/3100);s=rs(sea.astype(float),w2,h2,Image.BOX)
Image.fromarray((np.stack([b,s,b*0],-1)*255).round().astype('uint8')).save('height.webp',lossless=True,method=6)
print(ht/w,vis.min(),vis.max())
Image.fromarray((rgb*255).astype('uint8')).save('r.png')
