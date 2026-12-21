"""kit del divano: ogni pezzo separato, ad alta e bassa definizione, con rilievo e ombre -> out/
Coordinate di ogni pezzo in cm: x centro 0, y da terra del pezzo, fronte verso +z."""
import bpy,sys,os,json,math,bmesh,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
import build
from build import mesh,tube,smoothloop,rbox
from shape import shape,drape
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; build.sc=sc
OUT='out'; os.makedirs(OUT,exist_ok=True); [os.remove(f'{OUT}/{f}') for f in os.listdir(OUT)]
CW=.778
to_b=lambda x,h,z: np.stack([x,-z,h],1)     # x, altezza, fronte -> blender
hi={}; pipes={}
def piece(name,P,F,L,pipe=.0036,loops=(0,1)):
    lo,up=P.min(0),P.max(0); c=np.array([(lo[0]+up[0])/2,(lo[1]+up[1])/2,lo[2]]); P=P-c
    o=mesh(name,P,F,'x'); o.modifiers.new('s','SUBSURF').levels=1; o.modifiers['s'].render_levels=1; hi[name]=o
    pipes[name]=[(smoothloop(P[L[q]]),pipe) for q in loops]; return c
P,F,L=shape('seat.npz','seat',W=CW-.014,side=.006,crown=.028); piece('seat',P,F,L)
P,F,L=shape('back.npz','back',W=CW-.014,crown=.04,side=.008); piece('back',P,F,L)
AR=lambda P,t: np.stack([-(P[:,2]),-P[:,0],P[:,1]],1)  # profondità lungo x locale: rotazione propria, il fronte va a -y
P,F,L=shape('arm.npz','arm',W=.944,D=.50,H=.154,crown=.008,side=.008,bow=.001); piece('armSquare',AR(P,0),F,L)
P,F,L=drape('slim.npz',c=.003,amp=.16,it=200); piece('armSlim',AR(P,0),F,L)
P,F,L=drape('round.npz',c=.005,amp=.42,it=120); piece('armRound',np.stack([P[:,0],-P[:,2],P[:,1]],1),F,L)
d=np.load('pillow.npz'); P=d['co'].copy(); P[:,2]*=.135/np.ptp(P[:,2]); piece('pillow',np.stack([P[:,0],-P[:,2],P[:,1]],1),d['faces'],d['loops'],pipe=.0028,loops=(0,))
def low(src,tris):
    o=src.copy(); o.data=src.data.copy(); o.modifiers.clear(); o.name='L_'+src.name; sc.collection.objects.link(o)
    if src.name=='seat':
        bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.normal.z<-.6],context='FACES'); bm.to_mesh(o.data)
    n=sum(len(p.vertices)-2 for p in o.data.polygons); m=o.modifiers.new('d','DECIMATE'); m.ratio=min(1,tris/n)
    sel([o],o); bpy.ops.object.modifier_apply(modifier='d'); o.data.shade_smooth(); return o
def sel(os_,act):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in os_]; bpy.context.view_layer.objects.active=act
lows={n:low(hi[n],t) for n,t in dict(seat=4200,back=4200,armSquare=6500,armSlim=4500,armRound=6500,pillow=2600).items()}
sets=[['seat','back'],['armSquare','armSlim','armRound','pillow']]
for s in sets:
    os_=[lows[n] for n in s]; sel(os_,os_[0]); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66),island_margin=.006); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=.006,rotate=True); bpy.ops.object.mode_set(mode='OBJECT')
    for o in os_:
        u=o.data.uv_layers.active.data; a=np.empty(len(u)*2,np.float32); u.foreach_get('uv',a); u.foreach_set('uv',a*.965)
sc.render.engine='CYCLES'; w=bpy.data.worlds.new('w'); sc.world=w; w.light_settings.distance=.25
b=sc.render.bake; b.use_selected_to_active=True; b.cage_extrusion=.010; b.max_ray_distance=.03; b.margin=10; b.normal_g='POS_Y'
# vicini del cuscino: seduta e schienale affiancati, per le ombre di contatto
nb=[]
def clone(n,x,y,z):
    o=bpy.data.objects.new('n',hi[n].data); o.location=(x,y,z); sc.collection.objects.link(o); nb.append((n,o))
for n in('seat','back'):
    for sx in(-1,1): clone(n,sx*CW,0,0)
