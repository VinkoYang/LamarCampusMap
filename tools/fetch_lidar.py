# ranged parallel download (8 connections per file)
import sys,urllib.request,concurrent.futures as cf,time
B='https://rockyweb.usgs.gov/vdelivery/Datasets/Staged/Elevation/LPC/Projects'
D=B+'/TX_Statewide_D24/TX_Statewide_1_D24/LAZ/USGS_LPC_TX_Statewide_D24_5RUP'
J={'a945225':D+'945225.laz','a960225':D+'960225.laz','a960240':D+'960240.laz','b3963240':B+'/USGS_LPC_TX_Neches_B1_2016_LAS_2018/laz/USGS_LPC_TX_Neches_B1_2016_15RUP3963240_LAS_2018.laz'}
C=4<<20
def size(u):
    return int(urllib.request.urlopen(urllib.request.Request(u,method='HEAD'),timeout=30).headers['Content-Length'])
def part(a):
    u,s,e=a
    for k in range(6):
        try:
            d=urllib.request.urlopen(urllib.request.Request(u,headers={'Range':f'bytes={s}-{e}'}),timeout=60).read()
            if len(d)==e-s+1:return d
        except Exception as x: time.sleep(1+k)
    raise SystemExit('failed '+u)
t=time.time()
with cf.ThreadPoolExecutor(12) as ex:
    for n,u in J.items():
        z=size(u);d=b''.join(ex.map(part,[(u,s,min(s+C,z)-1) for s in range(0,z,C)]))
        assert len(d)==z and d[:4]==b'LASF';open(f'{sys.argv[1]}/{n}.laz','wb').write(d);print(n,z,round(time.time()-t),flush=True)
