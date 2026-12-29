import math,urllib.request,io,numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
Z=10;W,E,Sx,N=34.95,36.75,32.95,34.8
def xt(l):return (l+180)/360*2**Z
def yt(a):r=math.radians(a);return (1-math.asinh(math.tan(r))/math.pi)/2*2**Z
x0,x1,y0,y1=int(xt(W)),int(xt(E)),int(yt(N)),int(yt(Sx))
def g(t):
    x,y=t;return t,Image.open(io.BytesIO(urllib.request.urlopen(f'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{Z}/{x}/{y}.png',timeout=30).read())).convert('RGB')
M=Image.new('RGB',((x1-x0+1)*256,(y1-y0+1)*256))
with ThreadPoolExecutor(6) as ex:
    for (x,y),im in ex.map(g,[(x,y) for x in range(x0,x1+1) for y in range(y0,y1+1)]):M.paste(im,((x-x0)*256,(y-y0)*256))
a=np.asarray(M).astype(float);h=a[...,0]*256+a[...,1]+a[...,2]/256-32768
c=h[int((yt(N)-y0)*256):int((yt(Sx)-y0)*256),int((xt(W)-x0)*256):int((xt(E)-x0)*256)]
np.save('h.npy',c);print(c.shape,c.min(),c.max())
