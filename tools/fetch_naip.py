import sys,rasterio,json,urllib.request
from rasterio.windows import from_bounds
from rasterio.warp import transform_bounds
href=sys.argv[1];out=sys.argv[2]
sas=json.load(urllib.request.urlopen('https://planetarycomputer.microsoft.com/api/sas/v1/token/naip'))['token']
with rasterio.open('/vsicurl/'+href+'?'+sas) as s:
    print(s.crs,s.bounds,s.res,s.count)
    b=transform_bounds('EPSG:26915',s.crs,395300,3322300,397500,3324900)
    w=from_bounds(*b,s.transform).round_offsets().round_lengths()
    a=s.read(window=w,boundless=True)
    p=dict(driver='GTiff',height=a.shape[1],width=a.shape[2],count=a.shape[0],dtype=a.dtype,crs=s.crs,transform=s.window_transform(w),compress='deflate')
    with rasterio.open(out,'w',**p) as d:d.write(a)
    print(a.shape,a.mean(axis=(1,2)),(a.sum(0)==0).mean())
