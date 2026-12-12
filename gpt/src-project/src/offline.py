"""Verify a full offline viewing. No CDN, remote asset or audio fallback."""
from check import *
import json
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome',headless=True,args=['--enable-gpu','--ignore-gpu-blocklist'])
 ctx=b.new_context(offline=True,viewport={'width':1440,'height':810})
 page=ctx.new_page();errors=[];network=[]
 page.on('pageerror',lambda e:errors.append(e.message))
 page.on('request',lambda r:network.append(r.url[:125]) if r.url.startswith(('http:','https:')) else None)
 page.goto(build().as_uri())
 page.wait_for_function("mode==='home'&&score.readyState>=2",timeout=15000)
 page.click('#play')
 page.wait_for_function('filmTime>0')
 start=time.time()
 page.evaluate("""()=>{
  let seen=window.seen=new Set();
  window.renderCount=0;window.gaps=[];let last=0;
  function observe(ms){
   if(mode==='play'){seen.add(lastMovie.idx);window.renderCount++;if(last)window.gaps.push(ms-last);last=ms;requestAnimationFrame(observe)}
  } requestAnimationFrame(observe)
 }""")
 for t in [17,37,57,77,97,117]:
  page.wait_for_function('filmTime>='+str(t),timeout=35000)
  print('elapsed',round(time.time()-start,2),page.evaluate('[filmTime,lastMovie.idx,window.renderCount,canvas.width,canvas.height]'),flush=True)
 page.wait_for_function('mode==="finish"',timeout=12000)
 elapsed=time.time()-start
 result=page.evaluate('''()=>({shots:[...seen],frames:renderCount,observedSeconds:filmTime,webGL:G.getError(),mediaError:score.error?.message||null,fps:renderCount/120})''')
 result.update(runtime=round(elapsed,2),errors=errors,network=network)
 print(result,flush=True)
 assert len(result['shots'])==27 and not errors and not network and not result['webGL'] and not result['mediaError']
 (project/'checks'/'offline.json').write_text(json.dumps(result,indent=2),encoding='utf8')
 b.close()