clone('back',0,.27,.155); nb[-1]=('seat',nb[-1][1]); clone('seat',0,-.27,-.155); nb[-1]=('back',nb[-1][1])
for o in list(hi.values())+list(lows.values())+[o for _,o in nb]: o.hide_render=True
def bake(k,s,kind,samp,res,ctx=False):
    im=bpy.data.images.new(f'{kind}{k}{ctx}',res,res,float_buffer=True); im.colorspace_settings.name='Non-Color'; im.generated_color=(.5,.5,1,1) if kind=='NORMAL' else (1,1,1,1)
    for n in s:
        o,h=lows[n],hi[n]; m=bpy.data.materials.new('b'); m.use_nodes=True; t=m.node_tree.nodes.new('ShaderNodeTexImage'); t.image=im; m.node_tree.nodes.active=t; o.data.materials.clear(); o.data.materials.append(m)
        if not h.data.materials: h.data.materials.append(bpy.data.materials.new('hm'))
        o.hide_render=h.hide_render=False
        for q,x in nb: x.hide_render=not(ctx and q==n)
        sel([h,o],o); sc.cycles.samples=samp; bpy.ops.object.bake(type=kind,use_clear=False,margin=10); o.hide_render=h.hide_render=True
    a=np.clip(np.array(im.pixels[:],np.float32).reshape(res,res,4)[::-1,:,:3],0,1); n=int(res*.025)
    if kind=='AO': a=np.stack([np.maximum(gaussian_filter(a[...,0],1.0*res/1024)**.75,.35)]*3,-1); a[:n,-n:]=.88
    else: a[:n,-n:]=(.5,.5,1)
    return Image.fromarray((a*255+.5).astype(np.uint8))
for k,s in enumerate(sets):
    bake(k,s,'NORMAL',4,1024).save(f'{OUT}/nor{k}.jpg',quality=90,subsampling=0)
    if k==0: bake(k,s,'AO',96,512,True).save(f'{OUT}/ctx{k}.jpg',quality=86)
    bake(k,s,'AO',96,512).save(f'{OUT}/arm{k}.jpg',quality=86)
# ---------- pezzi semplici: telai con spigoli tondi e piedini
R=dict(rail=rbox('rail',(0,0,.08),(1,.8,.16),.016,'x',crown=0,res=.5,seg=4),backframe=rbox('backframe',(0,0,.32),(1,.16,.64),.03,'x',crown=.004,res=.12,seg=5))
def rectloop(w,h,r,n=8):
    pts=[]
    for cx,cz,a0 in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
        for i in range(n+1): a=math.radians(a0+90*i/n); pts.append((cx+r*math.cos(a),cz+r*math.sin(a)))
    return pts
pipes['backframe']=[(np.array([(x,.079,.32+z) for x,z in rectloop(.988,.628,.028)]),.0036)]
def lathe(name,prof,n=28,splay=0,H=.1):
    V=[(r*math.cos(2*math.pi*j/n)+splay*(1-z/H),r*math.sin(2*math.pi*j/n)-splay*(1-z/H),z) for r,z in prof for j in range(n)]; m=len(prof)
    F=[[i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j] for i in range(m-1) for j in range(n)]+[list(range(n))[::-1],[(m-1)*n+j for j in range(n)]]
    return mesh(name,V,F,'x')
# piedino in legno: per lo spigolo avanti a destra (x+, fronte), gli altri si specchiano
R['legTaper']=lathe('legTaper',[(.0125,0),(.0145,.002),(.0155,.006),(.0235,.098),(.024,.1)],splay=.014)
R['legBlock']=rbox('legBlock',(0,0,.05),(.065,.065,.1),.006,'x',crown=0,res=.5,seg=3)
# piedino in metallo: lama sottile a ponte, un pezzo per lato, corre in profondità
bar=.012; pts=[(-.36,0),(.36,0),(.36,.1),(-.36,.1)]
bm=bmesh.new()
for (cy,cz,sy,sz) in((0,.004,.76,.008),(-.376,.05,.008,.1),(.376,.05,.008,.1),(0,.096,.76,.008)):
    r=bmesh.ops.create_cube(bm,size=1); 
    for v in r['verts']: v.co=(v.co.x*.035,v.co.y*sy+cy,v.co.z*sz+cz)
