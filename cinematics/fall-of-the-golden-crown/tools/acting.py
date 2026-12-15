"""Bake the actor cels offline. Requires opencv-python-headless and numpy."""
from pathlib import Path
import sys
import numpy as np

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root/'out/motion-tools'))
import cv2 as cv
cv.setNumThreads(4)
dest = root/'plates/motion'
dest.mkdir(exist_ok=True)
w,h = 800,450
grid = np.dstack(np.meshgrid(np.arange(w), np.arange(h))).astype('float32')

def sample(im, pos):
    return cv.remap(im, pos, None, cv.INTER_LINEAR, borderMode=cv.BORDER_REFLECT_101)

def flow(a,b):
    # Coarse-to-fine correspondence. Keep high frequency brushwork from the original cels.
    dis = cv.DISOpticalFlow_create(cv.DISOPTICAL_FLOW_PRESET_MEDIUM)
    dis.setFinestScale(0)
    dis.setVariationalRefinementIterations(8)
    return dis.calc(cv.cvtColor(a,cv.COLOR_BGR2GRAY),cv.cvtColor(b,cv.COLOR_BGR2GRAY),None)

def between(a,b):
    f,r = flow(a,b),flow(b,a)
    for t in (.20,.40,.60,.80):
        # Invert the two displacements on the intermediate frame. Step across occlusions
        # on the central exposure rather than showing transparent armour or double eyes.
        left,right = grid.copy(),grid.copy()
        for _ in range(3):
            left = grid-t*sample(f,left)
            right = grid-(1-t)*sample(r,right)
        x,y = sample(a,left),sample(b,right)
        delta = cv.GaussianBlur(cv.absdiff(x,y).mean(2),(13,13),3)
        weight = t + np.clip((delta-12)/25,0,1)*((t>.5)-t)
        yield np.round(x+(y.astype(float)-x)*weight[:,:,None]).astype('uint8')

for path in sorted((root/'plates/acting').glob('*.png')):
    im = cv.imread(str(path))
    a,b = im.shape[0]//2,im.shape[1]//2
    keys = [cv.resize(im[y+10:y+a-10,x+14:x+b-14],(w,h),interpolation=cv.INTER_LANCZOS4)
            for y in (0,a) for x in (0,b)]
    # The guards are upright in the second drawing, already kneeling in the first.
    if path.stem=='50':
        keys=[keys[i] for i in (1,0,2,3)]
    frames=[]
    for first,last in zip(keys,keys[1:]):
        frames.append(first)
        frames.extend(between(first,last))
    frames.append(keys[-1])
    atlas=np.vstack([np.hstack(frames[i:i+4]) for i in range(0,16,4)])
    assert cv.imwrite(str(dest/(path.stem+'.jpg')),atlas,[cv.IMWRITE_JPEG_QUALITY,96])
    print(path.stem,flush=True)
# Separate the marching silhouettes from the aqueduct so their feet travel along its slope.
march = cv.imread(str(dest/'41.jpg'))
Y,X = np.mgrid[:h,:w]
deck = 215 + .059*X
def matte(frame):
    blue,green,red = cv.split(frame.astype(float))
    mask = np.clip((92-red+blue)/42,0,1)
    mask *= np.clip(deck+2-Y,0,1)*(X<569)
    mask *= ((Y>154)|(X<210)|((X<348)&(Y>26))|((X<500)&(Y>91))|((X<530)&(Y>141)))
    return mask

base=march[:h,:w].copy()
mask = cv.dilate((matte(base)>.25).astype('uint8'),np.ones((6,6),'uint8'))
sky = cv.inpaint(base,mask,6,cv.INPAINT_TELEA)
sky[Y>=deck]=base[Y>=deck]
cv.imwrite(str(dest/'sky.jpg'),sky)
army=[]
for i in range(4):
    frame=march[i*h:(i+1)*h,i*w:(i+1)*w]
    army.append(np.dstack((frame,(255*matte(frame)).astype('uint8'))))
cv.imwrite(str(dest/'army.png'),np.hstack(army))
