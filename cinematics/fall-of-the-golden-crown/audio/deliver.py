"""Replace audio only. Check compressed picture payload before publishing each file."""
from pathlib import Path
import subprocess as sp
import json, shutil, sys

root = Path(__file__).resolve().parents[1]
out = root/'out'
audio = out/'audio'
film = root.parent.parent/'src/film'


def picture(path):
    return sp.check_output(['ffmpeg','-v','error','-i',path,'-map','0:v','-c','copy','-f','hash','-'])


def publish():
    for src in [root/'fall-of-the-golden-crown.mp4',film/'opening.mp4',film/'opening.webm']:
        original = out/('original-'+src.name)
        if not original.exists():
            shutil.copy2(src,original)
        dest = out/('new-'+src.name)
        codec = ['libopus','-b:a','128k'] if src.suffix=='.webm' else ['aac','-b:a','224k','-movflags','+faststart']
        sp.run(['ffmpeg','-v','error','-y','-i',src,'-i',audio/'mix.wav','-map','0:v','-map','1:a',
                '-c:v','copy','-c:a',*codec,dest],check=True)
        if picture(src)!=picture(dest):
            raise RuntimeError('Picture mismatch '+src.name)
        try:
            dest.replace(src)
        except PermissionError:
            # Windows can allow writes but deny renaming a file held open by the preview.
            shutil.copyfile(dest,src)
            if picture(src)!=picture(dest):
                raise RuntimeError('Picture mismatch after copy '+src.name)
        print(src.name, picture(src).decode().strip())


def sheet():
    from score import load_story
    timeline = load_story()
    events = json.loads((audio/'events.json').read_text())['ev']
    voices = json.loads((audio/'mix.json').read_text())['voice']
    lines = json.loads((root/'voice/lines.json').read_text(encoding='utf8'))
    notes = [
        'Air before light. Distant city bell leads the reveal.',
        'Harp unfolds D–A–G–B over open strings. Remember the valley with warmth.',
        'Hold the place name above the banners. Bell on the gate.',
        'Horn takes the fifth. Armour glints travel right to left.',
        'Light touch on the oath. Gauntlet opens for the blossom.',
        'Full return of the theme at court. Tell this as a fond memory.',
        'Let the harmony sag under the crown. Pull back for the eye and red glint.',
        'Lower register. Each shutter closes a little more of the street.',
        'Measured pizzicato beneath the march. Stress the change of allegiance.',
        'Thin the ranks to a single draw. Leave space after brother.',
        '46.03–49.00 cello C–D under a held viola G. Ease back for the heartbeat at 48.60.',
        'The fifth climbs by sequence. Draw, then two contacts.',
        'Visor, break, fall, then the full bell at 62.20. Withdraw for the lantern.',
        '65.60–66.40 digital silence. Expose the last verdict against the windows.',
        'Torn banner and broken throne. Only half the theme survives.',
        'Let the city sink beneath the rush. Leave the new name clear.',
        'Thin the bed for the hand and pulse. Unresolved harp, then gameplay wind.'
    ]
    rows=['# The open fifth · 24 fps','', 'Seconds from first picture. F denotes the nearest zero-based frame. Voice ranges measure active speech.']
    for (a,b,name),note in zip(timeline['SHOTS'],notes,strict=True):
        rows.extend(['',f'## {a:.2f}–{b:.2f} · {name}', '',note,''])
        for v,line in zip(voices,lines,strict=True):
            if a<=v['t']<b:
                rows.append(f"- {v['on']:.3f}–{v['off']:.3f} · {line.get('caption',line['text'])}")
        for e in sorted(events,key=lambda x:x['t']):
            t=e['t']
            if a<=t<b and e['type']!='vo':
                rows.append(f"- {t:.3f} · F{round(t*24)} · {e.get('id',e['type'])}")
    (root/'audio/CUES.md').write_text('\n'.join(rows)+'\n',encoding='utf8')


if __name__=='__main__':
    if '--sheet' in sys.argv:
        sheet()
    else:
        publish()
