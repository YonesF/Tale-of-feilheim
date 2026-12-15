// Render the clean and captioned paintings from one camera pass.
import {createRequire} from 'node:module';
import {readFile,writeFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {resolve} from 'node:path';
const {chromium}=createRequire(resolve(process.env.LIB.replace(/^\/([a-zA-Z])\//,'$1:/'),'package.json'))('playwright-core');
const browser=await chromium.launch({channel:'chrome',args:['--disable-gpu']});
const page=await browser.newPage();
page.on('console',m=>console.log(m.text()));page.on('requestfailed',r=>console.log(r.url()));page.on('pageerror',console.error);
await page.route('**/*',async route=>{
  const path=new URL(route.request().url()).pathname.slice(1);
  if(!/^(index.html|src\/(?:shots\/|kit\/)?[\w-]+\.js|plates\/motion\/(?:\d+|sky|army)\.(?:jpg|png)|plates\/\d.png|fonts\/[\w.-]+|subtitles_en.vtt)$/.test(path))return route.abort();
  await route.fulfill({body:await readFile(resolve(path)),contentType:({'js':'text/javascript','html':'text/html','css':'text/css','jpg':'image/jpeg','png':'image/png','woff2':'font/woff2','vtt':'text/vtt'})[path.split('.').pop()]});
});
async function open(query){
  await page.goto('http://localhost/index.html?nosub=1'+query);
  await page.waitForFunction(()=>window.READY);
}
async function still(t,file){
  const data=await page.evaluate(t=>{window.render(t);return document.getElementById('gl').toDataURL('image/jpeg',.96).split(',')[1]},t);
  await writeFile(file,Buffer.from(data,'base64'));
}
await open('&poster=1');
await still(8.4,'out/paint-poster.jpg');
await open('');
for(const t of [4,10.8,20,32.4,45,55,62,83,92])await still(t,'out/p'+t+'.jpg');
if(process.argv.includes('--preview')){
  for(const t of [4.5,25.5,27,34.9,36.5,37.5,61,70,71,90.6,92,13.4,15.6,18.2,20.6,22,29,30.7,31.9,39,41,43,44,45.5,47,49,53,55,57.72,57.88,58.3,62.2,63.5,85,87,87.8,88.7])await still(t,'out/key'+t+'.jpg');
  await browser.close();
  process.exit(0);
}
const jobs=['clean','subs'].map(name=>{
  const child=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate','24','-c:v','mjpeg','-i','-','-c:v','libx264','-preset','veryfast','-threads','4','-crf','16','-pix_fmt','yuv420p','-colorspace','bt709','-vf','scale=out_color_matrix=bt709','out/paint-'+name+'.mp4'],{stdio:['pipe','inherit','inherit']});
  return {child,done:once(child,'close')};
});
for(let i=0;i<2270;i++){
  const imgs=await page.evaluate(i=>{
    const t=i/24, canvas=document.getElementById('gl');
    const jpeg=()=>canvas.toDataURL('image/jpeg',.94).split(',')[1];
    window.render(t);
    const clean=jpeg();
    window.drawCaptions(t);
    return [clean,jpeg()];
  },i);
  for(const [j,{child}] of jobs.entries()) if(!child.stdin.write(Buffer.from(imgs[j],'base64')))await once(child.stdin,'drain');
  if(i%240===0)console.log(i);
}
for(const {child} of jobs)child.stdin.end();
await browser.close();
for(const {done} of jobs)if((await done)[0])throw Error('encode failed');


