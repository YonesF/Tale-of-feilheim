"""The narrator: an original voice blended from two Kokoro voices (55 % bm_george + 45 % am_onyx), British English.

    LIB=<lemo-opuscar library> "$LIB/.venv/bin/python" voice/tts_blend.py voice/lines.json out/voice

Writes out/voice/<id>.wav (24 kHz mono, silence trimmed) and dur.json: the same outputs as $LIB/core/tts/tts.py, whose
interface it follows. A line's "onset" (seconds) softens its first attack with a raised-cosine fade: a vowel-initial
invented word ("Aurel-heim") otherwise starts with a hard glottal blip that speech-to-text hears as a "B".
Kokoro-82M (Apache-2.0) via kokoro-onnx; the model files are the library's (core/tts/).
"""
import sys, os, json, numpy as np, soundfile as sf
LIB = os.environ.get('LIB') or sys.exit('set LIB to the lemo-opuscar library folder')
from kokoro_onnx import Kokoro
BLEND = {'bm_george': .55, 'am_onyx': .45}
k = Kokoro(f'{LIB}/core/tts/kokoro-v1.0.onnx', f'{LIB}/core/tts/voices-v1.0.bin')
style = sum(w * k.get_voice_style(v) for v, w in BLEND.items())
lines, out = json.load(open(sys.argv[1], encoding='utf-8')), sys.argv[2]
os.makedirs(out, exist_ok=True); dur = {}
for L in lines:
    a, sr = k.create(L['text'], voice=style, speed=L.get('speed', .85), lang=L.get('lang', 'en-gb'))
    nz = np.where(np.abs(a) > np.abs(a).max() * .02)[0]
    a = a[max(0, nz[0] - int(.03 * sr)): nz[-1] + int(.08 * sr)].astype(np.float32)
    if L.get('onset'):
        on = int(np.argmax(np.abs(a) > np.abs(a).max() * .05)); n = int(L['onset'] * sr)
        a[:on] = 0; a[on:on + n] *= (0.5 - 0.5 * np.cos(np.linspace(0, np.pi, len(a[on:on + n])))).astype(np.float32)
    sf.write(os.path.join(out, f"{L['id']}.wav"), a, sr); dur[L['id']] = round(len(a) / sr, 3)
    print(L['id'], dur[L['id']], L['text'])
json.dump(dur, open(os.path.join(out, 'dur.json'), 'w'), indent=1)
