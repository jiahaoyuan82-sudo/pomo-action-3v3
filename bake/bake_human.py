"""把 MakeHuman (CC0) 人体烘焙成游戏用的绑定姿态：躯干/四肢贴合游戏骨骼，手指握枪。输出 src/38-human-data.js"""
import json, base64, sys, numpy as np
from collections import defaultdict
D='/home/claude/dl/mh/makehuman/data/'
V=[];F=defaultdict(list);g=None
for l in open(D+'3dobjs/base.obj'):
    if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('g '): g=l.split()[1]
    elif l.startswith('f '): F[g].append([int(p.split('/')[0])-1 for p in l.split()[1:]])
V=np.array(V); rig=json.load(open(D+'rigs/default.mhskel')); W=json.load(open(D+'rigs/default_weights.mhw'))['weights']
def tgt(p):
    d=np.zeros_like(V)
    for l in open(D+'targets/'+p+'.target'):
        s=l.split()
        if len(s)==4 and s[0].isdigit(): d[int(s[0])]=[float(x) for x in s[1:]]
    return d
RACE=['african','asian','caucasian']
HERO=[ # 性别, 肌肉, 体重, 年龄(0青年..1年长), 人种权重, 身高, 局部
 dict(sex='female',mus=[0,.75,.25],wt=[.75,.25,0],old=0,race=[0,.6,.4],h=0,big=.90,loc={'head/head-oval':.5,'chin/chin-triangle':.45,'nose/nose-scale-horiz-decr':.3,'nose/nose-point-up':.25}),
 dict(sex='male',mus=[0,.6,.4],wt=[.35,.65,0],old=0,race=[0,.15,.85],h=.35,big=.97,loc={'head/head-rectangular':.35,'chin/chin-prominent-incr':.45,'chin/chin-cleft-incr':.5,'nose/nose-greek-incr':.4}),
 dict(sex='male',mus=[0,0,1],wt=[0,.55,.45],old=.35,race=[.15,.1,.75],h=.5,big=1.34,loc={'head/head-square':.75,'chin/chin-width-incr':.6,'chin/chin-height-incr':.3,'nose/nose-hump-incr':.6,'nose/nose-width2-incr':.5,'head/head-scale-horiz-incr':.35}),
 dict(sex='female',mus=[0,.35,.65],wt=[.45,.55,0],old=0,race=[.55,.15,.30],h=.2,big=.95,loc={'head/head-diamond':.35,'nose/nose-width2-decr':.35,'chin/chin-prominent-incr':.2}),
 dict(sex='female',mus=[.25,.75,0],wt=[.70,.30,0],old=0,race=[0,.75,.25],h=.1,big=.90,loc={'head/head-oval':.7,'chin/chin-triangle':.35,'chin/chin-height-decr':.25,'nose/nose-scale-horiz-decr':.45,'nose/nose-point-up':.2}),
 dict(sex='male',mus=[0,.35,.65],wt=[.45,.55,0],old=.1,race=[0,.7,.3],h=.45,big=1.04,loc={'head/head-rectangular':.25,'head/head-oval':.25,'chin/chin-prominent-incr':.35,'nose/nose-greek-incr':.45,'nose/nose-scale-horiz-decr':.2})]
MU=['minmuscle','averagemuscle','maxmuscle'];WT=['minweight','averageweight','maxweight']
def shape(h):
    v=V.copy()
    for age,aw in (('young',1-h['old']),('old',h['old'])):
        if aw==0: continue
        for r,rw in zip(RACE,h['race']):
            if rw: v+=tgt(f'macrodetails/{r}-{h["sex"]}-{age}')*rw*aw
        for m,mw in zip(MU,h['mus']):
            for w,ww in zip(WT,h['wt']):
                if mw*ww:
                    v+=tgt(f'macrodetails/universal-{h["sex"]}-{age}-{m}-{w}')*mw*ww*aw
                    if h['h']: v+=tgt(f'macrodetails/height/{h["sex"]}-{age}-{m}-{w}-maxheight')*mw*ww*aw*h['h']
    for k,a in h['loc'].items(): v+=tgt(k)*a
    return v
def nrm(a): return a/np.linalg.norm(a)
def rotAB(a,b): # 最小旋转 a->b
    a=nrm(a);b=nrm(b);c=np.cross(a,b);d=a@b
    if d<-.9999: return np.diag([1,-1,-1])
    K=np.array([[0,-c[2],c[1]],[c[2],0,-c[0]],[-c[1],c[0],0]]); return np.eye(3)+K+K@K/(1+d)
def axang(ax,t):
    ax=nrm(ax);K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]); return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
