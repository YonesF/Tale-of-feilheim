"""Optional paid recording session. Run from the film folder. Rebuilds use the saved FLAC."""
from pathlib import Path
import urllib.request as u,json,re,base64,sys,numpy as np,soundfile as sf
key_file = next(Path('.').glob('GEMINIAPI.env*'))
match = re.search(r'AQ\.[\w-]+|AIza[\w-]{35}', key_file.read_text(encoding='utf-8-sig'))
if not match:
    sys.exit('Gemini credential missing')
k = match[0]
lines=json.loads(Path('voice/lines.json').read_text(encoding='utf8'))
voice = sys.argv[1] if len(sys.argv)>1 else 'Algenib'
if not voice.isalpha():
    sys.exit('Expected a Gemini voice name')
Path('out').mkdir(exist_ok=True)
model=sys.argv[2] if len(sys.argv)>2 else 'gemini-3.8-flash-tts'
script='\n\n'.join(l.get('caption',l['text']) for l in lines)
prompt="""Perform the transcript verbatim in English. Nothing else. Studio dry, centered, no music. You are an old male historian, a very DEEP bass-baritone, dark resonant chest register with worn grain, immense quiet authority. Intense and intimate. Never growl or shout. A real man remembering a tragedy. Speak clearly at 145 words per minute. Leave a distinct short silent breath between paragraphs. Say Aurelheim as OR-el-hyme and Feilheim as FAYL-hyme. Begin tender and proud, smiling faintly. Let dread tighten the voice at 'But even'. Bitter grief on Brother. Steel enters on refused. Build urgently through the rebellion. The captain fell is devastating, spare and low. Ages passed nearly whispered. End with a deep, controlled surge of resolve on awakens.
Transcript:
"""+script
data=dict(contents=[dict(parts=[dict(text=prompt)])],generationConfig=dict(responseModalities=['AUDIO'],speechConfig=dict(voiceConfig=dict(prebuiltVoiceConfig=dict(voiceName=voice)))))
try:
 d=json.load(u.urlopen(u.Request('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',json.dumps(data).encode(),{'x-goog-api-key':k,'Content-Type':'application/json'}),timeout=180))
except u.HTTPError as e:
 sys.exit(f'Gemini returned HTTP {e.code}')
a=np.frombuffer(base64.b64decode(d['candidates'][0]['content']['parts'][0]['inlineData']['data']),'<i2')
sf.write('out/'+voice+'.wav',a,24000)
print(len(a)/24000)
