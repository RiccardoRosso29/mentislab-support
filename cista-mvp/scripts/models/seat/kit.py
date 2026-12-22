"""kit degli imbottiti piccoli: sedute, schienale, pouf, cuscino spesso e cuscino da appoggio -> out/
Coordinate in cm: x centro 0, y da terra del pezzo, z avanti. Serve la cartella sofa nel PYTHONPATH."""
import bpy,os,json,math,bmesh,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; OUT='out'; os.makedirs(OUT,exist_ok=True)
def mesh(n,P,F,mods=True):
    used=np.unique(np.concatenate([np.ravel(f) for f in F])); m=np.full(len(P),-1); m[used]=np.arange(len(used))
    me=bpy.data.meshes.new(n); me.from_pydata(P[used].tolist(),[],[[int(m[i]) for i in f] for f in F]); o=bpy.data.objects.new(n,me); sc.collection.objects.link(o); me.shade_smooth(); return o
def sel(os_,act):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in os_]; bpy.context.view_layer.objects.active=act
def app(o):
    sel([o],o)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
from shape import drape
hi={}; lows={}; seams={}
def dec(o,t):
    n=sum(len(p.vertices)-2 for p in o.data.polygons); m=o.modifiers.new('d','DECIMATE'); m.ratio=min(1,t/n); app(o); o.data.shade_smooth(); return o
# nome: gonfiore massimo oltre la forma, forza delle grinze, triangoli
SET=dict(pad=(.011,1.,1500),disc=(.012,1.,1500),chairback=(.010,1.,1500),cube=(.012,.8,2000),drum=(.012,.8,2000),floor=(.016,1.,1800))
for n,(c,amp,t) in SET.items():
    P,F,L=drape(n+'.npz',c,amp); P[:,2]-=P[:,2].min(); hi[n]=mesh(n,P,F); s=hi[n].modifiers.new('s','SUBSURF'); s.levels=s.render_levels=1; app(hi[n]); lows[n]=dec(mesh('L_'+n,P,F),t); seams[n]=P[L]
q=np.load('pillow.npz'); Q=q['co'].copy(); Q[:,2]*=.14/np.ptp(Q[:,2]); Q[:,2]-=Q[:,2].min(); hi['pillow']=mesh('pillow',Q,q['faces']); s=hi['pillow'].modifiers.new('s','SUBSURF'); s.levels=1; app(hi['pillow']); lows['pillow']=dec(mesh('L_p',Q,q['faces']),1500)
def pipe(loops,r=.0032,n=5):
    """bordino cucito: un tubicino lungo ogni cucitura"""
    V=[];Fc=[]
    for lp in loops:
        p=lp[::2]; m=len(p); c=p.mean(0); T=np.roll(p,-1,0)-np.roll(p,1,0); T/=np.linalg.norm(T,axis=1,keepdims=True); U=np.array([0,0,1.]); B=np.cross(T,U); B/=np.linalg.norm(B,axis=1,keepdims=True); N=np.cross(B,T); b0=len(V)
        for i in range(m):
            for k in range(n): a=2*math.pi*k/n; V.append(p[i]+r*(math.cos(a)*B[i]+math.sin(a)*N[i]))
        for i in range(m):
            for k in range(n): j=(i+1)%m; h=(k+1)%n; Fc.append([b0+i*n+k,b0+i*n+h,b0+j*n+h,b0+j*n+k])
    return mesh('pipe',np.array(V),Fc)
pipes={n:pipe(seams[n]) for n in seams}
os_=list(lows.values()); sel(os_,os_[0]); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(80),island_margin=.004); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=.004,rotate=True); bpy.ops.object.mode_set(mode='OBJECT')
for o in os_:
    u=o.data.uv_layers.active.data; a=np.empty(len(u)*2,np.float32); u.foreach_get('uv',a); u.foreach_set('uv',a*.965)
