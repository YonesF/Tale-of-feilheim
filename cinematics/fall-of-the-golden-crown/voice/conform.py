"""Conform the approved continuous Gemini take to the locked picture without shifting pitch."""
from pathlib import Path
import subprocess, json
import soundfile as sf
import numpy as np

root = Path(__file__).resolve().parents[1]
out = root/'out/voice'
out.mkdir(parents=True,exist_ok=True)
x,sr = sf.read(root/'voice/Algenib.flac')
# Hand cut on the breath gaps of this specific take. Last value is the maximum slot.
cuts = [(0,7.71,6.34),(8.05,9.19,1.34),(9.55,14.82,4.9),(14.97,20.48,5.45),
        (21.35,26.26,4.36),(26.92,30.58,3.85),(31.4,36.03,4.48),(36.65,41.52,4.55),
        (42.36,44.45,2.2),(45.63,48.23,2.7),(48.49,53.56,5.04),(54.69,57.82,3.4),
        (59.09,60.29,1.75),(61.34,63.04,1.94),(65.3,68.6,3.36),(69.45,73.54,4.14),
        (74.08,75.07,1.22),(76.14,80.04,4.01),(81.58,83.33,2.14)]
dur={}
for i,(start,end,slot) in enumerate(cuts,1):
    y=x[round(start*sr):round(end*sr)].copy()
    y[:120]*=np.linspace(0,1,120)
    y[-720:]*=np.linspace(1,0,720)
    if len(y)>slot*sr:
        data=subprocess.check_output(['ffmpeg','-v','error','-f','f32le','-ar',str(sr),'-i','-',
            '-af',f'rubberband=tempo={len(y)/sr/slot}:transients=mixed','-f','f32le','-'],input=y.astype('f').tobytes())
        y=np.frombuffer(data,dtype='f')
    key=f'l{i:02}'
    sf.write(out/(key+'.wav'),y,sr)
    dur[key]=round(len(y)/sr,3)
(out/'dur.json').write_text(json.dumps(dur))