bmesh.ops.bevel(bm,geom=bm.edges[:],offset=.0012,segments=2,profile=.5,affect='EDGES'); me=bpy.data.meshes.new('legMetal'); bm.to_mesh(me); o=bpy.data.objects.new('legMetal',me); sc.collection.objects.link(o); R['legMetal']=o
for o in R.values():
    sel([o],o); bpy.ops.object.shade_auto_smooth(angle=math.radians(35)) if o.name in('legMetal',) else o.data.shade_smooth()
    if o.name=='legMetal':
        for md in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)
    if o.name in('rail','legBlock','backframe'):
        m=o.modifiers.new('wn','WEIGHTED_NORMAL'); m.keep_sharp=False; m.weight=100; bpy.ops.object.modifier_apply(modifier='wn')
    if o.name=='legTaper': o.data.polygons[-1].use_smooth=False; o.data.polygons[-2].use_smooth=False
bpy.context.view_layer.update()
# ---------- esportazione
def tri(o,flat=False):
    me=o.data; me.calc_loop_triangles(); M=np.array(o.matrix_world); n=len(me.loops)
    vi=np.array([l.vertex_index for l in me.loops]); co=np.array([v.co for v in me.vertices]); no=np.array([c.vector for c in me.corner_normals])
    uv=np.array([d.uv for d in me.uv_layers.active.data]) if (me.uv_layers and not flat) else np.full((n,2),(.99,.99))
    T=np.array([t.loops for t in me.loop_triangles]); P=(co@M[:3,:3].T+M[:3,3])[vi]; key=np.concatenate([P.round(5),no.round(2),uv.round(5)],1); _,f,inv=np.unique(key,axis=0,return_index=True,return_inverse=True)
    cv=lambda a: np.stack([a[:,0],a[:,2],-a[:,1]],1); return cv(P[f])*100,cv(no[f]),np.stack([uv[f][:,0],1-uv[f][:,1]],1),inv.ravel()[T]
def join(gs):
    out=[[],[],[],[]]; k=0
    for P,Nn,U,T in gs: [out[i].append(v) for i,v in enumerate((P,Nn,U,T+k))]; k+=len(P)
    return [np.concatenate(x) for x in out]
blobs=[]; off=0; groups=[]; size={}
def add(b):
    global off
    pad=(-len(b))%4; blobs.append(b+b'\0'*pad); o=off; off+=len(b)+pad; return o
def emit(node,tex,g,pipe=False):
    P,Nn,U,T=g; q0,q1=P.min(0),P.max(0); q=np.round((P-q0)/np.maximum(q1-q0,1e-6)*65535).astype(np.uint16); nn=np.round(Nn/np.linalg.norm(Nn,axis=1,keepdims=True)*127).astype(np.int8); nn=np.concatenate([nn,np.zeros((len(nn),1),np.int8)],1); I=T.astype(np.uint16); assert len(P)<65536
    groups.append(dict(node=node,part='front' if node in('seat','back','pillow') else 'detail' if node.startswith('leg') else 'body',pipe=pipe,tex=tex,v=len(P),i=int(I.size),big=False,q0=q0.round(3).tolist(),q1=q1.round(3).tolist(),pos=add(q.tobytes()),nor=add(nn.tobytes()),uv=add(np.round(np.clip(U,0,1)*65535).astype(np.uint16).tobytes()),idx=add(I.ravel().tobytes())))
    if not pipe: size[node]=dict(lo=q0.round(2).tolist(),hi=q1.round(2).tolist())
for k,s in enumerate(sets):
    for n in s: emit(n,k,tri(lows[n]))
for n,o in R.items(): emit(n,-1,tri(o,True))
for n,ps in pipes.items():
    st=1 if n=='backframe' else 3 if n!='pillow' else 2
    emit(n,-1,join([tri(tube('p',P[::st],r,'x',5),True) for P,r in ps]),True)
open(f'{OUT}/mesh.bin','wb').write(b''.join(blobs)); json.dump(dict(src='cista-sofa',size=[1,1,1],zones=[],groups=groups,tex=2,pieces=size),open(f'{OUT}/meta.json','w'),separators=(',',':'))
print('KIT',{n:[np.round(np.subtract(v['hi'],v['lo']),1).tolist(),v['lo'][1]] for n,v in size.items()}); print('FILES',{f:os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)},sum(g['i']//3 for g in groups))
