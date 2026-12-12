"""Repeatable checks from the offline deliverable, including game physics without fast travel."""
from check import *
import json,math,subprocess
with sync_playwright() as pl:
 b,page=boot(pl,True)
 page.wait_for_function('mode==="home"')
 errors=[];page.on('pageerror',lambda e:errors.append(e.message))
 page.click('#play')
 page.wait_for_function('filmTime>.03')
 times=page.evaluate('shots.map((s,i)=>s[0]+((shots[i+1]?.[0]||120)-s[0])*.47)')
 transfers=[]
 for t in times:
  page.evaluate('(t)=>{setPause(true);jump(t)}',t)
  page.wait_for_timeout(60)
  before=page.evaluate('[filmTime,lastMovie.view.p,lastMovie.view.F,lastMovie.view.fov]')
  page.keyboard.press('Space')
  page.wait_for_timeout(85)
  after=page.evaluate('[mode,filmTime,flight.p,flight.source.view.F,score.paused,blocked(...flight.p),flight.source.view.fov]')
  assert after[0]=='game' and after[1]==before[0] and math.dist(before[1],after[2])<.00001 and after[3]==before[2] and after[4] and not after[5] and after[6]==before[3],(before,after)
  page.keyboard.press('Space')
  page.wait_for_timeout(87)
  end=page.evaluate('[mode,filmTime,score.paused,G.getError()]')
  assert end[0]=='play' and 0<=end[1]-before[0]<.55 and not end[2] and end[3]==0,(before,end)
  transfers.append(round(t,3))
 print('All shots transfer:',transfers,flush=True)
 result=page.evaluate("""()=>{
 let path=[[0,24,409],[0,24,290],[0,143,251],[-256,160,131],[-307,99,81],[-255,160,119],[0,212,128],[260,212,15],[321,62,16],[260,131,11],[0,116,32],[0,31,55],[0,110,54],[0,123,-315]];
 let q=path[0],stops=new Set(),distance=0,block=[],frames=0;
 for(let target of path.slice(1)){
  let len0=len(sub(q,target));for(let j=0;j<1300;j++){
   let d=sub(target,q);if(len(d)<.01)break;
   let next=move(q,mul(unit(d),min(.56,len(d))));
   if(len(sub(next,q))<.002){block.push([q,target]);break}
   distance+=len(sub(next,q));q=next;frames++;
   zones.forEach((z,i)=>{if(len(sub(z.p,q))<z.r)stops.add(z.name)})
  }
 }
 return {distance,frames,stops:[...stops],block}
 }""")
 print('Continuous route:',result,flush=True)
 assert len(result['stops'])==5 and not result['block']
 page.evaluate('jump(119.56)');page.wait_for_function("mode==='finish'",timeout=3000)
 page.click('#restart');page.wait_for_function("mode==='play'&&filmTime<1")
 page.keyboard.press('Space');page.mouse.move(400,260);page.mouse.down();page.mouse.move(701,324);page.mouse.up()
 page.keyboard.down('r');page.wait_for_timeout(480);page.keyboard.up('r')
 assert page.evaluate("flight.p[1]>flight.source.view.p[1]+4&&abs(flight.yaw-atan2(flight.source.view.F[0],-flight.source.view.F[2]))>.1")
 page.keyboard.press('Space');page.keyboard.press('p');page.keyboard.press('c')
 assert page.evaluate('paused&&!cc')
 page.keyboard.press('Escape')
 assert not errors,errors
 b.close()
print('Playback, replay, look, ascent, pause and subtitles passed',flush=True)
meta=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','stream=codec_name,width,height,avg_frame_rate,nb_frames,duration','-of','json','Echo-Tide.mp4']))
audio,video=meta['streams'][1],meta['streams'][0]
assert float(audio['duration'])==float(video['duration'])==120 and int(video['nb_frames'])==2880
report={'streams':meta['streams'],'takeover_at_seconds':transfers,'flight':result,'uncaught_errors':errors}
(project/'checks'/'verification.json').write_text(json.dumps(report,indent=2,ensure_ascii=False),encoding='utf8')
