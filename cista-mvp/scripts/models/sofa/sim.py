"""Cuscino a scatola con simulazione del tessuto. uso: sim.py seat|back out.npz [frames]"""
import bpy, bmesh, sys, math, numpy as np, time, random
kind,out=sys.argv[1],sys.argv[2]; P=dict(a.split('=') for a in sys.argv[3:]); g=lambda k,d: float(P.get(k,d))
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
if kind=='seat': W,D,H=.765,.78,.145
elif kind=='back': W,D,H=.765,.43,.12
elif kind=='arm': W,D,H=.95,.51,.165
elif kind=='slim': W,D,H=.95,.51,.085
elif kind=='round': W,D,H=.18,.50,.95     # cucito sul fronte e sul retro: la fascia passa sopra tutta tonda
elif kind=='pillow': W,D,H=.48,.48,.012
elif kind=='bedpillow': W,D,H=.74,.47,.012
elif kind=='pad': W,D,H=.46,.46,.055      # seduta della sedia
elif kind=='disc': W,D,H=.42,.42,.07     # seduta tonda, cuscino dello sgabello
elif kind=='chairback': W,D,H=.46,.38,.05
elif kind=='cube': W,D,H=.50,.50,.42
elif kind=='drum': W,D,H=.52,.52,.42
elif kind=='floor': W,D,H=.60,.60,.16     # cuscino trapuntato da panca e da esterno
else: raise SystemExit(kind)
res=g('res',.013)
nx,ny,nz=[max(2,round(v/res)) for v in (W,D,H)]
r=g('corner',.045)
def corner(x,y):
    r=.0895 if kind=='round' and y>0 else globals()['r']
    if kind in('disc','drum'):
        # dal quadrato al cerchio (griglia regolare, niente vertici al centro)
        u,v=2*x/W,2*y/D; return W/2*u*math.sqrt(1-v*v/2),D/2*v*math.sqrt(1-u*u/2)
    # angoli in pianta raccordati (cuciti tondi)
    ax,ay=W/2-r,D/2-r; dx,dy=abs(x)-ax,abs(y)-ay
    if dx>0 and dy>0:
        m=max(dx,dy); l=math.hypot(dx,dy); k=m/l
        return math.copysign(ax+dx*k,x),math.copysign(ay+dy*k,y)
    return x,y
vid={}; verts=[]; faces=[]; seam=set()
def V(i,j,k):
    if (i,j,k) not in vid:
        x,y=corner(W*(i/nx-.5),D*(j/ny-.5)); vid[(i,j,k)]=len(verts); verts.append((x,y,H*(k/nz-.5)))
        if (k in(0,nz)) and (i in(0,nx) or j in(0,ny)): seam.add(vid[(i,j,k)])
    return vid[(i,j,k)]
for k,flip in((0,1),(nz,0)):
    for i in range(nx):
        for j in range(ny):
            f=[V(i,j,k),V(i+1,j,k),V(i+1,j+1,k),V(i,j+1,k)]; faces.append(f[::-1] if flip else f)
for k in range(nz):
    for i in range(nx):
        faces.append([V(i,0,k),V(i+1,0,k),V(i+1,0,k+1),V(i,0,k+1)]); faces.append([V(i,ny,k),V(i,ny,k+1),V(i+1,ny,k+1),V(i+1,ny,k)])
    for j in range(ny):
        faces.append([V(0,j,k),V(0,j,k+1),V(0,j+1,k+1),V(0,j+1,k)]); faces.append([V(nx,j,k),V(nx,j+1,k),V(nx,j+1,k+1),V(nx,j,k+1)])
rest=np.array(verts); rng=np.random.default_rng(int(g('seed',4)))
verts=np.array(verts); verts+=rng.normal(0,.0006,verts.shape)
me=bpy.data.meshes.new('c'); me.from_pydata(verts.tolist(),[],faces); ob=bpy.data.objects.new('c',me); sc.collection.objects.link(ob)
sg=ob.vertex_groups.new(name='seam'); sg.add(sorted(seam),1.0,'REPLACE')
mod=ob.modifiers.new('cl','CLOTH'); s=mod.settings
s.quality=int(g('q',8)); s.mass=g('mass',.18); s.air_damping=2
s.tension_stiffness=g('ten',30); s.compression_stiffness=g('com',12); s.shear_stiffness=g('she',8); s.bending_stiffness=g('ben',.35)
s.tension_damping=s.compression_damping=15; s.shear_damping=10; s.bending_damping=1
s.use_pressure=True; s.uniform_pressure_force=g('pr',6); s.pressure_factor=g('pf',1)
if g('vol',0)>0: s.use_pressure_volume=True; s.target_volume=g('vol',1)*W*D*H
if g('it',0)>0:
    s.use_internal_springs=True; s.internal_tension_stiffness=s.internal_tension_stiffness_max=g('it',0); s.internal_compression_stiffness=s.internal_compression_stiffness_max=g('ic',5)
    s.internal_spring_max_length=g('il',.22); s.internal_spring_max_diversion=g('idv',.5); s.internal_spring_normal_check=True
s.vertex_group_shrink='seam'; s.shrink_min=g('smin',-.02); s.shrink_max=g('smax',.045)
mod.collision_settings.collision_quality=3; mod.collision_settings.distance_min=.002
sc.gravity=(0,0,0)
F=int(g('f',60)); mod.point_cache.frame_end=F; sc.frame_end=F
t=time.time()
for f in range(1,F+1): sc.frame_set(f)
ev=ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
co=np.empty(len(ev.vertices)*3); ev.vertices.foreach_get('co',co); co=co.reshape(-1,3)
loops=[]
for k in(0,nz):
    ring=[(i,0,k) for i in range(nx)]+[(nx,j,k) for j in range(ny)]+[(i,ny,k) for i in range(nx,0,-1)]+[(0,j,k) for j in range(ny,0,-1)]
    loops.append([vid[c] for c in ring])
np.savez(out,rest=rest,co=co,faces=np.array(faces),loops=np.array(loops),W=W,D=D,H=H)
print(kind,'t',round(time.time()-t,1),'v',len(co),'bbox',co.min(0).round(3),co.max(0).round(3))
