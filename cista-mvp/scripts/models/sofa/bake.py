"""versione leggera + rilievo e ombre dalla versione ad alta definizione -> out/<mesh.bin, meta.json, nor*.jpg, arm*.jpg>"""
import bpy,sys,os,json,math,numpy as np
from PIL import Image
import build
from build import rbox,CW,N,ARM,LEG,DEP,BASE,INNER,TW
bpy.ops.wm.open_mainfile(filepath='hi.blend'); sc=bpy.context.scene; build.sc=sc
RES=1024; OUT='out'; os.makedirs(OUT,exist_ok=True)
hi=list(sc.objects)
def low(src,tris,cut=None):
    o=src.copy(); o.data=src.data.copy(); o.modifiers.clear(); o.name='L_'+src.name; sc.collection.objects.link(o)
    if cut:
        import bmesh; bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm,geom=[f for f in bm.faces if cut(f)],context='FACES'); bm.to_mesh(o.data)
    n=sum(len(p.vertices)-2 for p in o.data.polygons); m=o.modifiers.new('d','DECIMATE'); m.ratio=min(1,tris/n); m.use_collapse_triangulate=True
    bpy.context.view_layer.objects.active=o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.modifier_apply(modifier='d'); o.data.shade_smooth(); return o
O=sc.objects
seat=low(O['seat1'],4200,lambda f:f.normal.z<-.6); back=low(O['back1'],4200); arm=low(O['arm1'],8000)
rail=rbox('L_rail',O['rail'].location,(INNER+.01,.86,BASE-LEG),.018,'body',crown=.005,res=.11,seg=4); bf=rbox('L_bf',O['backframe'].location,(INNER+.01,.145,.75-LEG),.03,'body',crown=.008,res=.09,seg=5)
sets=[([seat,back],None),([arm,rail,bf],None)]
def sel(os_,act):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in os_]; bpy.context.view_layer.objects.active=act
for os_,_ in sets:
    orig={}
    for o in os_:
        if o in(rail,bf):
            a=np.empty(len(o.data.vertices)*3,np.float32); o.data.vertices.foreach_get('co',a); orig[o]=a.copy(); a[::3]*=.3; o.data.vertices.foreach_set('co',a)
    sel(os_,os_[0]); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66),island_margin=.006,scale_to_bounds=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=.008,rotate=True); bpy.ops.object.mode_set(mode='OBJECT')
    for o,a in orig.items(): o.data.vertices.foreach_set('co',a); o.data.update()
    for o in os_:
        u=o.data.uv_layers.active.data; a=np.empty(len(u)*2,np.float32); u.foreach_get('uv',a); u.foreach_set('uv',a*.965)
sc.render.engine='CYCLES'; w=bpy.data.worlds.new('w'); sc.world=w; w.light_settings.distance=.3
for o in hi:
    if o.get('pipe'): o.hide_render=True  # il bordino è geometria vera: non deve sporcare le ombre
lows=[seat,back,arm,rail,bf]; HI={seat:'seat1',back:'back1',arm:'arm1',rail:'rail',bf:'backframe'}
b=sc.render.bake; b.use_selected_to_active=True; b.cage_extrusion=.010; b.max_ray_distance=.03; b.margin=10; b.normal_g='POS_Y'
for k,(os_,_) in enumerate(sets):
    res={}
    for kind,samp in(('NORMAL',4),('AO',96)):
        im=bpy.data.images.new(f'{kind}{k}',RES,RES,float_buffer=True); im.colorspace_settings.name='Non-Color'; im.generated_color=(.5,.5,1,1) if kind=='NORMAL' else (1,1,1,1)
        for j,o in enumerate(os_):
            m=bpy.data.materials.new('b'); m.use_nodes=True; t=m.node_tree.nodes.new('ShaderNodeTexImage'); t.image=im; m.node_tree.nodes.active=t; o.data.materials.clear(); o.data.materials.append(m)
            for q in lows: q.hide_render=q is not o
            h=O[HI[o]]; 
            if o.type=='MESH' and not h.data.materials: h.data.materials.append(bpy.data.materials.new('hm'))
            sel([h,o],o); sc.cycles.samples=samp; bpy.ops.object.bake(type=kind,use_clear=False,margin=10)
        a=np.array(im.pixels[:],np.float32).reshape(RES,RES,4)[::-1,:,:3]
        a=np.clip(a,0,1); n=int(RES*.025); a[:n,-n:]=(.5,.5,1) if kind=='NORMAL' else .85
        if kind=='AO':
            from scipy.ndimage import gaussian_filter; a=np.stack([np.maximum(gaussian_filter(a[...,0],1.2)**.7,.35)]*3,-1)
        res[kind]=a
    Image.fromarray((res['NORMAL']*255+.5).astype(np.uint8)).save(f'{OUT}/nor{k}.jpg',quality=90,subsampling=0)
    Image.fromarray((res['AO']*255+.5).astype(np.uint8)).save(f'{OUT}/arm{k}.jpg',quality=85)
