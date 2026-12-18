"""Lightweight original airliner and rescue helicopter for the island traffic."""
from math import cos, sin, pi
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
import fleet as f

def jet():
    f.start(21)
    # Low polygon counts for distant silhouettes and a single set of gear pivots.
    f.steps=[0,.05,.22,.52,.78,1]
    paint=f.paint('Livery','1676d8')
    body=[(0,.09,4,.09),(.67,1.04,4,.83),(1.72,1.66,4.14,1.32),
          (3,1.99,4.45,1.72),(4.5,2.14,4.66,2.05),(6,2.19,4.7,2.22),
          (31,2.19,4.7,2.22),(35,1.98,4.94,1.98),(39,1.25,5.37,1.37),
          (42,.48,5.79,.62),(43,.14,5.94,.18)]
    hull=f.tube(body,f.white,n=24).data
    hull.materials.append(paint)
    hull.materials.append(f.glass)
    for poly in hull.polygons:
        s=21-poly.center.y
        if not 0<s<43:continue
        _,w,z,h=f.segment(body,s)
        a=(poly.center.z-z)/h
        if a<-.25 or (s>33 and a<.55):poly.material_index=1
        if 1<s<2.8 and .35<a<.95:poly.material_index=2
    f.rod('Windshield divider',(0,1.26,5.25),(0,2.38,5.85),.06,f.white,6)
    f.wing([(6,29,41,0,.68),(7,32,41,0,.56),(13.8,38.2,42.4,0,.18)],1,paint,paint,True)
    f.wing([(12,36.69,42.04,0,.31),(12.91,37.28,42.22,0,.29)],1,f.yellow,f.yellow,True)
    for d in [-1,1]:
        f.wing([(1.25,13,26,3.54,.87),(7,17,26,3.89,.52),(19.8,24,26.8,5.1,.19)],d,f.metal,f.grey)
        f.wing([(19.77,24,26.8,5.08,.22),(20.59,25.24,26.93,7.36,.1)],d,paint,paint)
        f.wing([(.35,33.2,39,5.48,.61),(7.7,38,40.5,6.69,.2)],d,f.metal,f.grey)
        x=7*d
        f.box('Pylon',x,18,3.55,.53,5,1.46,f.grey)
        f.tube([(13.1,1.39,2.24,1.4),(14,1.58,2.24,1.52),(17.2,1.47,2.28,1.39),
                (18.2,1.12,2.28,1.05)],paint,x,16)
        f.rod('Rim',(x,12.9,2.24),(x,13.3,2.24),1.42,f.metal,16)
        f.rod('Fan',(x,12.82,2.24),(x,12.91,2.24),1.26,f.black,16)
        f.rod('Spinner',(x,12.59,2.24),(x,12.84,2.24),.12,f.grey,10,.39)
        f.rod('Nozzle',(x,17.1,2.3),(x,19.5,2.3),1.13,f.steel,14,.91)
        f.rod('Exhaust',(x,19.48,2.3),(x,19.56,2.3),.81,f.black,14)
        for j in range(31):
            s=6.9+j*.772
            if j not in (13,14):f.box('Window',d*2.18,s,5.14,.11,.44,.55,f.glass)
        for s in (5.4,17.32,31.25):
            f.box('Door',d*2.13,s,4.91,.24,1.12,1.73,f.grey)
            f.box('Inset',d*2.15,s,4.91,.24,.98,1.59,f.white)
            f.box('Window',d*2.18,s,5.15,.22,.47,.47,f.glass)
    def wheels():
        for x,s,h in [(0,4,.4),(-3.2,22,.58),(3.2,22,.58)]:
            f.rod('Strut',(x,s,h),(x,s,3.65),.15,f.steel,6)
            for d in (-1,1):
                f.rod('Tyre',(x+d*.1,s,h),(x+d*.55,s,h),h,f.black,10)
                f.rod('Cap',(x+d*.56,s,h),(x+d*.58,s,h),h*.58,f.rim,8)
    f.assembly('Undercarriage',(0,21,3.6),wheels)
    f.save('airliner')

def helicopter():
    f.start(5.1)
    shell=[(0,.13,1.84,.13),(.44,1.07,1.94,.96),(1.76,1.58,2.26,1.51),
           (3.4,1.81,2.48,1.79),(6.1,1.81,2.48,1.79),(8,1.34,2.67,1.34),(9.8,.7,2.93,.7)]
    f.tube(shell,f.yellow,n=16)
    f.tube([(9.4,.74,2.92,.74),(13,.45,3.39,.45),(16.6,.24,3.88,.24)],f.yellow,n=12)
    f.tube([(.24,.74,2.38,.41),(.68,1.26,2.62,.8),(1.8,1.58,2.86,1.03),(3,1.79,2.96,1)],f.glass,n=16)
    f.detail([(0,.17,2.24),(0,.55,3.38),(0,1.8,3.92),(0,3.1,4.1)],.067,f.yellow)
    f.wing([(3.6,14.4,16.9,0,.29),(6.84,16.18,17.56,0,.1)],1,f.red,f.red,True)
    f.box('Stabiliser',0,13.1,3.45,5,1.04,.16,f.red)
    for d in [-1,1]:
        f.box('Stripe',d*1.72,4.9,2.05,.21,4.2,.36,f.red)
        for s in (3.83,5.29,6.58):f.box('Glazing',d*(1.71 if s<6 else 1.61),s,2.95,.27,1.14,1.02,f.glass,.12)
        f.box('Cross',d*1.78,4.2,1.73,.14,.26,.88,f.white)
        f.box('Cross',d*1.78,4.2,1.73,.14,.86,.27,f.white)
        f.rod('Turbine',(.83*d,3.7,4.07),(.83*d,7.4,4.07),.61,f.yellow)
        f.rod('Outlet',(.83*d,7.4,4.07),(.83*d,8.45,4.07),.44,f.steel,12,.37)
        for s in (2.68,6.38):f.rod('Brace',(.99*d,s,1.4),(1.75*d,s,.1),.115,f.carbon,6)
        f.detail([(1.75*d,1.1,.42),(1.75*d,1.84,.1),(1.75*d,7.65,.1)],.11,f.steel)
    f.rod('Driveshaft',(0,5.1,4),(0,5.1,5.35),.2,f.steel)
    def rotor():
        f.rod('Head',(0,5.1,5.16),(0,5.1,5.55),.55,f.carbon)
        for d in [-1,1]:
            for a,b,m in [(.48,7.21,f.carbon),(7.21,7.79,f.white),(7.79,8.27,f.red)]:
                f.box('Blade',d*(a+b)/2,5.1,5.35,b-a,.46,.085,m)
                f.box('Blade',0,5.1+d*(a+b)/2,5.35,.46,b-a,.085,m)
    f.assembly('MainRotor',(0,5.1,5.35),rotor)
    def tail():
        f.rod('Axle',(-.4,16,5.05),(.48,16,5.05),.16,f.steel)
        f.box('Blade',.44,16,5.05,.08,.19,3.3,f.white)
        f.box('Blade',.44,16,5.05,.08,3.3,.19,f.carbon)
    f.assembly('TailRotor',(.44,16,5.05),tail)
    f.save('rescue')

jet()
helicopter()
