"""把 CC0 录音混成游戏音效 → src/58-sound-data.js。素材来自 npm 包 game-sound-effects（CC0）"""
import subprocess,numpy as np,base64,json,os,sys
S='/home/claude/dl/x_game-sound-effects-0.2.6/package/public/sounds/'; SR=44100; rng=np.random.default_rng(7); BR=2.6
def load(n):
    r=subprocess.run(['ffmpeg','-v','error','-i',S+n+'.mp3','-f','f32le','-ac','1','-ar',str(SR),'-'],capture_output=True).stdout; a=np.frombuffer(r,'f4').astype('f8'); return a/np.abs(a).max()
def pitch(a,r): n=int(len(a)/r); return np.interp(np.arange(n)*r,np.arange(len(a)),a)
def filt(a,lo=None,hi=None,o=4,k=None): # 平滑的频域滤波；k 统一抬高低通截止，保留清脆的起音
    if hi: hi=min(hi*(k or BR),12500)
    n=len(a)+4096; F=np.fft.rfft(a,n); f=np.fft.rfftfreq(n,1/SR)
    if hi: F*=1/np.sqrt(1+(f/hi)**(2*o))
    if lo: F*=1/np.sqrt(1+(lo/np.maximum(f,1))**(2*o))
    return np.fft.irfft(F,n)[:len(a)]
def cut(a,t0,t1): return a[int(t0*SR):int(t1*SR)].copy()
def env(a,att=.002,dec=None,rel=.03):
    n=len(a); t=np.arange(n)/SR; e=np.minimum(1,t/att) if att else np.ones(n)
    if dec: e=e*np.exp(-t*dec)
    r=min(n,int(rel*SR)); e[-r:]*=np.linspace(1,0,r); return a*e
def mix(L,*ls):
    o=np.zeros(int(L*SR))
    for a,g,t in ls: i=int(t*SR); m=min(len(a),len(o)-i); o[i:i+m]+=a[:m]*g
    return o
def verb(a,t=1.2,wet=.25,dark=2200,tail=None):
    n=int(t*SR); ir=rng.standard_normal(n)*np.exp(-np.arange(n)/SR*5/t); ir=filt(ir,160,dark,2,2.0); ir/=np.sqrt((ir**2).sum()); L=len(a)+int((tail or t*.6)*SR); N=L+n; w=np.fft.irfft(np.fft.rfft(a,N)*np.fft.rfft(ir,N),N)[:L]; d=np.zeros(L); d[:len(a)]=a; return d+w*wet
sat=lambda a,k=1.5: np.tanh(a*k)/np.tanh(k)
thump=lambda f0,f1,d,L=.4:(lambda t:np.sin(2*np.pi*np.cumsum(f1+(f0-f1)*np.exp(-t*28))/SR)*np.exp(-t*d))(np.arange(int(L*SR))/SR)
O={}
# 枪声的“啪”：取录音本身的高频起音，极短，不拖长所以不刺耳
def snap(n,t0=0,t1=.12,r=1,dec=38,lo=1900,hi=8500): a=env(filt(pitch(cut(load(n),t0,t1),r),lo,hi,2,1),.0005,dec,.02); return a/np.abs(a).max()
O['g0']=verb(env(sat(mix(.30,(filt(cut(load('opengameart/gunshot-3'),0,.30),90,4600),1.15,0),(thump(150,58,20,.25),.50,.002),(filt(load('impact-sounds/impactPunch_heavy_002'),None,900),.30,.0),(snap('opengameart/gunshot-3'),.62,0)),1.35),.001,9,.08),.5,.22,1800,.18)
O['g1']=verb(env(sat(mix(1.3,(filt(pitch(cut(load('opengameart/gunshot-1'),0,1.5),.80),55,4200),1.1,0),(thump(120,38,8,.8),.9,.002),(filt(load('sci-fi-sounds/explosionCrunch_000'),None,1100),.45,.004),(snap('opengameart/gunshot-1',0,.2,1,24),.75,0)),1.5),.001,2.2,.3),1.8,.42,1900,.9)
O['g2']=verb(env(sat(mix(.9,(filt(pitch(cut(load('opengameart/gunshot-4'),1.59,1.88),.66),60,3900),1.15,0),(filt(pitch(load('sci-fi-sounds/explosionCrunch_003'),.85),None,1500),.85,.003),(thump(110,34,9,.7),.85,.002),(snap('opengameart/gunshot-4',1.59,1.75,.9,26),.7,0)),1.6),.001,4.2,.2),1.1,.32,1700,.45)
O['g4']=verb(env(sat(mix(.42,(filt(pitch(cut(load('opengameart/gunshot-3'),0,.40),.86),80,4600),1.1,0),(thump(140,50,16,.3),.65,.002),(filt(pitch(load('opengameart/bell-4'),1.35),500,2600),.16,.01),(snap('opengameart/gunshot-1',0,.12,1.1,34),.55,0)),1.45),.001,8,.1),.6,.26,1900,.24)
def twang(f,L=.5):
    P=int(SR/f); q=filt(rng.standard_normal(P),None,2600); y=np.zeros(int(L*SR)); k=0
    for i in range(len(y)): n=(k+1)%P; y[i]=q[k]; q[k]=(q[k]*.5+q[n]*.5)*.985; k=n
    return y/np.abs(y).max()
