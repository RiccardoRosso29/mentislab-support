"""Piumone gonfio che cade sul materasso, con la simulazione del tessuto. uso: sim.py out.npz [res=.02 f=60 ...]
Misure in metri: materasso W x L con il piano a z=0; ai lati e ai piedi il piumone scende fino al bordo del giroletto."""
import bpy,sys,math,numpy as np,time
out=sys.argv[1]; P=dict(a.split('=') for a in sys.argv[2:]); g=lambda k,d: float(P.get(k,d))
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
W,L,DROP=1.30,1.50,g('drop',.17)                       # materasso coperto; il piumone sporge di DROP su tre lati
res=g('res',.02); QW,QL=W+2*DROP+.06,L+DROP+.03
nx,ny=round(QW/res),round(QL/res); rng=np.random.default_rng(3)
vid={}; V=[]; F=[]
def v(i,j,k):
    e=i in(0,nx) or j in(0,ny); key=(i,j,0 if e else k)
    if key not in vid:
        x,y=QW*(i/nx-.5),QL*(j/ny); r=.12; dx,dy=abs(x)-(QW/2-r),(r-y if y<r else 0)
        if dx>0 and dy>0:
            m=max(dx,dy)/math.hypot(dx,dy); x=math.copysign(QW/2-r+dx*m,x); y=r-dy*m
        vid[key]=len(V); V.append((x,y-DROP-.01,.02+(0 if e else .012*k)))
    return vid[key]
for i in range(nx):
    for j in range(ny):
        F.append([v(i,j,1),v(i+1,j,1),v(i+1,j+1,1),v(i,j+1,1)]); F.append([v(i,j,0),v(i,j+1,0),v(i+1,j+1,0),v(i+1,j,0)])
V=np.array(V); top=np.array([k[2]==1 for k in vid]); V+=rng.normal(0,.0012,V.shape)
def box(n,x0,x1,y0,y1,z0,z1,b):
    bpy.ops.mesh.primitive_cube_add(size=1,location=((x0+x1)/2,(y0+y1)/2,(z0+z1)/2)); o=bpy.context.object; o.scale=(x1-x0,y1-y0,z1-z0); bpy.ops.object.transform_apply(scale=True)
    m=o.modifiers.new('b','BEVEL'); m.width=b; m.segments=5; bpy.ops.object.modifier_apply(modifier='b'); c=o.modifiers.new('c','COLLISION'); o.collision.thickness_outer=.004; o.collision.cloth_friction=g('fr',12); return o
box('mat',-W/2,W/2,0,L+.6,-.4,0,.045); box('rail',-W/2-.6,W/2+.6,-.6,L+.6,-.6,-.165,.01)
me=bpy.data.meshes.new('d'); me.from_pydata(V.tolist(),[],F); ob=bpy.data.objects.new('d',me); sc.collection.objects.link(ob)
seam=ob.vertex_groups.new(name='seam'); seam.add([vid[k] for k in vid if k[0] in(0,nx) or k[1] in(0,ny)],1.,'REPLACE')
m=ob.modifiers.new('cl','CLOTH'); s=m.settings; s.quality=int(g('q',7)); s.mass=g('mass',.35); s.air_damping=2
s.tension_stiffness=g('ten',18); s.compression_stiffness=g('com',6); s.shear_stiffness=g('she',5); s.bending_stiffness=g('ben',.25)
s.tension_damping=s.compression_damping=12; s.shear_damping=8; s.bending_damping=.8
s.use_pressure=True; s.uniform_pressure_force=g('pr',2.2); s.vertex_group_shrink='seam'; s.shrink_min=g('smin',-.03); s.shrink_max=g('smax',.05)
m.collision_settings.collision_quality=3; m.collision_settings.distance_min=.004; m.collision_settings.use_self_collision=True; m.collision_settings.self_distance_min=.003
n=int(g('f',60)); m.point_cache.frame_end=n; sc.frame_end=n; t=time.time()
for f in range(1,n+1): sc.frame_set(f)
ev=ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); co=np.empty(len(ev.vertices)*3); ev.vertices.foreach_get('co',co); co=co.reshape(-1,3)
ring=[(i,0,0) for i in range(nx)]+[(nx,j,0) for j in range(ny)]+[(i,ny,0) for i in range(nx,0,-1)]+[(0,j,0) for j in range(ny,0,-1)]
np.savez(out,co=co,faces=np.array(F),loops=np.array([[vid[k] for k in ring]]),top=top)
print('t',round(time.time()-t,1),'v',len(co),co.min(0).round(3),co.max(0).round(3))
