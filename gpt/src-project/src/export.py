"""Render fixed timesteps from the same WebGL2 world used by the player.
Only 127.0.0.1 is bound, for the lifetime of the capture process.
"""
import threading,subprocess,time,sys,http.server
from check import *
from pathlib import Path
frames=project/'work'/'final-frames'
frames.mkdir(exist_ok=True,parents=True)
output=project/'Echo-Tide.mp4'
fps=24
pageblob=b''
class Server(http.server.BaseHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 disable_nagle_algorithm=True
 def do_GET(self):
  if self.path.split('?')[0]!='/':self.send_error(404);return
  self.send_response(200);self.send_header('Content-Type','text/html;charset=utf-8');self.send_header('Content-Length',str(len(pageblob)));self.end_headers();self.wfile.write(pageblob)
 def do_POST(self):
  name=self.path.removeprefix('/f/')
  if not name.isdigit() or int(name)>=2880 or not self.path.startswith('/f/'):self.send_error(404);return
  if self.headers.get('Origin')!='http://127.0.0.1:'+str(self.server.server_port):self.send_error(403);return
  size=int(self.headers['Content-Length'])
  if size>12*1024**2:self.send_error(400);return
  jpeg=self.rfile.read(size)
  if jpeg[-2:]!=b'\xff\xd9':self.send_error(400);return
  (frames/f'{int(name):04}.jpg').write_bytes(jpeg)
  self.send_response(204);self.end_headers()
 def log_message(self,*a):pass
def render():
 global pageblob
 pageblob=build().read_bytes()
 srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Server)
 threading.Thread(target=srv.serve_forever,daemon=True).start()
 with sync_playwright() as play:
  b=play.chromium.launch(channel='chrome',headless=True,args=['--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding'])
  page=b.new_page(viewport={'width':1920,'height':1080})
  page.on('pageerror',lambda e:print(e,e.stack,flush=True))
  page.on('console',lambda m:print(m.type,m.text[:300],flush=True))
  page.goto(f'http://127.0.0.1:{srv.server_port}/?capture=1')
  page.evaluate("""async()=>{
   await startup();resize(2880,1620);
   let out=document.createElement('canvas');out.width=overlay.width=1920;out.height=overlay.height=1080;
   let c=out.getContext('2d',{alpha:false});c.imageSmoothingQuality='high';
   window.capture=async (i)=>{
    if(G.isContextLost())throw Error('WebGL context lost');
    for(let j=0;j<2;j++){
     let t=(i+.34+j*.32)/24;
     drawPose(movie(t));
     c.globalAlpha=j===0?1:.5;c.drawImage(canvas,0,0,1920,1080);
    }
    c.globalAlpha=1;filmText(pen,(i+.5)/24,1920,1080);c.drawImage(overlay,0,0);
    let data=await new Promise(resolve=>out.toBlob(resolve,'image/jpeg',.987));
    let file=await data.arrayBuffer();
    for(let k=0;k<4;k++){
     try{let res=await fetch('/f/'+i,{method:'POST',body:file});if(res.ok)return}
     catch(e){console.log('Retry',i,e.message)}
     await new Promise(resolve=>setTimeout(resolve,320*(k+1)))
    }
    throw Error('Frame '+i);
   }
  }""")
  start=time.time()
  ids=[i for i in range(2880) if not (frames/f'{i:04}.jpg').exists()]
  for j in range(0,len(ids),96):
   page.evaluate('async a=>{for(let i of a)await capture(i)}',ids[j:j+96])
   page.request_gc()
   print('captured',min(len(ids),j+96),'/',len(ids),'elapsed',round(time.time()-start,1),flush=True)
  b.close()
 srv.shutdown()
def export():
 assert len(list(frames.glob('*.jpg')))==2880
 subprocess.run(['ffmpeg','-hide_banner','-loglevel','warning','-y','-framerate','24','-i',str(frames/'%04d.jpg'),'-i','work/soundtrack.wav','-vf','scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:v','libx264','-crf','16','-preset','fast','-threads','12','-c:a','aac','-b:a','256k','-af','volume=-1dB','-movflags','+faststart','-metadata','title=Echo Tide | 回声海',str(output)],check=True)
if __name__=='__main__':
 if 'encode' not in sys.argv:render()
 export()
