"""assembla il divano ad alta definizione. build.py -> hi.blend"""
import bpy, bmesh, sys, math, numpy as np
from mathutils import Vector
from shape import shape
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
CW=.778; N=3; ARM=.18; LEG=.115; DEP=.95; BASE=.275; INNER=N*CW; TW=INNER+2*ARM
def mesh(name,V,F,part,smooth=True):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(map(float,v)) for v in V],[],[list(map(int,f)) for f in F]); me.validate(); ob=bpy.data.objects.new(name,me); sc.collection.objects.link(ob); ob['part']=part
    if smooth: me.shade_smooth()
    return ob
def tube(name,pts,r,part,sides=8,closed=True):
    P=np.asarray(pts); n=len(P); T=np.roll(P,-1,0)-np.roll(P,1,0); T/=np.linalg.norm(T,axis=1,keepdims=True)
    c=P.mean(0); up=P-c; up-=np.sum(up*T,1,keepdims=True)*T; up/=np.linalg.norm(up,axis=1,keepdims=True); si=np.cross(T,up)
    a=np.arange(sides)*2*np.pi/sides; V=(P[:,None]+r*(np.cos(a)[None,:,None]*up[:,None]+np.sin(a)[None,:,None]*si[:,None])).reshape(-1,3)
    F=[[i*sides+(j+1)%sides,((i+1)%n)*sides+(j+1)%sides,((i+1)%n)*sides+j,i*sides+j] for i in range(n) for j in range(sides)]
    o=mesh(name,V,F,part); o['pipe']=1; return o
def smoothloop(P,k=2):
    for _ in range(k): P=(np.roll(P,1,0)+2*P+np.roll(P,-1,0))/4
    return P
def cushion(name,f,kind,off,part,xf=None,pipe=.0036,loops=(0,1),**kw):
    P,F,L=shape(f,kind,**kw)
    if xf: P=xf(P)
    P=P+np.array(off); o=mesh(name,P,F,part)
    for q in loops: tube(f'{name}.pipe{q}',smoothloop(P[L[q]]),pipe,part)
    return o
def rbox(name,c,s,r,part,crown=.004,res=.03,seg=5):
    # scatola imbottita: spigoli tondi, facce appena bombate
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1)
    for v in bm.verts: v.co=Vector([v.co[i]*s[i] for i in range(3)])
    bmesh.ops.bevel(bm,geom=bm.edges[:],offset=r,segments=seg,profile=.5,affect='EDGES')
    for ax in range(3):
        n=int(s[ax]/res)
        for k in range(1,n):
            x=(k/n-.5)*(s[ax]-2*r); no=[0,0,0]; no[ax]=1; co=[0,0,0]; co[ax]=x
            bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=co,plane_no=no)
    for v in bm.verts:
        k=[1-(abs(v.co[i])/(s[i]/2))**2 for i in range(3)]
        d=[crown*math.copysign(max(0,k[(i+1)%3])*max(0,k[(i+2)%3]),v.co[i])*(abs(v.co[i])/(s[i]/2))**8 for i in range(3)]; v.co+=Vector(d)
    me=bpy.data.meshes.new(name); bm.to_mesh(me); o=bpy.data.objects.new(name,me); o.location=c; sc.collection.objects.link(o); me.shade_smooth(); o['part']=part; return o
if __name__=='__main__':
    # seduta e schienale
    for k in range(N):
        x=(k-(N-1)/2)*CW
        cushion(f'seat{k}','seat.npz','seat',(x,-.475+.012+.39+.012,BASE),'front',W=CW-.014,side=.006,crown=.028)
        P,_,_=shape('back.npz','back',W=CW-.014,crown=.04,side=.008); 
        cushion(f'back{k}','back.npz','back',(x,.327-P[:,1].max()+.012,BASE+.145-.008),'front',W=CW-.014,crown=.04,side=.008)
    # braccioli: x locale = profondità, y locale = altezza, z locale = spessore
    for sg in(-1,1):
        cushion(f'arm{sg}','arm.npz','arm',(sg*(TW/2-ARM/2),0,LEG+.255),'body',W=.944,D=.50,H=ARM-.026,crown=.008,side=.008,bow=.001,
                xf=lambda P: np.stack([-sg*(P[:,2]-(ARM-.026)/2),-P[:,0],P[:,1]],1) if sg>0 else np.stack([(P[:,2]-(ARM-.026)/2),P[:,0],P[:,1]],1))
    rbox('rail',(0,-.02,(LEG+BASE)/2),(INNER+.01,.86,BASE-LEG),.018,'body',crown=.005)
    rbox('backframe',(0,.40,(LEG+.75)/2),(INNER+.01,.145,.75-LEG),.03,'body',crown=.008)
    # bordino sul retro dello schienale e sulla base davanti
    def rectloop(w,h,r,n=8):
        pts=[]
        for cx,cz,a0 in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
            for i in range(n+1): a=math.radians(a0+90*i/n); pts.append((cx+r*math.cos(a),cz+r*math.sin(a)))
        out=[]
        for i,p in enumerate(pts):
            q=pts[(i+1)%len(pts)]; m=max(1,int(math.dist(p,q)/.04)); out+= [(p[0]+(q[0]-p[0])*j/m,p[1]+(q[1]-p[1])*j/m) for j in range(m)]
        return out
    hb=.75-LEG-.02
    tube('backframe.pipe',[(x,.4735,LEG+.01+hb/2+z) for x,z in rectloop(INNER-.012,hb,.03)],.0036,'body')
    # piedini torniti in legno, conici e inclinati, con rondella
    prof=[(0,0),(.0125,0),(.0145,.002),(.0155,.006),(.0235,LEG-.006),(.0245,LEG+.004),(0,LEG+.004)]
    for sx in(-1,1):
        for sy in(-1,1):
            n=28; V=[]; F=[]
            for r,z in prof[1:-1]:
                k=1-z/LEG
                for j in range(n): a=2*math.pi*j/n; V.append((r*math.cos(a)+sx*.016*k,r*math.sin(a)+sy*.016*k,z))
            m=len(prof)-2
            for i in range(m-1): F+=[[i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j] for j in range(n)]
            F.append(list(range(n))[::-1]); F.append([(m-1)*n+j for j in range(n)])
            o=mesh(f'leg{sx}{sy}',V,F,'detail'); o.location=(sx*(TW/2-.075),sy*(DEP/2-.085),0)
            
    for o in list(sc.objects):
        if not o.name.startswith('leg') and not o.get('pipe') and not o.name.startswith(('rail','backf')): o.modifiers.new('s','SUBSURF').render_levels=1; o.modifiers['s'].levels=1
    bpy.ops.wm.save_as_mainfile(filepath='hi.blend')
    A=[np.array([o.matrix_world@v.co for v in o.data.vertices]) for o in sc.objects]; bpy.context.view_layer.update(); print('objs',len(A),'TW',TW)