def aff(R,p0,p1): M=np.eye(4);M[:3,:3]=R;M[:3,3]=p1-R@p0;return M
FLIP=np.diag([-1.,1,-1]) # MH 面朝 +z → 游戏面朝 -z
HANDB=('wrist','metacarpal','finger')
def gidx(b):
    r=b.endswith('.R'); s=b.split('.')[0]
    if s.startswith(HANDB): return 5 if r else 8
    if s.startswith('upperarm'): return 3 if r else 6
    if s.startswith('lowerarm'): return 4 if r else 7
    if s.startswith('upperleg'): return 9 if r else 12
    if s.startswith('lowerleg'): return 10 if r else 13
    if s.startswith(('foot','toe')): return 11 if r else 14
    if s in('root','spine05','spine04','pelvis'): return 0
    if s in('spine03','spine02','spine01','breast','clavicle','shoulder01','neck01'): return 1
    return 2
n=len(V); GW=np.zeros((n,15))
for b,l in W.items():
    for i,w in l: GW[int(i),gidx(b)]+=w
GW/=np.maximum(GW.sum(1,keepdims=True),1e-9)
# 选面：头颈+双手取皮肤，身体取紧身衣辅助网格
def isin(fs,m): return [f for f in fs if all(m[i] for i in f)]
hw=GW[:,5]+GW[:,8]; hd=GW[:,2]
y=V[:,1]
headm=(y>4.9)&(np.abs(V[:,0])<1.75)&(GW[:,3]+GW[:,6]<.2)
handm=hw>.45
faces=[(0,isin(F['body'],headm)),(1,isin(F['body'],handm)),(2,isin(F['helper-tights'],~(handm))),(3,F['helper-l-eye']+F['helper-r-eye']),(4,F['helper-l-eyelashes-1']+F['helper-l-eyelashes-2']+F['helper-r-eyelashes-1']+F['helper-r-eyelashes-2']),(5,F['helper-hair'])]
used={}; order=[]; idx=[]; part=[]
for p,fs in faces:
    st=len(idx)
    for f in fs:
        q=[]
        for i in f:
            if i not in used: used[i]=len(order); order.append(i)
            q.append(used[i])
        idx+=[q[0],q[1],q[2],q[0],q[2],q[3]] if len(q)==4 else q
    part.append([st,len(idx)-st])
