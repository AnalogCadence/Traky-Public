"""Render original Android counterparts of the five iOS tab symbols."""
from pathlib import Path
import math
import struct
import zlib


def segment(ax, ay, bx, by):
    dx, dy = bx-ax, by-ay
    def distance(x, y):
        t = max(0, min(1, ((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)))
        return math.hypot(x-ax-t*dx, y-ay-t*dy)
    return distance


def stroke(points, width=1.8):
    segments = [segment(*a, *b) for a,b in zip(points, points[1:])]
    return lambda x,y: any(d(x,y) <= width/2 for d in segments)


def circle(cx, cy, r):
    return lambda x,y: math.hypot(x-cx,y-cy) <= r


def ring(cx, cy, r, w=1.8):
    return lambda x,y: abs(math.hypot(x-cx,y-cy)-r) <= w/2


def box(cx, cy, w, h, r):
    def distance(x,y):
        dx,dy=abs(x-cx)-w/2+r,abs(y-cy)-h/2+r
        return math.hypot(max(dx,0),max(dy,0))+min(max(dx,dy),0)-r
    return distance


def outline(cx,cy,w,h,r):
    d=box(cx,cy,w,h,r)
    return lambda x,y: abs(d(x,y)) <= .9


def either(*shapes):
    return lambda x,y: any(f(x,y) for f in shapes)


def polygon(points):
    def inside(x,y):
        return sum((a[1]>y)!=(b[1]>y) and x < a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1])
                   for a,b in zip(points,points[1:]+points[:1]))%2 == 1
    return inside


star=polygon([(12+6*math.sin(i*math.pi/5)*(1 if i%2==0 else .45),
               12-6*math.cos(i*math.pi/5)*(1 if i%2==0 else .45)) for i in range(10)])
star_disc=circle(12,12,9.5)
calendar=either(outline(10.5,10.7,15,14,2.6),stroke([(3,8),(18,8)]),
                stroke([(7,2.5),(7,6)]),stroke([(14,2.5),(14,6)]),
                *(circle(x,y,.8) for x,y in [(7,11.5),(10.5,11.5),(14,11.5),(7,14.7),(10.5,14.7)]))
clock_cutout=circle(17.9,17.9,5.4)
clock=either(ring(17.9,17.9,4.1,1.6),stroke([(17.9,15.7),(17.9,18),(19.3,18.7)],1.25))
profile_ring=ring(12,12,9.4)
profile_inner=circle(12,12,8.6)
profile_body=lambda x,y: ((x-12)/6.6)**2+((y-19.6)/4.8)**2 <= 1 and profile_inner(x,y)
icons={
    'home':either(outline(12,10.2,18.8,12.3,2.3),stroke([(8.3,19),(15.7,19)])),
    'calendar':lambda x,y: clock(x,y) or (calendar(x,y) and not clock_cutout(x,y)),
    'explore':lambda x,y: star_disc(x,y) and not star(x,y),
    'profile':either(profile_ring,circle(12,9.5,3.05),profile_body),
    'search':either(ring(10.4,10.4,6.3,2),stroke([(14.9,14.9),(20,20)],2.1)),
}


def chunk(kind,data):
    return struct.pack('>I',len(data))+kind+data+struct.pack('>I',zlib.crc32(kind+data))


def png(shape, size=96):
    scan=bytearray()
    for y in range(size):
        scan.append(0)
        for x in range(size):
            opacity=sum(shape((x+dx)*24/size,(y+dy)*24/size) for dx in (.25,.75) for dy in (.25,.75))
            scan.extend((255,255,255,round(opacity*255/4)))
    return (b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',size,size,8,6,0,0,0))+
            chunk(b'IDAT',zlib.compress(scan,9))+chunk(b'IEND',b''))


if __name__=='__main__':
    out=Path(__file__).resolve().parents[1]/'assets'/'android-tabs'
    out.mkdir(parents=True,exist_ok=True)
    for name,shape in icons.items():
        (out/(name+'@4x.png')).write_bytes(png(shape))
        (out/(name+'.png')).write_bytes(png(shape,24))
