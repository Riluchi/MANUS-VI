"""An eight-panel sightseeing balloon with suspension, wickerwork and burner."""
import sys
from math import cos, sin, pi
from pathlib import Path
sys.path.insert(0,str(Path(sys.argv[1]).resolve()))
from traildraw.spatial import SpatialPen

g = SpatialPen()
profile = [
    (218,64), (232,67), (256,80), (286,100), (322,130), (365,165),
    (410,196), (452,218), (491,229), (528,234), (565,233), (601,227),
    (637,215), (671,197), (703,173), (733,143), (757,108),
    (773,72), (781,38)]
g.lathe(profile,rings=[0,1,9,18],meridians=8,segments=40)
def radius(y):
    for (low,r0),(high,r1) in zip(profile,profile[1:]):
        if low<=y<=high:
            return r0+(r1-r0)*(y-low)/(high-low)
    raise ValueError(y)

# Each panel spans the chord between two ribs. Both scalloped hoops touch every rib.
def panel(i,t,y):
    r = radius(y)
    a = i*pi/4
    b = (i+1)*pi/4
    return (r*((1-t)*cos(a)+t*cos(b)),y,r*((1-t)*sin(a)+t*sin(b)))
for top in (492,469):
    hoop=[]
    for i in range(8):
        for j in range(12):
            t=j/12
            hoop.append(panel(i,t,top-41*4*t*(1-t)))
    g.line(*hoop,hoop[0])
# Small diamonds along the upper belt, floating clear of the top valve.
for i in range(8):
    diamond=[]
    corners=[(.50,554),(.72,601),(.50,647),(.28,601),(.50,554)]
    for ((t0,y0),(t1,y1)) in zip(corners,corners[1:]):
        for j in range(3):
            diamond.append(panel(i,t0+(t1-t0)*j/3,y0+(y1-y0)*j/3))
    g.line(*diamond,diamond[0])

def frame(y,half_x,half_z):
    return [(half_x*sx,y,half_z*sz) for sx,sz in [(1,1),(-1,1),(-1,-1),(1,-1)]]
levels=[(0,59,45),(20,62,48),(83,70,56),(97,72,58)]
base=frame(*levels[0])
rim=frame(*levels[-1])
for level in levels:
    ring=frame(*level)
    g.line(*ring,ring[0])
for p,q in zip(base,rim):
    g.line(p,q)

def interp(a,b,t):
    return tuple(x+t*(y-x) for x,y in zip(a,b))
a,b=frame(*levels[1]),frame(*levels[2])
for i in range(4):
    pts=[]
    for j in range(7):
        v = (a if j%2==0 else b)
        pts.append(interp(v[i],v[(i+1)%4],j/6))
    g.line(*pts)
# Paired suspension lines from the four basket corners to the balloon's mouth.
for i,c in enumerate(rim):
    def cleat(offset):
        theta = pi/4+pi/2*i+offset*pi/10
        return (64*cos(theta),218,64*sin(theta))
    g.line(cleat(-1),c,cleat(1))
# A rectangular burner frame, its burner and a pilot flame.
burner=frame(159,34,30)
g.line(*burner,burner[0])
for c,p in zip(rim,burner):
    g.line(c,p)
for i in [0,1]:
    g.line(burner[i],burner[(i+2)%4])
g.lathe([(159,17),(177,24)],rings=[0,1],meridians=4,segments=16)
g.line((-24,177,0),(24,177,0))
g.line((0,177,0),(-7,188,0),(-3,197,0),(1,203,0),(6,187,0),(0,177,0))
anchor = g.strokes[0][0]
assert anchor == (64,218,0)
pen = SpatialPen()
for path in g.strokes:
    pen.line(*(tuple(v-a for v,a in zip(p,anchor)) for p in path))
out = Path(sys.argv[2])
if out.exists(): raise SystemExit('Choose a new target')
pen.compile().save(out)
