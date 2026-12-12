"""Echo Tide, original stereo score and dialogue mix."""
import numpy as np
from scipy import signal as sig
from scipy.io import wavfile
import subprocess,json
from pathlib import Path
from dialogue import lines
Path("work").mkdir(exist_ok=True)
sr=48000
rng=np.random.default_rng(4717)
total=120*sr
bus=np.zeros((total,2),dtype='f')
fx=np.zeros_like(bus);voc=np.zeros_like(bus);room=np.zeros_like(bus)
def t(d):return np.arange(round(sr*d),dtype='f')/sr
def noise(n):return rng.standard_normal(n).astype('f')
def filt(x,lo,hi,order=3):
 if lo:y=sig.butter(order,[lo,hi],btype='bandpass',fs=sr,output='sos')
 else:y=sig.butter(order,hi,fs=sr,output='sos')
 return sig.sosfilt(y,x).astype('f')
def env(x,attack,release):
 return np.minimum(1,x/attack)*np.minimum(1,np.maximum(0,(x[-1]-x)/release))
def norm(x):return x/(np.sqrt(np.mean(x*x))+.0000001)
def add(b,time,s,gain,pan=0,reverb=0):
 i=round(sr*time);a=max(i,0);z=min(i+len(s),total)
 if z<=a:return
 data=np.stack([s[a-i:z-i]*gain*np.sqrt(1-pan),s[a-i:z-i]*gain*np.sqrt(1+pan)],axis=1)
 b[a:z]+=data
 if reverb: room[a:z]+=data*reverb
def hz(m):return 440*2**((m-69)/12)
def sine(x,f):return np.sin(2*np.pi*x*f)
def air(st,d,f1,f2,g,p=0,rise=0,b=fx):
 x=t(d);v=norm(filt(noise(len(x)),f1,f2))
 amp=env(x,min(.3,d*.17),min(.56,d*.3))
 if rise>0:amp*=np.exp((x-d)*rise)
 if rise<0:amp*=np.exp((x)*rise)
 add(b,st,v*amp,g,p)
def piano(st,m,g,life=5,pan=-.28):
 x=t(life);y=0
 for h,a in [(1,1),(2,.48),(3,.21),(4,.11),(5,.081),(6,.048),(9,.02)]:
  v=hz(m)*h*(1+.00016*h*h)
  y+=a*(.68*sine(x,v)+.32*sine(x,v*1.0024))*np.exp(-x*(.79+h*.127))
 y+=filt(noise(len(x)),600,3600)*np.exp(-x*52)*.21
 add(bus,st,y*env(x,.009,.24),g,pan,.68)
def strings(st,m,d,g,attack=1.7,shine=930):
 x=t(d)
 for p in [-.66,.66]:
  y=0
  for i in range(5):
   ph=hz(m)*x*rng.uniform(.993,1.007)+rng.random()+.025*sine(x,rng.uniform(3,5))
   y+=((ph%1)-.5)+.42*np.sin(ph*np.pi*2)
  y=norm(filt(y,45,shine))
  add(bus,st,y*env(x,min(attack,d*.47),min(d*.51,1.9))*(.88+.12*sine(x,.23)),g*.56,p,.32)
def bass(st,m,d,g):
 x=t(d);f=hz(m);w=sine(x,f)+.43*sine(x,f*2.005)+.16*sine(x,f*3.002)
 add(bus,st,w*env(x,.13,min(d*.4,.82)),g,0,.09)
def hit(st,g,m=26,d=3,hiss=.73):
 x=t(d);f=hz(m)
 phase=2*np.pi*(x*f+2.4*(1-np.exp(-x*23))+.48*(1-np.exp(-x*188)))
 y=(np.sin(phase)+.49*np.sin(phase*1.489))*np.exp(-2.47*x)
 y+=.44*norm(filt(noise(len(x)),41,165))*np.exp(-x*5)
 y+=hiss*(.34*norm(filt(noise(len(x)),496,3801))*np.exp(-x*21)+.182*norm(filt(noise(len(x)),120,844))*np.exp(-x*5.2))
 add(fx,st,np.tanh(y*1.27)*env(x,.004,.32),g,0,.52)
def horn(st,d,m,g):
 x=t(d)
 for p in [-.48,.48]:
  f=hz(m)*rng.uniform(.996,1.004);ph=x*f+.36*sine(x,.19)+.013*sine(x,4.11)
  a=.43+.57*np.exp(-x*.52)
  y=sum(sine(ph,h+rng.uniform(-.002,.002))*a**(h*.27)/h**.69 for h in range(1,15))
  y=np.tanh(y*1.32)
  add(bus,st,y*env(x,.156,d*.81),g,p,.57)
