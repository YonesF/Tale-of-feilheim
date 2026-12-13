// The caption cues, exactly as the page shows them (window.SPANS), as JSON for $LIB/core/render/srt.py and as WebVTT.
//   cd "$LIB" && node <project>/tools/cues.mjs <project> <out dir>   → <out>/cues.json, <out>/subtitles_en.vtt
// Runs from the library (it uses core/render/page.mjs to open the page headless, as core/render/events.mjs does).
import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
const [dir, outDir] = process.argv.slice(2);
if (!dir || !outDir || !process.env.LIB) { console.error('usage: LIB=<library> node tools/cues.mjs <project> <out dir>'); process.exit(2); }
const { openDemo, closeServer, requireDemo } = await import(pathToFileURL(path.join(process.env.LIB, 'core/render/page.mjs')).href);
requireDemo(dir);
const { browser, page } = await openDemo(dir, { w: 1920, h: 1080, q: '', gl: false });
const all = await page.evaluate(() => window.SPANS.map(s => ({ id: s.id, t0: s.a, t1: s.b, text: s.text, nocap: s.nocap })));
// the .srt (and cues.json) hold the captions the picture shows; the .vtt holds every narration line, a line the film
// shows as a title instead (nocap) marked by its identifier '<id>:title' (the game hides those over the film and shows
// them in its text mode, where the titles are not on screen)
const spans = all.filter(s => !s.nocap).map(({ t0, t1, text }) => ({ t0, t1, text }));
await browser.close(); closeServer();
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'cues.json'), JSON.stringify(spans, null, 1));
const ts = s => { const ms = Math.round(Math.max(0, s) * 1000); return [ms / 3600000 | 0, (ms / 60000 | 0) % 60, (ms / 1000 | 0) % 60].map(n => String(n).padStart(2, '0')).join(':') + '.' + String(ms % 1000).padStart(3, '0'); };
const vtt = 'WEBVTT\n\n' + all.map(c => `${c.id}${c.nocap ? ':title' : ''}\n${ts(c.t0)} --> ${ts(c.t1)}\n${c.text}\n`).join('\n');
fs.writeFileSync(path.join(outDir, 'subtitles_en.vtt'), vtt);
console.log('cues', spans.length, 'captions,', all.length, 'in the vtt →', outDir);
