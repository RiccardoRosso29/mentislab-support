import json
import numpy as np
from PIL import Image
import os
# cartella con i modelli Poly Haven scaricati (formato glTF 1k): <PH>/<asset>/<asset>.gltf, .bin, textures/
PH=os.environ.get('PH_DIR', os.path.join(os.path.dirname(__file__), '..', '..', 'data', 'polyhaven'))
def quat_mat(q):
    x,y,z,w=q
    return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def load(a, rot_y=0):
    """primitive del modello (una per materiale), in cm, con colore medio di ogni triangolo e le sue texture"""
    g=json.load(open(f'{PH}/{a}/{a}.gltf')); b=open(f'{PH}/{a}/'+g['buffers'][0]['uri'],'rb').read()
    def arr(i):
        acc=g['accessors'][i]; bv=g['bufferViews'][acc['bufferView']]
        n={'SCALAR':1,'VEC2':2,'VEC3':3}[acc['type']]; dt={5126:np.float32,5123:np.uint16,5125:np.uint32}[acc['componentType']]
        x=np.frombuffer(b,dtype=dt,count=acc['count']*n,offset=bv.get('byteOffset',0)+acc.get('byteOffset',0))
        return x.reshape(-1,n) if n>1 else x
    def uri(tex):
        return g['images'][g['textures'][tex['index']]['source']]['uri'] if tex else None
    imgs={}
    def img(u):
        if u not in imgs: imgs[u]=np.asarray(Image.open(f'{PH}/{a}/{u}').convert('RGB')).astype(float)
        return imgs[u]
    ry=quat_mat([0,np.sin(np.radians(rot_y)/2),0,np.cos(np.radians(rot_y)/2)])
    out=[]
    for n in g['nodes']:
        if n.get('mesh') is None: continue
        R=quat_mat(n['rotation']) if 'rotation' in n else np.eye(3); T=np.array(n.get('translation',[0,0,0]))
        for pr in g['meshes'][n['mesh']]['primitives']:
            mat=g['materials'][pr.get('material',0)]
            pbr=mat.get('pbrMetallicRoughness',{})
            tx=dict(diff=uri(pbr.get('baseColorTexture')), nor=uri(mat.get('normalTexture')), arm=uri(mat.get('occlusionTexture')) or uri(pbr.get('metallicRoughnessTexture')))
            P=arr(pr['attributes']['POSITION']).astype(np.float64); N=arr(pr['attributes']['NORMAL']).astype(np.float64); UV=arr(pr['attributes']['TEXCOORD_0']).astype(np.float64)
            I=arr(pr['indices']).reshape(-1,3).astype(np.int64)
            P=(P@R.T+T)@ry.T; N=(N@R.T)@ry.T
            c=UV[I].mean(1)
            if tx['diff']:
                d=img(tx['diff']); h,w,_=d.shape
                col=d[(np.mod(c[:,1],1)*h*0.999).astype(int),(np.mod(c[:,0],1)*w*0.999).astype(int)]
            else:
                col=np.tile(np.array(pbr.get('baseColorFactor',[1,1,1,1])[:3])*255,(len(I),1))
            out.append(dict(name=n['name'], mat=mat['name'], P=P*100, N=N, UV=UV, I=I, lum=col.mean(1), col=col, tex=tx))
    return out
def zones(P,I,axis,thr):
    t=P[I][:,:,axis]; lo=t.min(1); hi=t.max(1); short=(hi-lo)<thr
    a0,a1=P[:,axis].min(),P[:,axis].max()
    iv=sorted(zip(lo[short],hi[short])); fixed=[]
    for l,h in iv:
        if fixed and l<=fixed[-1][1]+0.3: fixed[-1][1]=max(fixed[-1][1],h)
        else: fixed.append([l,h])
    out=[]; cur=a0
    for l,h in fixed:
        if l>cur+0.01: out.append([cur,l,1])
        out.append([max(l,cur),h,0]); cur=max(cur,h)
    if cur<a1-0.01: out.append([cur,a1,1])
    return [[round(float(x),2),round(float(y),2),s] for x,y,s in out if y-x>0.01]