def sonar(st,f,g,p=0):
 x=t(4);y=(sine(x,f)+.44*sine(x,f*1.503)+.137*sine(x,f*2.03))*np.exp(-x*2.14)
 add(fx,st,y*env(x,.014,.8),g,p,.83)
def passby(st,g,d=2):
 x=t(d);a=d*.48;dist=np.sqrt(.095+(x-a)**2)
 y=norm(filt(noise(len(x)),43,530))*.79+norm(filt(noise(len(x)),831,3211))*.21
 y+=.61*sine(x-.12*dist,103)+.21*sine(x-.11*dist,217)
 for s in [-1,1]:add(fx,st-a,y*env(x,.29,.37)*np.exp(-dist*2)*(1+s*(x-a)/dist),g*.58,s*.87,.29)
print('Sea and telemetry',flush=True)
for p in [-.72,.72]:
 air(0,120,25,83,.007,p);air(0,120,300,2380,.0025,p)
 for i in range(26):
  a=i*4.71+rng.uniform(-.7,.7);x=t(6)
  v=norm(filt(noise(len(x)),78,1101))+.46*norm(filt(noise(len(x)),1500,7100))
  add(fx,a,v*(np.sin(np.pi*x/6)**2),.0039*(1+.8*(i<2)),p,.08)
for k,st in enumerate([1.4,8.9,16,22,28.5,32,38.45,43.95,48.15,51.97,58,64,69,72,75.5,79,81.5,84,87,89.5,91.5,93,96.46,108.5,115.98]):
 a=[.23,.32,.36,.33,.2,.55,.28,.24,.5,.73,.44,.37,.66,.33,.58,.57,.35,.93,.61,.48,.64,1,.38,1,.17][k]
 hit(st,.34*a,26 if k%4!=2 else 22)
 if k in [1,2,4,6,9,10,12,13,14,15,16,17,18,19,20,21]:passby(st+.13,.145*a+.039)
 if k in [2,5,8,9,12,17,21,23]:
  air(st-3,3.16,160,1740,.049*a,.21,.91);air(st,4.3,610,7301,.032*a,-.3,-.79)
for i,s in enumerate([1.83,5.81,18.65,22.55,26.3,29.6,36.2,41.26,46.56,62.2,65.31,68.51,95.73,115.2,118.41]):
 sonar(s,587.32 if i%3 else 440,.033+.013*(i%2),(-1)**i*.33)
for s in (9,72,100):
 for j in range(9):
  a=1.15 if s==9 else .58 if s==72 else .22
  if j*a>4 and s>95:break
  air(s+j*a,.33,90,870,.017 if s!=100 else .006,(-1)**j*.62,-6)
passby(37.95,.151,4);passby(42.46,.19,3.52);passby(74.9,.19,3.8);passby(88.12,.24,2.1)
print('Harmonics',flush=True)
for s,e,root,upper,g in [
 (0,10,26,[45,52,57,62],.009),(8,18,22,[41,48,53,57],.011),(16,24,29,[48,53,60,64],.013),(22,31,24,[43,50,55,58],.013),
 (28,39,26,[45,50,53,64],.016),(37,45,22,[41,48,53,60],.015),(43,49,21,[45,52,55,61],.011),
 (51,59,26,[45,50,53,64,69],.018),(57,65,22,[41,48,53,57,65],.017),(63,70,29,[48,53,60,65,69],.017),
 (68,76,24,[43,50,55,62,67],.017),(74,80,26,[45,53,57,64,69],.023),(78.3,84,22,[46,53,57,62,70],.023),
 (83,89,29,[48,53,57,65,72],.032),(87.85,93.3,24,[43,50,55,62,67,74],.031),(92.3,96.7,21,[45,52,55,61,69,73],.029),
 (98.5,106,22,[48,53,60],.007),(105,108.88,21,[45,52,55,61],.011),(108.39,116.3,26,[45,52,53,57,62,69],.022)]:
 for i,m in enumerate(upper):strings(s+i*.041,m,e-s,g,2.1 if s<66 else .91,820 if s<70 else 1550)
 bass(s+.23,root,e-s-.22,g*3.35)
for i,(s,m) in enumerate([(2,74),(6,69),(9.8,65),(13.8,64),(17,62),(21,69),(23.1,72),(27,70),(38,62),(40.6,69),(44.2,65),(49.61,76),(97.31,74),(99.36,69),(102,65),(104.67,64),(108.53,62),(110.4,69),(112.34,74),(114,76)]):
 piano(s,m,.075 if s>96 else .054,5,(-1)**i*.27)
