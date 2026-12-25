// node marketing/reels/render.cjs [quiz|morocco|solo ...]   -> marketing/reels/out/*.mp4 (1080x1920, 30 fps)
// --stills <dir> writes a few check frames with the Instagram safe zone outlined instead of a video.
const {chromium}=require('playwright'),{spawn}=require('child_process'),path=require('path'),fs=require('fs');
const a=process.argv.slice(2),si=a.indexOf('--stills'),stills=si>=0?a.splice(si,2)[1]:null;
const list=a.length?a:['quiz','morocco','solo'],FPS=30,out=path.join(__dirname,'out');
(async()=>{fs.mkdirSync(stills||out,{recursive:true});const b=await chromium.launch();
await Promise.all(list.map(async r=>{const p=await b.newPage({viewport:{width:1080,height:1920}});
 p.on('requestfailed',q=>console.log('MISSING',q.url()));
 await p.goto('file://'+path.join(__dirname,'reels.html')+'?r='+r+(stills?'#guides':''));
 await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})))});
 const D=await p.evaluate(()=>DURATION);
 if(stills){const ts=await p.evaluate(()=>S.flatMap((s,i)=>i==0?[0,s.d-.1]:i==S.length-1?[s.t+2,s.t+s.d-.1]:[s.t+s.d-.4]));
  for(const [i,t] of ts.entries()){await p.evaluate(t=>seek(t),t);await p.screenshot({path:`${stills}/${r}-${String(i).padStart(2,'0')}.jpg`,type:'jpeg',quality:85})}console.log(r,D+'s');return}
 const ff=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate',FPS,'-c:v','mjpeg','-i','-','-f','lavfi','-i','anullsrc=r=48000:cl=stereo','-shortest','-vf','scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-preset','slow','-crf','17','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:a','aac','-movflags','+faststart',`${out}/atlas-reel-${r}.mp4`],{stdio:['pipe','inherit','inherit']});
 for(let f=0;f<Math.round(D*FPS);f++){await p.evaluate(t=>seek(t),f/FPS);const im=await p.screenshot({type:'jpeg',quality:96});if(!ff.stdin.write(im))await new Promise(k=>ff.stdin.once('drain',k))}
 ff.stdin.end();await new Promise(k=>ff.on('close',k));
 await p.evaluate(()=>seek(S[0].d-.2));await p.screenshot({path:`${out}/atlas-reel-${r}-cover.jpg`,type:'jpeg',quality:93});console.log(r,D+'s done')}));
await b.close()})();
