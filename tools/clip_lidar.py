# clip one LAZ to the campus box -> compact npz (UTM15 metres)
import sys,laspy,numpy as np
f,out=sys.argv[1:3];E0,E1,N0,N1=395250,397500,3322450,3324950
X=[];tot=0
with laspy.open(f) as r:
    print(f,r.header.point_count,r.header.point_format.id,r.header.mins,r.header.maxs)
    try: print(r.header.parse_crs().name)
    except Exception as e: print('crs?',e)
    for p in r.chunk_iterator(6_000_000):
        x=np.asarray(p.x);y=np.asarray(p.y);m=(x>E0)&(x<E1)&(y>N0)&(y<N1)
        c=np.asarray(p.classification);m&=~np.isin(c,[7,18])
        X.append((x[m]-E0,y[m]-N0,np.asarray(p.z)[m],c[m],np.asarray(p.return_number)[m],np.asarray(p.number_of_returns)[m]))
a=[np.concatenate(v) for v in zip(*X)]
print(len(a[0]),dict(zip(*[v.tolist() for v in np.unique(a[3],return_counts=True)])),np.percentile(a[2],[0,1,50,99,100]))
np.savez(out,xyz=np.stack(a[:3],1).astype('f4'),c=a[3].astype('u1'),rn=a[4].astype('u1'),nr=a[5].astype('u1'))