for s,m,d,g in [(9,38,5,.049),(16,41,5,.057),(32,38,4,.082),(48,33,3.26,.062),(52,38,5.7,.096),(58,34,4,.083),(69,36,4,.062),(75.5,38,3,.085),(84,41,4,.114),(88,36,3.8,.094),(93,33,3.5,.117),(108.54,38,6,.11)]:
 horn(s,d,m,g);horn(s+.08,d*.78,m+7,g*.52)
print('Pulses',flush=True)
for i in range(87):
 st=52+i*.5
 if st>=95.65:break
 m=next(m for tm,m in [(93,33),(88,36),(84,41),(79,34),(75,38),(69,36),(64,41),(58,34),(52,38)] if st>=tm)
 k=.41+.59*(i/87)
 for j in range(1+int(st>=72)):
  f=hz(m+12+[0,7,12,7,0,7,15,12][(i*2+j)%8]);x=t(.44)
  v=(sine(x,f)+.44*sine(x,2*f)+.28*sine(x,3*f)+.28*sine(x,.5*f))
  add(bus,st+j*.25,v*env(x,.032,.32)*np.exp(-x*4.1),k*.066,(-1)**j*.34,.27)
 if i%4 in [0,3] or st>=84:
  hit(st,.127*k if i%2 else .181*k,m-12,1.54,.23)
 if st>75:air(st+.24,.169,2600,10400,.014*k,.56,-18)
for p in [-.71,.71]:
 air(83,13.32,200,4500,.06,p,.244);air(91.1,5.3,3200,11100,.044,p,.61)
 x=t(11.9);add(bus,84.43,sine(50*np.exp2(x*.29),1)*np.linspace(0,1,len(x))**2*env(x,.1,.23),.014,p,.31)
air(96.53,10.25,1100,5460,.004,.45)
print('Voices',flush=True)
subs=[];duck=np.ones(total,'f')
for i,(at,line,k,*_) in enumerate(lines):
 data=subprocess.check_output(['ffmpeg','-loglevel','error','-i',f'src/voices/{i:02}.mp3','-f','f32le','-ac','1','-ar',str(sr),'-'])
 y=np.frombuffer(data,'<f4').copy()
 nz=np.where(abs(y)>.003)[0]
 y=y[max(0,nz[0]-2600):nz[-1]+4600]
 y=filt(y,107 if k==0 else 190,10800 if k==0 else 4900,2)
 if k==1 or k==2:
  y=filt(y,325,3530,3)
  y=np.tanh(y*4)
  y*=.91+.056*sine(t(len(y)/sr),43)
  for a in [at-.12,at+len(y)/sr]:
   air(a,.16,600,7300,.037,-.19,-16)
   sonar(a,1147 if a<at else 813,.012,.13)
  air(at,len(y)/sr,800,5740,.008,-.12)
 if k==3:y=filt(y,138,3800,2)
 y=norm(np.tanh(norm(y)*.43))
 vol=[.123,.109,.103,.108][k]
 add(voc,at,y,vol,0,[.14,.24,.11,.47][k])
 if k==1 or k==3:add(voc,at+.217,y,vol*.18,-.42,.18)
 span=len(y)/sr
 subs.append([at-.11,round(at+max(span+.35,1.47),3),line])
 a=int((at-.3)*sr);xx=t(span+.83)
 duck[a:a+len(xx)]=np.minimum(duck[a:a+len(xx)],1-.392*env(xx,.29,.48))
Path('src/subs.json').write_text(json.dumps(subs,ensure_ascii=False),encoding='utf8')
for ch in [0,1]:
 x=t(4.8);ir=filt(noise(len(x)),69,5503,2)*np.exp(-1.39*x)*env(x,.058,.71)
 ir[:1940]=0;ir/=np.sqrt(np.sum(ir*ir))
 room[:,ch]=sig.oaconvolve(room[:,ch],ir)[:total]
music=(bus+fx)*duck[:,None]+room*.65+voc
music*=env(t(120),.36,.92)[:,None]
music=np.tanh(music*1.88)*.934
wavfile.write('work/soundtrack.wav',sr,(music*32766).astype('<i2'))
print('rms',20*np.log10(np.sqrt((music**2).mean())),'peak',abs(music).max(),flush=True)
subprocess.run(['ffmpeg','-loglevel','error','-y','-i','work/soundtrack.wav','-b:a','192k','src/track.mp3'],check=True)
