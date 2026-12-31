"""Make a 16-bit 8 m height grid for one Pune3D place from Copernicus GLO-30 (N18 E073).
usage: make_place_terrain.py DEM.npy wada_map.json LAT0 LON0 OUT_PREFIX [margin_m]
Heights are metres relative to the ground at the place origin (its landmark stays at y=0).
x = east metres, z = south metres (north = -z), equirectangular about the origin, like the site."""
import json, sys, math, numpy as np
from scipy import ndimage as nd, interpolate
from PIL import Image, ImageDraw
dem=np.load(sys.argv[1]).astype(np.float64)       # rows: 19N -> 18N, cols 73E -> 74E, pixel-is-point
m=json.load(open(sys.argv[2])); lat0=float(sys.argv[3]); lon0=float(sys.argv[4]); out=sys.argv[5]
margin=float(sys.argv[6]) if len(sys.argv)>6 else 250
MLAT=111132.92-559.82*math.cos(2*math.radians(lat0)); MLON=111412.84*math.cos(math.radians(lat0))
xs=[];zs=[]
for k in ('roads','buildings','water','green'):
    for p in m.get(k,[]):
        if k=='roads': p=p[:4]          # road = [x1,z1,x2,z2,width,type]
        xs+=p[0::2]; zs+=p[1::2]
xs=np.array(xs);zs=np.array(zs)
X0=math.floor((np.percentile(xs,0.5)-margin)/8)*8; X1=math.ceil((np.percentile(xs,99.5)+margin)/8)*8
Z0=math.floor((np.percentile(zs,0.5)-margin)/8)*8; Z1=math.ceil((np.percentile(zs,99.5)+margin)/8)*8
# DEM crop (with 400 m pad) in local metres
def lonlat(x,z): return lon0+x/MLON, lat0-z/MLAT
la,lo=lonlat(X0-400,Z0-400); lb,hb=lonlat(X1+400,Z1+400)
c0=int((la-73)*3600); c1=int((lb-73)*3600)+2; r0=int((19-lo)*3600); r1=int((19-hb)*3600)+2
s=dem[r0:r1,c0:c1]
xx=((73+np.arange(c0,c1)/3600)-lon0)*MLON; zz=-((19-np.arange(r0,r1)/3600)-lat0)*MLAT   # zz increasing
dx=xx[1]-xx[0]; dz=zz[1]-zz[0]
rivers=[w for w in m.get('water',[]) if len(w)>=8 and ((max(w[0::2])-min(w[0::2]))>60 or (max(w[1::2])-min(w[1::2]))>60)]
def rast(cell,x0,z0,nx,nz,polys,grow=0):
    im=Image.new('L',(nx,nz),0); d=ImageDraw.Draw(im)
    for w in polys: d.polygon([((w[i]-x0)/cell,(w[i+1]-z0)/cell) for i in range(0,len(w)-1,2)],fill=1)
    a=np.array(im,bool); return nd.binary_dilation(a,iterations=grow) if grow else a
dem_w=rast(dx,xx[0]-dx/2,zz[0]-dz/2,len(xx),len(zz),rivers,grow=1) if rivers else np.zeros(s.shape,bool)
land=np.where(dem_w,np.nan,s)
# bare-earth estimate: 25th percentile of land in a 5x5 (150 m) window; keep steep hills (big local range) closer to raw
pad=np.pad(land,2,mode='edge'); L=np.full(s.shape,np.nan); R=np.zeros(s.shape)
from numpy.lib.stride_tricks import sliding_window_view as sw
W5=sw(pad,(5,5)).reshape(s.shape[0],s.shape[1],25)
L=np.nanpercentile(W5,25,axis=2); R=np.nanmax(W5,axis=2)-np.nanmin(W5,axis=2)
idx=nd.distance_transform_edt(np.isnan(L),return_distances=False,return_indices=True); L=L[tuple(idx)]
raw=np.where(np.isnan(land),L,land)
R=np.nan_to_num(R,nan=0.0)
hill=np.clip((nd.gaussian_filter(R,2)-25)/30,0,1)            # local relief >25 m over 150 m -> hill, trust raw more
L=nd.gaussian_filter(L,1.2); L=L*(1-0.6*hill)+nd.gaussian_filter(raw,0.8)*0.6*hill
f=interpolate.RegularGridInterpolator((zz,xx),L,bounds_error=False,fill_value=None)
cell=8.0; gx=np.arange(X0,X1+0.1,cell); gz=np.arange(Z0,Z1+0.1,cell)
GZ,GX=np.meshgrid(gz,gx,indexing='ij'); Lg=f(np.stack([GZ,GX],-1))
base=float(f([[0,0]])[0]); h=Lg-base
W=None; levels=[]
if rivers:
    allw=np.zeros(GX.shape,bool); bed=np.full(GX.shape,np.inf); lev=np.full(GX.shape,np.nan)
    for w in m['water']:
        if len(w)<6: levels.append(None); continue
        r=rast(cell,X0-cell/2,Z0-cell/2,len(gx),len(gz),[w])
        if not r.any(): levels.append(None); continue
        ring=nd.binary_dilation(r,iterations=3)&~r
        lv=float(np.percentile(h[ring],15))-0.3 if ring.any() else float(np.median(h[r]))
        levels.append(round(lv,2)); lev[r]=np.where(np.isnan(lev[r]),lv,np.minimum(lev[r],lv)); allw|=r
    if allw.any():
        idx=nd.distance_transform_edt(~allw,return_distances=True,return_indices=True)
        dist=idx[0]*cell; nl=lev[tuple(idx[1])]
        t=np.clip(dist/50,0,1); t=t*t*(3-2*t)
        bank=(nl+0.3)+np.maximum(h-(nl+0.3),0)*t     # banks never dip below the water next to them
        h=np.where(allw,lev-2.5,np.where(dist<50,bank,h))
        h=nd.gaussian_filter(h,0.6); W=float(np.nanmedian(lev))
# keep 120 m around the origin landmark at y=0 (blended over 150 m), but only where it is already near-flat,
# so a terrace is never cut into a hillside (e.g. ftii, whose origin is on Vetal Hill's slope)
near=np.hypot(GX,GZ)<200; relief=float(h[near].max()-h[near].min())
flat=relief<8
if flat:
    e=np.maximum(np.hypot(GX,GZ)-120,0); k=np.clip(e/150,0,1); k=k*k*(3-2*k); h=h*k
q=np.round(h,2); lo_,hi_=float(q.min()),float(q.max())
meta={'x0':X0,'z0':Z0,'cell':cell,'nx':len(gx),'nz':len(gz),'base_asl':round(base,2),'water':(round(W,2) if W is not None else None),'water_levels':levels,'min':lo_,'max':hi_,'origin_flattened':flat,
      'src':'Copernicus DEM GLO-30 tile N18 E073; bare-earth estimate (25th pct, 150 m, hills kept) + river carve from OSM water'}
open(out+'.bin','wb').write(np.round((q-lo_)/max(hi_-lo_,1e-6)*65535).astype('<u2').tobytes())
json.dump(meta,open(out+'.json','w')); np.save(out+'.npy',q)
print(json.dumps({k:v for k,v in meta.items() if k!='src'}))
