"""dalla simulazione alla forma del cuscino: contorno quasi dritto, bombatura da schiuma, grinze delle cuciture conservate"""
import numpy as np
def soft(e,c): return np.sign(e)*c*(1-np.exp(-np.abs(e)/c))
def shape(f,kind,crown=.03,side=.012,bow=.006,W=.775,D=None,H=None):
    d=np.load(f); co=d['co'].copy(); co-=np.array([0,0,0]); L=d['loops']; H=H or float(d['H']); D=D or float(d['D'])
    S=co[L.ravel()]
    # semilarghezza delle cuciture lungo l'altro asse, con un polinomio pari (le ondine locali restano)
    def half(a,b,ext):
        m=np.abs(S[:,a])>np.abs(S[:,a]).max()*.90; o=S[:,b]; k=np.abs(o)<np.abs(S[:,b]).max()*.9
        A=np.stack([np.ones((m&k).sum()),o[m&k]**2,o[m&k]**4],1); c=np.linalg.lstsq(A,np.abs(S[m&k,a]),rcond=None)[0]
        v=np.clip(co[:,b],-np.abs(o).max()*.95,np.abs(o).max()*.95); return c[0]+c[1]*v**2+c[2]*v**4
    hx,hy=half(0,1,W),half(1,0,D)
    u,v=co[:,0]/hx,co[:,1]/hy
    # bordo oltre la cucitura = pancia della fascia laterale: contenuta
    def ax(t,o,h):
        h2=h*(1+bow*2*(1-np.clip(o,-1,1)**2)); m=np.clip(np.abs(t),0,1); e=np.maximum(np.abs(t)-1,0)*h
        return np.sign(t)*(m*h2+side*(1-np.exp(-e/side)))
    X,Y=ax(u,v,W/2),ax(v,u,D/2)
    Z=co[:,2]; A=lambda x,y: np.stack([np.ones_like(x),x**2,y**2,x**2*y**2],1)
    out=np.empty_like(Z); s=[]
    for sg,l in((-1,L[0]),(1,L[1])):
        c=np.linalg.lstsq(A(u[l],v[l]),Z[l],rcond=None)[0]; s.append(A(np.clip(u,-1,1),np.clip(v,-1,1))@c)
    lo,hi=s; t=(Z-lo)/(hi-lo)
    out=np.where(t>1,H/2+soft(Z-hi,crown),np.where(t<0,-H/2+soft(Z-lo,crown*(.25 if kind=='seat' else .7)),(np.clip(t,0,1)-.5)*H))
    P=np.stack([X,Y,out],1)
    if kind=='back':
        # in piedi: più pieno in basso, bordo alto che cede al centro; fronte -y, inclinato indietro
        vv=np.clip(P[:,1]/(D/2),-1,1); uu=np.clip(P[:,0]/(W/2),-1,1)
        z=P[:,2]*(1-.16*vv); h=P[:,1]+D/2-.013*(1-uu**2)*np.clip(vv,0,1)**2
        z=z+.018*np.cos(vv*np.pi/2)**2*0
        q=np.radians(12); P=np.stack([P[:,0],-z*np.cos(q)+h*np.sin(q),h*np.cos(q)+z*np.sin(q)],1); P[:,2]-=P[:,2].min()
    else: P[:,2]-=-H/2
    return P,d['faces'],L
def drape(f,c=.008,amp=1.,it=60):
    """forma rigida (telaio imbottito) con sopra le grinze della simulazione: gonfiore contenuto, pieghe intere"""
    d=np.load(f); R=d['rest']; F=d['faces']; q=R[F]; n=np.cross(q[:,2]-q[:,0],q[:,3]-q[:,1]); N=np.zeros_like(R)
    for k in range(4): np.add.at(N,F[:,k],n)
    N/=np.linalg.norm(N,axis=1,keepdims=True); dn=np.sum((d['co']-R)*N,1)
    E=np.concatenate([F[:,[k,(k+1)%4]] for k in range(4)]); E=np.concatenate([E,E[:,::-1]]); w=np.bincount(E[:,0],minlength=len(R)); L=dn.copy()
    for _ in range(it): L=.5*L+.5*np.bincount(E[:,0],L[E[:,1]],minlength=len(R))/w
    return R+N*(soft(L,c)+amp*(dn-L))[:,None],F,d['loops']
if __name__=='__main__':
    import sys
    for a in sys.argv[1:]:
        i,k,o=a.split(':'); P,F,L=shape(i,k,**({'crown':.038} if k=='back' else {})); np.savez(o,co=P,faces=F,loops=L); print(o,P.min(0).round(3),P.max(0).round(3))