O['g3']=verb(env(mix(.34,(filt(load('opengameart/wood_chop-3'),70,2200),.85,0),(filt(twang(98),60,2600),.80,.004),(filt(load('opengameart/whoosh-2'),None,1800),.5,.02),(thump(120,60,24,.2),.45,0),(snap('opengameart/wood_chop-3',0,.1,1.2,45,1500,7500),.4,0)),.001,6,.08),.4,.14,1800,.12)
# 命中 / 爆头 / 击杀：木质与皮革感，不再是正弦高音
O['hit']=env(filt(mix(.12,(filt(load('opengameart/wood_chop-5'),110,1700),1,0),(filt(load('impact-sounds/impactPunch_medium_002'),None,1200),.8,0)),None,3400),.001,16,.04)
O['head']=verb(env(mix(.5,(filt(pitch(load('opengameart/bell-4'),.75),None,1900),.55,.004),(load('impact-sounds/impactPunch_heavy_001'),.9,0),(filt(load('impact-sounds/impactGlass_medium_002'),None,1500),.35,0)),.001,6,.15),.6,.16,1700,.2)
O['kill']=verb(env(mix(1.2,(load('opengameart/drum-4'),1,0),(filt(load('impact-sounds/impactPlate_heavy_000'),None,900),.7,.01),(filt(pitch(load('opengameart/bell-4'),.5),None,1300),.55,.03),(load('opengameart/drum-3'),.6,.13)),.001,1.6,.3),1.6,.30,1500,.6)
O['hurt']=env(filt(mix(.4,(load('impact-sounds/impactPunch_medium_000'),1,0),(load('impact-sounds/impactSoft_heavy_001'),.6,0)),None,1600),.001,5,.1)
O['clack']=env(filt(load('opengameart/reload-4'),140,2300,2),.001,3,.05); O['click']=env(filt(pitch(cut(load('opengameart/wood_chop-4'),0,.12),.9),150,1900,2),.001,16,.03); O['empty']=env(filt(load('impact-sounds/impactMetal_medium_000') if os.path.exists(S+'impact-sounds/impactMetal_medium_000.mp3') else load('impact-sounds/impactMetal_heavy_003'),120,1500),.001,22,.03)
O['dash']=verb(env(mix(.6,(filt(load('rpg-audio/cloth3'),60,1600),1,0),(filt(cut(load('opengameart/whoosh-3'),3.2,3.7),90,1500),.8,.02),(load('opengameart/whoosh-5'),.5,.0)),.01,2.5,.2),.7,.2,1500,.2)
O['gust']=verb(env(mix(1.5,(filt(pitch(load('opengameart/wind-3'),1.25),60,1700),1.2,0),(filt(cut(load('opengameart/whoosh-3'),2.9,4.2),70,1300),.8,0),(load('sci-fi-sounds/forceField_001'),.35,0)),.05,1.2,.5),1.0,.25,1500,.4)
O['boom']=verb(sat(env(mix(1.6,(pitch(load('sci-fi-sounds/explosionCrunch_003'),.82),1,0),(filt(load('opengameart/splash-3'),None,1900),.55,.05),(thump(95,28,4,1.1),1.0,0)),.001,1.7,.4),1.7),1.6,.32,1400,.7)
# 近战：拔刀、挥砍、入肉
O['draw']=verb(env(mix(.5,(filt(load('rpg-audio/drawKnife2'),200,4200),1,0),(filt(load('rpg-audio/cloth3'),60,1600),.35,0)),.002,4,.12),.5,.16,1800,.15)
O['swing']=env(mix(.34,(filt(load('opengameart/whoosh-2'),120,3200),1,0),(filt(load('rpg-audio/knifeSlice2'),300,3600),.45,.03)),.004,5,.08)
O['slice']=verb(env(mix(.4,(filt(load('rpg-audio/knifeSlice'),200,4000),1,0),(filt(load('impact-sounds/impactPunch_medium_002'),None,1300),.9,.01),(filt(load('impact-sounds/impactSoft_heavy_001'),None,900),.4,0)),.001,7,.1),.5,.16,1700,.15)
# 龙啸：深吼 + 低吼 + 雷声 + 火焰 + 振翅
fire=filt(cut(load('sci-fi-sounds/thrusterFire_003'),1.0,3.6),50,1300); tf=np.arange(len(fire))/SR; fire*=np.minimum(1,tf/.35)*np.exp(-np.maximum(0,tf-1.1)*1.7)
r2=pitch(load('opengameart/roar-2'),.70); r3=pitch(load('opengameart/roar-3'),.56); r1=filt(pitch(load('opengameart/roar-1'),.62),70,1500)
O['roar']=verb(sat(env(mix(3.5,(r2,1.0,0),(r3,.85,.04),(r1,.42,.05),(filt(cut(load('opengameart/thunder-1'),.6,3.4),None,700),.55,0),(fire/np.abs(fire).max(),.38,.15),(load('opengameart/wing_flap-1'),.8,.1),(thump(70,32,2.2,1.4),.45,0)),.03,.35,.7),1.8),2.6,.45,1300,1.3)
O['heal']=verb(env(mix(1.6,(filt(load('opengameart/magic-4'),None,1700),.7,0),(filt(pitch(load('opengameart/bell-4'),.75),None,1500),.6,.05),(filt(pitch(load('opengameart/bell-4'),1.0),None,1500),.4,.22)),.02,1.4,.4),1.6,.35,1600,.6)
O['bloom']=verb(env(mix(1.1,(filt(load('opengameart/magic-4'),200,2600),.7,0),(filt(pitch(load('opengameart/bell-4'),1.25),200,2400),.35,.02),(filt(pitch(load('opengameart/bell-4'),1.88),200,2600),.22,.12),(filt(load('opengameart/whoosh-2'),None,2400),.6,0)),.004,3,.25),1.0,.28,1700,.35)
O['stone']=verb(env(mix(1.2,(load('impact-sounds/impactMining_000'),1,0),(load('impact-sounds/impactMining_003'),.9,.09),(load('impact-sounds/impactMining_001'),.8,.19),(pitch(load('impact-sounds/impactMining_004'),.7),.9,.27),(load('sci-fi-sounds/lowFrequency_explosion_001'),.6,0)),.002,1.4,.3),1.0,.25,1300,.4)
hk='opengameart/seagull-1' if os.path.exists(S+'opengameart/seagull-1.mp3') else 'opengameart/bird-4'
O['hawk']=verb(env(mix(1.2,(filt(pitch(cut(load(hk),0,1.0),.72),None,1700),.7,.1),(filt(load('opengameart/wing_flap-2'),None,1500),.9,0),(filt(pitch(load('opengameart/wing_flap-2'),.85),None,1300),.7,.32)),.01,1.2,.3),1.4,.35,1500,.4)
for i in range(4): O[f'step{i}']=env(filt(mix(.16,(load(f'impact-sounds/footstep_concrete_00{i}'),1,0),(filt(load(f'rpg-audio/footstep0{i}'),150,1900),.35,0)),None,2000),.001,8,.04)
O['land']=env(filt(mix(.3,(load('impact-sounds/impactSoft_heavy_001'),1,0),(load('impact-sounds/footstep_concrete_004'),.7,0),(load('rpg-audio/cloth4'),.2,.02)),None,1500),.001,6,.08)
# 每个声音的目标亮度（频谱中心 Hz）：用平滑的频谱倾斜去够，不加尖峰，所以清脆但不刺耳
AIM=dict(g4=1200,bloom=1400,g0=1250,g1=900,g2=760,g3=1250,hit=1150,head=1250,kill=850,hurt=520,dash=1000,gust=850,boom=480,roar=430,heal=1100,stone=560,hawk=1150,step0=700,step1=700,step2=700,step3=700,land=380,draw=1900,swing=1300,slice=1300)
def tilt(a,p):
    n=len(a)+2048; F=np.fft.rfft(a,n); f=np.fft.rfftfreq(n,1/SR); return np.fft.irfft(F*(np.clip(f,70,6500)/600)**p*(1/np.sqrt(1+(f/10500)**8)),n)[:len(a)]
