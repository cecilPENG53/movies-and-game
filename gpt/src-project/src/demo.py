"""Record only this project's own headless tab and its Web Audio mix."""
from check import *
import subprocess,base64,bisect
from pathlib import Path
(project/'work').mkdir(exist_ok=True)
frames=[]
with sync_playwright() as pl:
 b,page=boot(pl,True)
 page.wait_for_function("mode==='home'&&score.readyState>=2")
 page.wait_for_timeout(950)
 client=page.context.new_cdp_session(page)
 def handle(data):
  client.send('Page.screencastFrameAck',{'sessionId':data['sessionId']})
  frames.append((data['metadata']['timestamp'],base64.b64decode(data['data'])))
 client.on('Page.screencastFrame',handle)
 client.send('Page.startScreencast',dict(format='jpeg',quality=91,maxWidth=1440,maxHeight=810,everyNthFrame=1))
 page.wait_for_timeout(280)
 start=page.evaluate("""async()=>{
  audioOn();await soundCtx.resume();
  const speakers=soundCtx.createMediaStreamDestination();
  master.connect(speakers);
  record=new Audio(soundtrack);
  for(let element of [record,score]){
   let source=soundCtx.createMediaElementSource(element);source.connect(speakers);source.connect(soundCtx.destination)
  }
  const data=[],rec=new MediaRecorder(speakers.stream,{mimeType:"audio/webm;codecs=opus",audioBitsPerSecond:192000});
  rec.ondataavailable=e=>data.push(e.data);
  window.stopRec=()=>new Promise(resolve=>{
   rec.onstop=()=>{let reader=new FileReader();reader.onload=()=>resolve([Date.now()/1000,reader.result.split(',')[1]]);reader.readAsDataURL(new Blob(data))};
   rec.stop()
  });
  rec.start();return Date.now()/1000
 }""")
 print('capture start',start,flush=True)
 page.wait_for_timeout(1320);page.click('#play')
 page.wait_for_timeout(2230);page.click('#transport .chart');page.wait_for_timeout(900)
 page.locator('#locations .zone').nth(0).click()
 page.wait_for_function('filmTime>13.32')
 page.keyboard.press('Space');page.wait_for_timeout(560)
 page.keyboard.down('w');page.wait_for_function('activeNode===0')
 page.wait_for_timeout(460);page.keyboard.press('e')
 page.wait_for_timeout(930);page.keyboard.down('Shift')
 page.wait_for_function('flight.p[2]<353');page.keyboard.down('r')
 page.wait_for_timeout(720);page.keyboard.up('r')
 page.wait_for_timeout(780);page.keyboard.up('w');page.keyboard.up('Shift')
 page.wait_for_timeout(440);page.keyboard.press('q')
 page.keyboard.down('ArrowLeft');page.wait_for_timeout(340);page.keyboard.up('ArrowLeft')
 page.wait_for_timeout(1150)
 print('in flight',page.evaluate('[mode,collected,flight.p,filmTime]'),flush=True)
 page.keyboard.press('Space');page.wait_for_timeout(4140)
 stop,track=page.evaluate('stopRec()')
 client.send('Page.stopScreencast')
 print('seconds',round(stop-start,2),'frames',len(frames),frames[0][0],frames[-1][0],flush=True)
 b.close()
frames.sort(key=lambda x:x[0]);ts=[f[0] for f in frames]
wav=project/'work'/'demo.webm'
wav.write_bytes(base64.b64decode(track))
cmd=['ffmpeg','-loglevel','error','-y','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','-','-i',str(wav),'-vf','scale=1440:810:in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-threads','8','-crf','17','-preset','fast','-c:a','aac','-b:a','192k','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-shortest','-movflags','+faststart','Switch-Demo.mp4']
proc=subprocess.Popen(cmd,stdin=subprocess.PIPE)
for i in range(round((stop-start)*30)):
 k=max(0,min(len(ts)-1,bisect.bisect_right(ts,start+i/30)-1))
 proc.stdin.write(frames[k][1])
proc.stdin.close()
assert proc.wait()==0
