// node marketing/reels/render.cjs [quiz|morocco|solo|versus|food|temple|older|mosque|months|balloon|bigfive|cats|never|notgreece|normal ...]   -> marketing/reels/out/*.mp4 (1080x1920, 30 fps)
// balloon, bigfive, cats, never, notgreece and normal play stock footage: run footage.sh first.
// --stills <dir> writes a few check frames with the Instagram safe zone outlined instead of a video.
const {chromium}=require('playwright'),{spawn,spawnSync}=require('child_process'),path=require('path'),fs=require('fs');
const a=process.argv.slice(2),si=a.indexOf('--stills'),stills=si>=0?a.splice(si,2)[1]:null;
const list=a.length?a:['quiz','morocco','solo','versus','food','temple','older','mosque','months','balloon','bigfive','cats','never','notgreece','normal'],FPS=30,MUSIC={quiz:11.375,morocco:37.2,solo:0,versus:45.24,food:7.2,temple:4.8,older:41,mosque:3,months:15.247,balloon:63.61,bigfive:20.39,cats:49.305,never:.09,notgreece:3.17,normal:6.11},out=path.join(__dirname,'out');
(async()=>{fs.mkdirSync(stills||out,{recursive:true});const b=await chromium.launch();
await Promise.all(list.map(async r=>{const p=await b.newPage({viewport:{width:1080,height:1920}});
 p.on('requestfailed',q=>console.log('MISSING',q.url()));
 await p.goto('file://'+path.join(__dirname,'reels.html')+'?r='+r+(stills?'#guides':''));
 await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})))});
 const D=await p.evaluate(()=>DURATION);
 if(stills){const ts=await p.evaluate(()=>S.flatMap((s,i)=>i==0?[0,s.d-.1]:i==S.length-1?[s.t+2,s.t+s.d-.1]:s.d>6?[s.t+1.8,s.t+4.2,s.t+5.8,s.t+s.d-.4]:[s.t+s.d-.4]));
  for(const [i,t] of ts.entries()){await p.evaluate(t=>seek(t),t);await p.screenshot({path:`${stills}/${r}-${String(i).padStart(2,'0')}.jpg`,type:'jpeg',quality:85})}console.log(r,D+'s');return}
 // Music starts at the second that puts its hits on the cuts. Gain brings each excerpt to about -14 LUFS.
 const m=path.join(__dirname,'music',r+'.wav'),has=fs.existsSync(m),at=MUSIC[r];let gain=0;
 if(has){const e=spawnSync('ffmpeg',['-hide_banner','-ss',at,'-t',D,'-i',m,'-af','ebur128','-f','null','-']).stderr.toString();gain=-14-parseFloat(e.slice(e.lastIndexOf('Summary')).match(/I:\s+(-?[\d.]+)/)[1])}else console.log(r+': no music file, rendering silent (see music.md)');
 const ff=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate',FPS,'-c:v','mjpeg','-i','-',...(has?['-ss',at,'-i',m]:['-f','lavfi','-i','anullsrc=r=48000:cl=stereo']),'-map','0:v','-map','1:a','-t',Math.round(D*FPS)/FPS,'-af',`volume=${gain}dB,alimiter=limit=0.8:level=false,afade=t=in:d=0.02,afade=t=out:st=${D-.7}:d=0.7`,'-vf','scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-preset','medium','-crf','17','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:a','aac','-b:a','192k','-ar','48000','-map_metadata','-1','-map_chapters','-1','-write_tmcd','0','-movflags','+faststart',`${out}/atlas-reel-${r}.mp4`],{stdio:['pipe','inherit','inherit']});
 for(let f=0;f<Math.round(D*FPS);f++){await p.evaluate(t=>seek(t),f/FPS);const im=await p.screenshot({type:'jpeg',quality:96});if(!ff.stdin.write(im))await new Promise(k=>ff.stdin.once('drain',k))}
 ff.stdin.end();await new Promise(k=>ff.on('close',k));
 await p.evaluate(async()=>{await seek(S[0].d-.2)});await p.screenshot({path:`${out}/atlas-reel-${r}-cover.jpg`,type:'jpeg',quality:93});console.log(r,D+'s done')}));
await b.close()})();