def cen(a): S2=np.abs(np.fft.rfft(a))**2; return (S2*np.fft.rfftfreq(len(a),1/SR)).sum()/S2.sum()
for k,t in AIM.items():
    lo,hi=-.6,1.5
    for _ in range(14):
        m=(lo+hi)/2; lo,hi=(m,hi) if cen(tilt(O[k],m))<t else (lo,m)
    O[k]=tilt(O[k],m); print(k,'倾斜 %.2f'%m,end='  ')
print()
os.makedirs('/tmp/snd',exist_ok=True); out={}; tot=0
for k,a in O.items():
    a=a-a.mean(); e=np.sqrt(np.convolve(a*a,np.ones(2205)/2205,'same').max()); a=a*min(.95/np.abs(a).max(),.42/e)
    Sp=np.abs(np.fft.rfft(a))**2; f=np.fft.rfftfreq(len(a),1/SR); print(f"{k:6s} {len(a)/SR:4.2f}s 频谱中心 {(Sp*f).sum()/Sp.sum():5.0f}Hz  >4kHz 能量 {Sp[f>4000].sum()/Sp.sum()*100:4.1f}%  峰 {np.abs(a).max():.2f}")
    p=f'/tmp/snd/{k}.mp3'; subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-b:a','112k',p],input=a.astype('f4').tobytes(),check=True); b=open(p,'rb').read(); tot+=len(b); out[k]=base64.b64encode(b).decode()
open('/home/claude/game/src/58-sound-data.js','w').write('// 由 bake/bake_sounds.py 生成。素材：npm game-sound-effects（Kenney / OpenGameArt / FSD50K，CC0 1.0），已混音与柔化\nconst SOUNDS = '+json.dumps(out,separators=(',',':'))+';\n'); print(tot//1024,'KB')