# ---- esportazione: x, altezza, fronte +z, in cm
def tri(o):
    me=o.data; me.calc_loop_triangles(); M=np.array(o.matrix_world); n=len(me.loops)
    vi=np.array([l.vertex_index for l in me.loops]); co=np.array([v.co for v in me.vertices]); no=np.array([l.normal for l in me.corner_normals]) if False else np.array([c.vector for c in me.corner_normals])
    uv=np.array([d.uv for d in me.uv_layers.active.data]) if me.uv_layers else np.full((n,2),(.99,.99))
    T=np.array([t.loops for t in me.loop_triangles]); P=(co@M[:3,:3].T+M[:3,3])[vi]; key=np.concatenate([P.round(5),no.round(2),uv.round(5)],1); _,f,inv=np.unique(key,axis=0,return_index=True,return_inverse=True)
    conv=lambda a: np.stack([a[:,0],a[:,2],-a[:,1]],1); uv=uv[f]; return conv(P[f])*100,conv(no[f]),np.stack([uv[:,0],1-uv[:,1]],1),inv.ravel()[T]
def lite(o,step=2,sides=5):
    # bordino leggero: metà dei punti e 5 lati
    V=np.array([v.co for v in o.data.vertices]).reshape(-1,8,3); C=V.mean(1)[::step]; r=np.linalg.norm(V[0,0]-V[0].mean(0)); part=o['part']; q=build.tube('L_'+o.name,C,r,part,sides); return q
def mirror(g): P,Nn,U,T=g; s=np.array([-1,1,1]); return P*s,Nn*s,U,T[:,::-1]
def join(gs):
    out=[[],[],[],[]]; k=0
    for P,Nn,U,T in gs: out[0].append(P); out[1].append(Nn); out[2].append(U); out[3].append(T+k); k+=len(P)
    return [np.concatenate(x) for x in out]
g_arm=[tri(arm)]+[tri(lite(O[f'arm1.pipe{q}'],3)) for q in(0,1)]
A=join(g_arm)
parts=[('door','front',0,join([tri(seat),tri(back)]+[tri(lite(O[n],3 if n!='seat1.pipe1' else 2)) for n in('seat1.pipe0','seat1.pipe1','back1.pipe0','back1.pipe1')])),
 ('body','body',1,join([A,mirror(A),tri(rail),tri(bf),tri(lite(O['backframe.pipe'],1))])),
 ('body','detail',1,join([tri(o) for o in hi if o.name.startswith('leg')]))]
allP=np.concatenate([p[3][0] for p in parts]); mn,mx=allP.min(0),allP.max(0); half=TW*50; c=np.array([0,mn[1],(mn[2]+mx[2])/2]); size=mx-mn; size[0]=2*max(-mn[0],mx[0])
blobs=[]; off=0
def add(b):
    global off
    pad=(-len(b))%4; blobs.append(b+b'\0'*pad); o=off; off+=len(b)+pad; return o
groups=[]
for node,part,tex,(P,Nn,U,T) in parts:
    P=P-c; q0,q1=P.min(0),P.max(0); q=np.round((P-q0)/np.maximum(q1-q0,1e-6)*65535).astype(np.uint16); nn=np.round(Nn/np.linalg.norm(Nn,axis=1,keepdims=True)*127).astype(np.int8); nn=np.concatenate([nn,np.zeros((len(nn),1),np.int8)],1)
    big=len(P)>65535; I=T.astype(np.uint32 if big else np.uint16)
    groups.append(dict(node=node,part=part,tex=tex,v=len(P),i=int(I.size),big=big,q0=q0.round(3).tolist(),q1=q1.round(3).tolist(),pos=add(q.tobytes()),nor=add(nn.tobytes()),uv=add(np.round(np.clip(U,0,1)*65535).astype(np.uint16).tobytes()),idx=add(I.ravel().tobytes())))
open(f'{OUT}/mesh.bin','wb').write(b''.join(blobs)); sx,sy,sz=[round(float(v),2) for v in size]; a=ARM*100+2
dz=np.concatenate([parts[0][3][0][:,0]]); 
z=lambda v: round(v-float(c[2]),2)
meta=dict(src='cista-sofa',size=[sx,sy,sz],zones=[[[-sx/2,-sx/2+a,0],[-sx/2+a,sx/2-a,1],[sx/2-a,sx/2,0]],[[0,46,0],[46,57,1],[57,65,0],[65,79,1],[79,sy,0]],[[-sz/2,z(-12),0],[z(-12),z(31),1],[z(31),sz/2,0]]],
 groups=groups,tex=2,doors=dict(x0=round(-INNER*50,2),x1=round(INNER*50,2),gap=0,dx0=round(float(dz.min()),2),dw=round(float(dz.max()-dz.min()),2)))
json.dump(meta,open(f'{OUT}/meta.json','w'),separators=(',',':')); print('SIZE',meta['size'],[(g['part'],g['v'],g['i']//3) for g in groups],{f:os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)},meta['doors'])
