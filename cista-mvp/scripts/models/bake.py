"""
Prepara i modelli Poly Haven (CC0) per l'app: geometria quantizzata, parti per materiale, zone di stiramento.

  1. scarica il modello in glTF 1k da polyhaven.com (o con scripts/models/fetch.py <asset>) dentro data/polyhaven/
  2. aggiungi il modello a SRC/AUTH e le regole delle sue parti in cfg_parts
  3. python3 scripts/models/bake.py  -> src/assets/models/<id>/{mesh.bin, meta.json, nor.jpg, arm.jpg}
"""
import json, struct, os, sys
from common import *
OUT=os.path.join(os.path.dirname(__file__), '..', '..', 'src', 'assets', 'models')
def cfg_parts(model, node, lum, cy):
    if model=='table': return np.array(['body']*len(lum))
    if model=='chair': return np.where(lum<15,'detail','front')
    if model=='cabinet':
        if 'door' in node: return np.where(lum>80,'front','body')
        return np.where((cy<15)&(lum<14),'detail','body')
SRC={'table':'wooden_table_02','chair':'dining_chair_02','cabinet':'modern_wooden_cabinet'}
AUTH={'table':'Serhii Khromov','chair':'James Ray Cock','cabinet':'Patrik Pangerl'}
def clean(z, size):
    # tratti da stirare troppo corti (sbalzi del piano, bordi): restano fissi
    out=[]
    for a,b,s in z:
        if s and (b-a)<max(3,0.08*size): s=0
        if out and out[-1][2]==s: out[-1][1]=b
        else: out.append([a,b,s])
    return out
credits={}
for model,a in SRC.items():
    ns=load(a)
    allP=np.concatenate([n['P'] for n in ns])
    mn=allP.min(0); mx=allP.max(0); c=np.array([(mn[0]+mx[0])/2, mn[1], (mn[2]+mx[2])/2])
    for n in ns: n['P']=n['P']-c
    allP=allP-c; size=allP.max(0)-allP.min(0)
    groups=[]; blobs=[]
    off=0
    def add(b):
        global off
        pad=(-len(b))%4; blobs.append(b+b'\0'*pad); o=off; off+=len(b)+pad; return o
    zsrc=[n for n in ns if not (model=='cabinet' and 'door' in n['name'])]
    zP=np.concatenate([n['P'] for n in zsrc]); zI=[]; k=0
    for n in zsrc: zI.append(n['I']+k); k+=len(n['P'])
    zI=np.concatenate(zI)
    zon=[]
    for ax in range(3):
        z=clean(zones(zP,zI,ax,6), size[ax]) if not (model=='chair') else []
        zon.append(z if any(s for *_ ,s in z) else [])
    for n in ns:
        if model=='cabinet' and n['name'].endswith('door_r'): continue  # le ante si ripetono partendo da quella sinistra
        if model=='cabinet' and 'door' in n['name']:
            # anta a serranda: si tiene solo la parte piatta davanti (la coda curva che rientra nel mobile no)
            keep=n['P'][n['I']][:,:,2].min(1)>19
            n['I']=n['I'][keep]; n['lum']=n['lum'][keep]
        cy=n['P'][n['I']][:,:,1].mean(1)
        parts=cfg_parts(model,n['name'],n['lum'],cy)
        for part in sorted(set(parts)):
            tri=n['I'][parts==part]; used=np.unique(tri); remap=-np.ones(len(n['P']),dtype=np.int64); remap[used]=np.arange(len(used))
            P=n['P'][used]; N=n['N'][used]; UV=n['UV'][used]; I=remap[tri].astype(np.uint32 if len(used)>65535 else np.uint16)
            q0=P.min(0); q1=P.max(0); q=np.round((P-q0)/np.maximum(q1-q0,1e-6)*65535).astype(np.uint16)
            nn=np.round(np.clip(N/np.linalg.norm(N,axis=1,keepdims=True),-1,1)*127).astype(np.int8); nn=np.concatenate([nn,np.zeros((len(nn),1),np.int8)],1)
            uv=np.round(np.clip(UV,0,1)*65535).astype(np.uint16)
            groups.append(dict(node='door' if 'door' in n['name'] else 'body', part=part, v=int(len(used)), i=int(I.size), big=bool(len(used)>65535),
                q0=[round(float(x),3) for x in q0], q1=[round(float(x),3) for x in q1],
                pos=add(q.tobytes()), nor=add(nn.tobytes()), uv=add(uv.tobytes()), idx=add(I.ravel().tobytes())))
    os.makedirs(f'{OUT}/{model}',exist_ok=True)
    open(f'{OUT}/{model}/mesh.bin','wb').write(b''.join(blobs))
    meta=dict(src=a, size=[round(float(x),2) for x in size], zones=zon, groups=groups)
    if model=='cabinet':
        dl=[n for n in ns if n['name'].endswith('door_l')][0]
        dx=dl['P'][np.unique(dl['I'])][:,0]
        meta['doors']=dict(x0=-120.0, x1=120.0, gap=1.0, dx0=round(float(dx.min()),2), dw=round(float(dx.max()-dx.min()),2))
    json.dump(meta, open(f'{OUT}/{model}/meta.json','w'), separators=(',',':'))
    for m in ['nor_gl','arm']:
        im=Image.open(f'{PH}/{a}/textures/{a}_{m}_1k.jpg').convert('RGB').resize((512,512),Image.LANCZOS)
        im.save(f'{OUT}/{model}/{m.split("_")[0]}.jpg',quality=85)
    credits[model]=dict(asset=a, url=f'https://polyhaven.com/a/{a}', author=AUTH[model], license='CC0')
    print(model, 'size',meta['size'], 'groups',[(g['node'],g['part'],g['v']) for g in groups], 'zones',[len(z) for z in zon], os.path.getsize(f'{OUT}/{model}/mesh.bin'))
json.dump(credits, open(f'{OUT}/credits.json','w'), indent=1)
