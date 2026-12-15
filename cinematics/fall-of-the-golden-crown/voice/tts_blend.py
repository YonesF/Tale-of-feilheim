"""The narrator: a fixed English baritone ensemble with line-specific pacing.


    LIB=<lemo-opuscar library> "$LIB/.venv/bin/python" voice/tts_blend.py voice/lines.json out/voice

Writes out/voice/<id>.wav (24 kHz mono, silence trimmed) and dur.json: the same outputs as $LIB/core/tts/tts.py, whose
interface it follows. A line's "onset" (seconds) softens its first attack with a raised-cosine fade: a vowel-initial
invented word ("Aurel-heim") otherwise starts with a hard glottal blip that speech-to-text hears as a "B".
Kokoro-82M (Apache-2.0) via kokoro-onnx; the model files are the library's (core/tts/).
"""
import sys, os, json, numpy as np, soundfile as sf
LIB = os.environ.get('LIB') or sys.exit('set LIB to the lemo-opuscar library folder')
from kokoro_onnx import Kokoro
BLEND = {'am_fenrir': .48, 'bm_lewis': .32, 'am_michael': .20}
k = Kokoro(f'{LIB}/core/tts/kokoro-v1.0.onnx', f'{LIB}/core/tts/voices-v1.0.bin')
style = sum(w * k.get_voice_style(v) for v, w in BLEND.items())
lines, out = json.load(open(sys.argv[1], encoding='utf-8')), sys.argv[2]
os.makedirs(out, exist_ok=True); dur = {}
# Match the locked caption windows. The shorter attacks leave air after the revelations.
windows = [6.01,1.34,4.69,5.1,3.85,3.78,4.35,4.37,2.20,2.70,4.95,3.37,1.75,1.92,3.33,4.13,1.22,4.01,2.13]
pace = [.89,.94,.91,.88,.89,.86,.87,.92,.92,.87,.91,.89,.81,.82,.84,.86,.8,.86,.84]
for L, window, speed in zip(lines, windows, pace, strict=True):
    lang = 'en-us' if L['id'] in ('l03','l08','l09','l11') else 'en-gb'
    if os.getenv('RETAKE') and L['id'] not in os.environ['RETAKE'].split(','):
        dur[L['id']] = round(sf.info(os.path.join(out,L['id']+'.wav')).duration,3)
        continue
    a, sr = k.create(L['text'], voice=style, speed=speed, lang=lang)
    nz = np.where(np.abs(a) > np.abs(a).max() * .02)[0]
    a = a[max(0, nz[0] - int(.03 * sr)): nz[-1] + int(.08 * sr)].astype(np.float32)
    if abs(len(a)/sr-window) > .11:
        a,sr=k.create(L['text'],voice=style,speed=speed*len(a)/sr/window,lang=lang)
        nz=np.flatnonzero(abs(a)>abs(a).max()*.02)
        a=a[max(0,nz[0]-720):nz[-1]+1920]
    if len(a)/sr > window+.11:
        import subprocess
        audio = subprocess.check_output(['ffmpeg','-v','error','-f','f32le','-ar',str(sr),'-i','-',
                  '-af',f'atempo={len(a)/sr/window}','-f','f32le','-'],input=a.astype('f').tobytes())
        a=np.frombuffer(audio,dtype='f').copy()
    if L.get('onset'):
        on = int(np.argmax(np.abs(a) > np.abs(a).max() * .05)); n = int(L['onset'] * sr)
        a[:on] = 0; a[on:on + n] *= (0.5 - 0.5 * np.cos(np.linspace(0, np.pi, len(a[on:on + n])))).astype(np.float32)
    sf.write(os.path.join(out, f"{L['id']}.wav"), a, sr); dur[L['id']] = round(len(a) / sr, 3)
    print(L['id'], dur[L['id']], L['text'])
json.dump(dur, open(os.path.join(out, 'dur.json'), 'w'), indent=1)
