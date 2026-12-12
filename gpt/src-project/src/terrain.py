"""Build the radially spaced seabed as 16-bit elevation samples, in metres."""
import numpy as np
from scipy.ndimage import map_coordinates,gaussian_filter
from pathlib import Path
np.random.seed(1701)
n=801
s=np.linspace(-1,1,n)
axis=830*s+3100*s**9
x,z=np.meshgrid(axis,axis)
def N(x,z,cell):
 a=np.random.normal(size=(256,256))
 return map_coordinates(a, np.array([x/cell+69,z/cell+55]),order=3,mode='grid-wrap')
def sat(x):return np.minimum(1,np.maximum(x,0))
def mix(x,y,t):return x+(y-x)*sat(t)
X=x+32*N(x,z,165)+12*N(x,z,62)+4*N(x,z,19)
Z=z+31*N(x,z,220)+13*N(x,z,75)+4*N(x,z,21)
d=np.sqrt((X*.96)**2+(Z*.9)**2)
def ridge(x,z,c):return np.exp(-abs(N(x,z,c))*.94)
r=ridge(X,Z,248)*.77+ridge(X,Z,104)*.47+ridge(X,Z,59)*.21+ridge(X,Z,24)*.117+ridge(X,Z,9)*.063+ridge(X,Z,4)*.034
peak=sat((d-425)/360)
h=(r-.55)*mix(28,143,peak)+mix(-33,33,peak)+N(X,Z,220)*peak*38
h+=sat((d-900)/1520)*((r-.7)*563+153)
h*=1-.67*sat((-z-540)/560)*sat((.62-abs(x/z.clip(max=-.1)+.22))*4)
# headlands and glacial shoulders
for a,b,height,w in [(-560,278,139,213),(-450,-276,134,140),(428,-340,175,161),(511,179,85,108),(-259,439,68,101),(228,468,62,101),(-143,-642,88,175),(96,-786,50,137),(-270,190,34,78),(188,-173,71,61),(-190,-115,66,64),(-174,295,24,53),(-339,30,77,154)]:
 m=sat(1-np.hypot((X*.58+x*.42)-a,(Z*.58+z*.42)-b)/w)
 h+=height*(m**.89)*(.26+.8*r)
h=np.maximum(h,-46)
for a,b,w,alt in [(-335,38,63,22),(-463,-52,58,40),(-402,139,43,12),(-265,-54,44,14),(0,400,119,-18),(320,10,164,-28),(0,-350,232,-28),(0,55,86,-25)]:
 h=mix(h,alt,(w*1.5-np.hypot(x-a,z-b))/(w*.73))
h=mix(h,-14,(87-abs(x))/36*sat((550-z)/90))
h=gaussian_filter(h,1.04)+N(x,z,8)*2.1+N(x,z,3)*1.19
Path('src/terrain.bin').write_bytes(np.clip((h+64)*40,0,65535).astype('<u2').tobytes())
print(h.min(),h.max())
