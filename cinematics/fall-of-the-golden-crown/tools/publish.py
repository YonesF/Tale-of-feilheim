"""Encode painted film, reusing the installed soundtrack byte-for-byte for picture-only updates."""
from pathlib import Path
import os,shutil,subprocess as sp,sys

root=Path(__file__).resolve().parents[1]
out=root/'out'
game=root.parents[1]/'src/film'

def run(*args):
    sp.run(['ffmpeg','-v','error','-y',*args],check=True)

def sound(file):
    return sp.check_output(['ffmpeg','-v','error','-i',file,'-map','0:a','-c','copy','-f','hash','-'])

def publish(target,video,codec):
    dest=out/('painted-'+target.name)
    backup=out/('cel-'+target.name)
    if target.exists() and not backup.exists():
        shutil.copy2(target,backup)
    web=target.suffix=='.webm'
    keep='--keep-audio' in sys.argv
    audio=target if keep else out/'audio/mix.wav'
    ac=['copy'] if keep else (['libopus','-b:a','128k'] if web else ['aac','-b:a','224k'])
    run('-i',out/video,'-i',audio,'-map','0:v','-map','1:a','-c:v',*codec,'-c:a',*ac,
        *([] if web else ['-movflags','+faststart']),dest)
    if keep and sound(target)!=sound(dest):
        raise RuntimeError('Audio mismatch')
    print(target.name,dest.stat().st_size,flush=True)
    try:
        dest.replace(target)
    except PermissionError:
        shutil.copyfile(dest,target)

if '--web-only' not in sys.argv:
    publish(root/'fall-of-the-golden-crown.mp4','paint-subs.mp4',['copy'])
shutil.copyfile(out/'paint-poster.jpg',root/'poster.jpg')
if os.getenv('NO_GAME')!='1':
    run('-i',root/'poster.jpg','-vf','scale=1280:-2','-q:v','3',game/'opening-poster.jpg')
    if '--web-only' not in sys.argv: publish(game/'opening.mp4','paint-clean.mp4',['libx264','-preset','fast','-crf','22'])
    publish(game/'opening.webm','paint-clean.mp4',['libvpx-vp9','-b:v','0','-crf','31','-row-mt','1',
            '-tile-columns','2','-threads','10','-deadline','realtime','-cpu-used','5','-g','96',
            '-vf','scale=out_range=tv','-pix_fmt','yuv420p','-colorspace','bt709',
            '-color_primaries','bt709','-color_trc','bt709','-color_range','tv'])