order=np.array(order); print('verts',len(order),'tris',len(idx)//3,part)
out=dict(parts=part,heroes=[])
for hi,h in enumerate(HERO):
    v=shape(h); J={k:v[ix].mean(0) for k,ix in rig['joints'].items()}
    j=lambda b,e='head': J[rig['bones'][b][e]]
    B=h['big']; hipc=(j('upperleg01.R')+j('upperleg01.L'))/2; top=v[F_body:=np.unique(np.concatenate([np.array(f) for f in F['body']]))][:,1].max()
    s=.885/(top-hipc[1]); sx=(.205*B)/(abs(j('upperarm01.R')[0])*s); sx=1+(sx-1)*.85; sz=1+(sx-1)*.45
    neck=j('neck02')
    T={}
    S=np.diag([-s*sx,s,-s*sz]); base=aff(S,hipc,np.array([0,.93,.012])); T[0]=T[1]=base
    hs=s*(1.0 if hi!=2 else 1.02); nk=(base@np.r_[neck,1])[:3]; T[2]=aff(np.diag([-hs,hs,-hs]),neck,nk)
    for r,sg,b0,bl in (('.R',1,3,9),('.L',-1,6,12)):
        P=[np.array([sg*.205*B,1.42,0]),np.array([sg*.205*B,1.14,0]),np.array([sg*.205*B,.867,0])]; A=[j('upperarm01'+r),j('lowerarm01'+r),j('wrist'+r)]
        lat=s*(1.02 if hi!=2 else 1.16)
        for k in (0,1):
            a=FLIP@(A[k+1]-A[k]); L=np.linalg.norm(a); R=rotAB(a,P[k+1]-P[k]); st=np.linalg.norm(P[k+1]-P[k])/L; T[b0+k]=aff(np.diag([lat,st,lat])@R@FLIP,A[k],P[k])
        P=[np.array([sg*.098*B,.93,0]),np.array([sg*.098*B,.50,0]),np.array([sg*.098*B,.075,0])]; A=[j('upperleg01'+r),j('lowerleg01'+r),j('foot'+r)]; lat=s*(1.0 if hi!=2 else 1.12)
        for k in (0,1):
            a=FLIP@(A[k+1]-A[k]); L=np.linalg.norm(a); R=rotAB(a,P[k+1]-P[k]); st=np.linalg.norm(P[k+1]-P[k])/L; T[bl+k]=aff(np.diag([lat,st,lat])@R@FLIP,A[k],P[k])
        T[bl+2]=T[bl+1]
        # —— 手：先弯手指，再放到枪的握持位置（枪空间） ——
        wr=j('wrist'+r); m3=j('finger3-1'+r); f=nrm(m3-wr); lat3=nrm(j('finger5-1'+r)-j('finger2-1'+r)); lat3=nrm(lat3-f*(lat3@f)); pn=np.cross(f,lat3)*(1 if r=='.R' else -1)
        tipd=j('finger3-3'+r,'tail')-m3
        if pn@tipd<0 and abs(pn@tipd)>.05: pass
        fb={}
        right=r=='.R'
        curl={2:(34,48,28) if right else (58,62,38),3:(70,78,45) if right else (62,66,40),4:(74,80,46) if right else (64,66,40),5:(78,80,46) if right else (66,64,40)}
        bend=np.cross(f,pn) # 绕此轴正转 = 指尖朝掌心
        for k,(a1,a2,a3) in curl.items():
            M=np.eye(4)
            for q,ang in enumerate((a1,a2,a3)):
                b=f'finger{k}-{q+1}{r}'; p=j(b); M=M@aff(axang(bend,np.radians(ang)),p,p); fb[b]=M.copy()
        M=np.eye(4); th=(j('finger1-3'+r,'tail')-j('finger1-1'+r)); tax=nrm(np.cross(nrm(th),pn)); 
        for q,(ang,ax) in enumerate(((26,tax),(20,tax),(34,tax))):
            b=f'finger1-{q+1}{r}'; p=j(b); M=M@aff(axang(ax,np.radians(ang)),p,p); fb[b]=M.copy()
        hsz=s*(1.10 if hi!=2 else 1.22)
        src=np.stack([f,lat3,pn],1)
        if right: gf=nrm(np.array([-.10,-.06,-1.])); gp=nrm(np.array([-1.,0,.02])); at=np.array([.036,-.043,-.010])
        else: gf=nrm(np.array([.70,.10,-.72])); gp=nrm(np.array([-.12,1.,.05])); at=np.array([.022,-.046,-.018])
        gp=nrm(gp-gf*(gp@gf)); gl=np.cross(gp,gf)*(1 if r=='.R' else -1)
        dst=np.stack([gf,gl,gp],1); R=dst@src.T; HM=aff(R*hsz,m3,at)
        h.setdefault('det',[]).append(round(float(np.linalg.det(R)),3))
        h['wr'+r]=(HM@np.r_[wr,1])[:3]; T[(5 if right else 8)]=(HM,fb)
    X=np.c_[v,np.ones(n)]; res=np.zeros((n,3)); w=GW.copy()
    ishand=np.zeros(n,bool); 
    for i in order: ishand[i]=handm[i]
    for b in range(15):
        if b in(5,8): continue
        res+=(X@T[b].T)[:,:3]*w[:,[b]]
    nh=w[:,[5]]+w[:,[8]]; # 前臂末端顶点的手部权重归前臂
    for b,p in((5,4),(8,7)): res+=(X@T[p].T)[:,:3]*w[:,[b]]
    for b,r in((5,'.R'),(8,'.L')):
        HM,fb=T[b]; acc=np.zeros((n,3)); tot=np.zeros(n)
        for bn,l in W.items():
            if not bn.endswith(r) or gidx(bn)!=b: continue
            M=HM@fb.get(bn,np.eye(4))
            for i,ww in l:
                i=int(i)
                if handm[i]: acc[i]+=(M@X[i])[:3]*ww; tot[i]+=ww
        m=handm&(tot>0); res[m]=acc[m]/tot[m,None]
    # 两骨权重
    w2=w.copy(); w2[:,4]+=w2[:,5]; w2[:,7]+=w2[:,8]; w2[:,5]=w2[:,8]=0; o=np.argsort(-w2,1); b0=o[:,0]; b1=o[:,1]; a=w2[np.arange(n),b0]; c=w2[np.arange(n),b1]; ww=c/np.maximum(a+c,1e-9)
    r5=handm&(GW[:,5]>GW[:,8]); r8=handm&~r5; b0=np.where(r5,5,np.where(r8,8,b0)); ww=np.where(handm,0,ww)
    P=res[order]; q=np.round(P*10000).astype('<i2')
    eye=[res[np.unique(np.concatenate(F[f'helper-{k}-eye']))].mean(0) for k in 'rl']; hj=lambda b,e='head':(T[2]@np.r_[j(b,e),1])[:3]
    lm=dict(eyeR=eye[0].round(4).tolist(),eyeL=eye[1].round(4).tolist(),mouthU=hj('oris05','tail').round(4).tolist(),mouthD=hj('oris01','tail').round(4).tolist(),mL=hj('oris03.L','tail').round(4).tolist(),jaw=hj('jaw','tail').round(4).tolist(),top=round(float(res[order[:np.max(idx[:part[0][1]])+1]][:,1].max()),4),wR=h['wr.R'].round(4).tolist(),wL=h['wr.L'].round(4).tolist())
    print(hi,'s',round(s,4),'sx',round(sx,3),lm,h['det'],P.min(0).round(3),P.max(0).round(3))
    out['heroes'].append(dict(p=base64.b64encode(q.tobytes()).decode(),b=base64.b64encode(np.c_[b0[order],b1[order],np.round(ww[order]*255)].astype('u1').tobytes()).decode(),lm=lm))
out['idx']=base64.b64encode(np.array(idx,'<u2').tobytes()).decode()
js='// 由 bake/bake_human.py 生成，请勿手改。人体数据来自 MakeHuman（CC0 1.0）\nconst HUMAN = '+json.dumps(out,separators=(',',':'))+';\n'
open('/home/claude/game/src/38-human-data.js','w').write(js); print(len(js)//1024,'KB')