sc.render.engine='CYCLES'; w=bpy.data.worlds.new('w'); sc.world=w; w.light_settings.distance=.2
b=sc.render.bake; b.use_selected_to_active=True; b.cage_extrusion=.014; b.max_ray_distance=.04; b.margin=10; b.normal_g='POS_Y'
for o in [*hi.values(),*lows.values(),*pipes.values()]: o.hide_render=True
def bake(kind,samp,res):
    im=bpy.data.images.new(kind,res,res,float_buffer=True); im.colorspace_settings.name='Non-Color'; im.generated_color=(.5,.5,1,1) if kind=='NORMAL' else (1,1,1,1)
    for n in lows:
        o,h=lows[n],hi[n]; m=bpy.data.materials.new('b'); m.use_nodes=True; tn=m.node_tree.nodes.new('ShaderNodeTexImage'); tn.image=im; m.node_tree.nodes.active=tn; o.data.materials.clear(); o.data.materials.append(m)
        if not h.data.materials: h.data.materials.append(bpy.data.materials.new('hm'))
        o.hide_render=h.hide_render=False; sel([h,o],o); sc.cycles.samples=samp; bpy.ops.object.bake(type=kind,use_clear=False,margin=10); o.hide_render=h.hide_render=True
    a=np.clip(np.array(im.pixels[:],np.float32).reshape(res,res,4)[::-1,:,:3],0,1); n=int(res*.025)
    if kind=='AO': a=np.stack([np.maximum(gaussian_filter(a[...,0],1.)**1.1,.4)]*3,-1); a[:n,-n:]=.95
    else: a[:n,-n:]=(.5,.5,1)
    return Image.fromarray((a*255+.5).astype(np.uint8))
bake('NORMAL',4,1024).save(f'{OUT}/nor0.jpg',quality=88,subsampling=0); bake('AO',64,512).save(f'{OUT}/arm0.jpg',quality=84)
def tri(o,flat=False):
    me=o.data; me.calc_loop_triangles(); n=len(me.loops); vi=np.array([l.vertex_index for l in me.loops]); co=np.array([v.co for v in me.vertices]); no=np.array([c.vector for c in me.corner_normals])
    uv=np.array([x.uv for x in me.uv_layers.active.data]) if (me.uv_layers and not flat) else np.full((n,2),(.99,.99))
    T=np.array([t.loops for t in me.loop_triangles]); X=co[vi]; key=np.concatenate([X.round(5),no.round(2),uv.round(5)],1); _,f,inv=np.unique(key,axis=0,return_index=True,return_inverse=True)
    cv=lambda a: np.stack([a[:,0],a[:,2],-a[:,1]],1); return cv(X[f])*100,cv(no[f]),np.stack([uv[f][:,0],1-uv[f][:,1]],1),inv.ravel()[T]
blobs=[]; off=0; groups=[]; size={}
def add(x):
    global off
    pad=(-len(x))%4; blobs.append(x+b'\0'*pad); o=off; off+=len(x)+pad; return o
def emit(node,tex,g,pipe=False):
    X,Nn,U,T=g; q0,q1=X.min(0),X.max(0); qq=np.round((X-q0)/np.maximum(q1-q0,1e-6)*65535).astype(np.uint16); nn=np.round(Nn/np.linalg.norm(Nn,axis=1,keepdims=True)*127).astype(np.int8); nn=np.concatenate([nn,np.zeros((len(nn),1),np.int8)],1); assert len(X)<65536
    groups.append(dict(node=node,part='front',pipe=pipe,tex=tex,v=len(X),i=int(T.size),big=False,q0=q0.round(3).tolist(),q1=q1.round(3).tolist(),pos=add(qq.tobytes()),nor=add(nn.tobytes()),uv=add(np.round(np.clip(U,0,1)*65535).astype(np.uint16).tobytes()),idx=add(T.astype(np.uint16).ravel().tobytes())))
    if not pipe: size[node]=dict(lo=q0.round(2).tolist(),hi=q1.round(2).tolist())
for n in lows: emit(n,0,tri(lows[n]))
for n in pipes: emit(n,-1,tri(pipes[n],True),True)
open(f'{OUT}/mesh.bin','wb').write(b''.join(blobs)); json.dump(dict(src='cista-seat',size=[1,1,1],zones=[],groups=groups,tex=1,pieces=size),open(f'{OUT}/meta.json','w'),separators=(',',':'))
print(size,{f:os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)})
