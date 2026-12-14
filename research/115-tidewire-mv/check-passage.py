"""Track both illuminated jambs over the eight passages in the final encoded film."""
import math
import subprocess
import sys
from statistics import median

def smooth(a,b,t):
    u=min(1.,max(0.,(t-a)/(b-a)))
    return u*u*(3-2*u)

def project(t,z,side):
    turn=smooth(47,51,t)*smooth(61,56,t)
    f=z/(z+16)
    x=960+3*math.sin(t*3.37)+219*turn*f*math.sin((t-47)*.67+.58)+side*3.25*1060/z
    # The last recess goes by as the cab levels with the island shore.
    # During these samples the ocean is still framed at y=638.
    level=548+(638-11-548)*smooth(61.5,64,t)
    x+=f*smooth(62.8,66,t)*(316+178*smooth(31,92,z))
    y=level+2*math.sin(t*2.13)+29*turn*f*math.sin(t*.79)+(.012*math.sin(t*2*math.pi)-.01)*1060/z
    return (x*.4,y*.4-180)

def check(movie,offset):
    # Decode only the band containing the pink strip above each recess.
    opts=['ffmpeg','-nostdin','-v','error','-ss',str(48-offset),'-i',movie,'-t','16','-an',
          '-vf','scale=768:432,crop=768:72:0:180,format=gray','-f','rawvideo','-']
    raw=subprocess.check_output(opts)
    assert len(raw)==960*768*72
    tests=0
    missed=[]
    for i in range(8):
        count=[0,0]
        fails=[0,0]
        for frame in range(42,62):
            index=120*i+frame
            t=48+index/60
            b=11.35-frame*8/60
            for n,side in enumerate((-1,1)):
                p,q=(project(t,z,side) for z in (b-1.84,b-.40))
                lo=max(0,min(p[0],q[0]))
                hi=min(768,max(p[0],q[0]))
                if hi-lo<12:
                    continue
                # Stay clear of the borders and allow for subpixel projection.
                samples=[]
                for x in range(math.ceil(lo+3),math.floor(hi-3)):
                    y=round(p[1]+(q[1]-p[1])*(x-p[0])/(q[0]-p[0]))
                    assert 2 <= y < 70, (t, x, y)
                    samples.append(max(raw[(index*72+y+dy)*768+x] for dy in (-2,-1,0,1,2)))
                count[n]+=1
                tests+=1
                if median(samples)<120:
                    fails[n]+=1
                    missed.append((round(t,4),side,round(hi-lo),int(median(samples))))
        print('passage',i+1,'visible L/R',count,'missing L/R',fails)
    print(len(missed),'missing /',tests,'checks',missed[:4])
    if tests!=206 or missed: sys.exit(1)

def entrance(movie,offset):
    # At 44.000 s only the mountain should remain in the exposure.
    size=192*108
    raw=subprocess.check_output(['ffmpeg','-nostdin','-v','error','-ss',str(43.75-offset),
        '-i',movie,'-frames:v','17','-an','-vf','scale=192:108,format=gray','-f','rawvideo','-'])
    assert len(raw)==17*size
    a,b,c=[raw[i*size:(i+1)*size] for i in (14,15,16)]
    before=sum(abs(x-y) for x,y in zip(a,b))/size
    after=sum(abs(x-y) for x,y in zip(b,c))/size
    print(f'44 s: mean luma change at cut {before:.2f}, next frame {after:.2f}')
    if before<12 or after>.20*before:
        raise SystemExit('Missing cut or cross-frame ghosting at 44 s')

def continuity(movie,offset):
    # The former cuts were on these exact frames. Compare a low-resolution
    # view either side of each one to reject a sudden change in the whole image.
    for second in (46, 66, 68):
        seek=second-offset-.25
        cmd=['ffmpeg','-nostdin','-v','error','-ss',str(seek),'-i',movie,
             '-frames:v','16','-an','-vf','scale=192:108,format=gray','-f','rawvideo','-']
        frames=subprocess.check_output(cmd)
        size=192*108
        assert len(frames)==16*size
        a,b=frames[-2*size:-size],frames[-size:]
        diff=sum(abs(x-y) for x,y in zip(a,b))/size
        print(f'{second} s: adjacent-frame mean luma change {diff:.2f}')
        if diff>15:
            raise SystemExit('Unexpected hard cut')

if __name__ == '__main__':
    offset=int(sys.argv[2]) if len(sys.argv)>2 else 0
    entrance(sys.argv[1],offset)
    continuity(sys.argv[1],offset)
    check(sys.argv[1],offset)
