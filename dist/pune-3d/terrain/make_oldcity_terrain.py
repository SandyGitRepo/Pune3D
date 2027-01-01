import json, numpy as np, sys
from scipy import ndimage as nd, interpolate
from PIL import Image, ImageDraw
crop=np.load('/tmp/dem/crop.npz'); s=crop['s'].astype(np.float64); xx=crop['xx']; zz=crop['zz']
m=json.load(open(sys.argv[1]))
rivers=[w for w in m['water'] if len(w)>=20 and (max(w[0::2])-min(w[0::2]))>100]
# DEM water mask
def rast(xs,zs,cell,x0,z0,nx,nz,polys,grow=0):
    im=Image.new('L',(nx,nz),0); d=ImageDraw.Draw(im)
    for w in polys:
        d.polygon([((w[i]-x0)/cell,(w[i+1]-z0)/cell) for i in range(0,len(w),2)],fill=1)
    a=np.array(im,bool)
    return nd.binary_dilation(a,iterations=grow) if grow else a
dx=xx[1]-xx[0]; dz=zz[1]-zz[0]
dem_w=rast(None,None,dx,xx[0]-dx/2,zz[0]-dz/2,len(xx),len(zz),rivers,grow=1)
# also cells clearly low (river beyond box): below 545
dem_w|= s<545
land=np.where(dem_w,np.nan,s)
# bare-earth: 25th percentile of land in 5x5 window, then smooth
pad=np.pad(land,2,mode='edge'); L=np.full(s.shape,np.nan)
for i in range(s.shape[0]):
    for j in range(s.shape[1]):
        w=pad[i:i+5,j:j+5]; w=w[~np.isnan(w)]
        if w.size>=4: L[i,j]=np.percentile(w,25)
# fill holes by nearest land
idx=nd.distance_transform_edt(np.isnan(L),return_distances=False,return_indices=True)
L=L[tuple(idx)]; L=nd.gaussian_filter(L,1.2)
wl=float(np.percentile(s[dem_w & (s<548)],40)); print('water level DEM',wl)
# resample to 8 m grid
cell=8.0; X0,X1,Z0,Z1=-1080,830,-830,1380
gx=np.arange(X0,X1+0.1,cell); gz=np.arange(Z0,Z1+0.1,cell)
f=interpolate.RegularGridInterpolator((zz[::-1] if dz<0 else zz, xx if dx>0 else xx[::-1]), (L[::-1] if dz<0 else L) if dx>0 else None, bounds_error=False, fill_value=None)
GZ,GX=np.meshgrid(gz,gx,indexing='ij')
Lg=f(np.stack([GZ,GX],-1))
base=float(f([[11.9,5.7]])[0]); print('base (Wada ground) asl',base)
h=Lg-base
# river carve
rw=rast(None,None,cell,X0-cell/2,Z0-cell/2,len(gx),len(gz),rivers)
dist=nd.distance_transform_edt(~rw)*cell
W=wl-base
B=50.0
t=np.clip(dist/B,0,1); t=t*t*(3-2*t)
h=np.where(rw,W-2.5,W+0.3+(h-(W+0.3))*t)
h=nd.gaussian_filter(h,0.6)
# keep Wada block flat at 0 (walls + gate): x -70..85, z -140..105, blend 150 m
ex=np.maximum(np.maximum(-70-GX,GX-85),0); ez=np.maximum(np.maximum(-140-GZ,GZ-105),0)
e=np.hypot(ex,ez); k=np.clip(e/150,0,1); k=k*k*(3-2*k)
h=h*k
q=np.round(h,2)
meta={'x0':X0,'z0':Z0,'cell':cell,'nx':len(gx),'nz':len(gz),'base_asl':round(base,2),'water':round(W,2),'min':float(q.min()),'max':float(q.max())}
print(meta)
lo,hi=q.min(),q.max()
u16=np.round((q-lo)/(hi-lo)*65535).astype('<u2')
open(sys.argv[2]+'.bin','wb').write(u16.tobytes())
meta['src']='Copernicus DEM GLO-30 tile N18 E073; bare-earth estimate (25th pct, 150 m) + river carve from OSM water'
json.dump(meta,open(sys.argv[2]+'.json','w'))
np.save('/tmp/terrsrc/h.npy',q)
for nm,(x,z) in {'Wada':(5.7,11.9),'Dagdusheth':(82.4,341.4),'Mandai':(99.8,730),'Kelkar':(-90,966),'Omkareshwar':(-662.6,-79.7),'Kasba':(201.8,60.1),'PMC metro':(-208,-340),'Laxmi Rd':(-73,524)}.items():
    i=int(round((z-Z0)/cell)); j=int(round((x-X0)/cell)); print(nm, q[i,j], round(q[i,j]+base,1))
